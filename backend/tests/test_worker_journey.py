"""First-user worker journey: review loop, opportunities, pay shown, release and documents."""
import io
import uuid
import zipfile

import pytest

from sqlalchemy import select

from app.models import Assignment, Task
from app.models.mail import MailOutbox
from test_human_tasks import contract, create, funded_human, principal, verified_worker
from test_human_tasks import human_enabled as human_enabled
from test_lifecycle_integration import market as market, request
from test_task_evidence import evidence_storage as evidence_storage, upload

PROFILE = {'country': 'FR', 'languages': ['fr'], 'timezone': 'Europe/Paris',
           'skills': ['translation'], 'available': True, 'data_consent': True}


async def alerts(m):
    async with m.db() as db:
        return list((await db.scalars(select(MailOutbox).where(MailOutbox.kind == 'alert'))).all())


async def test_rejected_worker_reads_the_note_and_saving_asks_for_a_new_review(market):
    await request(market, 'PUT', '/workers/me', json=PROFILE)
    worker_id = market.users['owner'].id
    await request(market, 'POST', f'/workers/{worker_id}/verify', role='admin', json={
        'verification_status': 'rejected', 'notes': 'Ajoutez un lien vers vos travaux publiés.'})
    profile = await request(market, 'GET', '/workers/me')
    assert profile['verification_status'] == 'rejected'
    assert profile['verification_note'] == 'Ajoutez un lien vers vos travaux publiés.'
    saved = await request(market, 'PUT', '/workers/me', json={**PROFILE, 'service_area': 'Portfolio en ligne'})
    assert saved['verification_status'] == 'pending' and saved['verification_note'] is None
    # A verified worker keeps the status, and the approval note stays with the operator.
    await request(market, 'POST', f'/workers/{worker_id}/verify', role='admin', json={
        'verification_status': 'verified', 'attested_skills': ['translation'], 'notes': 'Internal check done'})
    again = await request(market, 'PUT', '/workers/me', json={**PROFILE, 'available': False})
    assert again['verification_status'] == 'verified' and again['verification_note'] is None


async def test_operator_is_told_once_a_day_without_personal_data(market):
    await request(market, 'PUT', '/workers/me', json=PROFILE)
    await request(market, 'PUT', '/workers/me', role='developer', json=PROFILE)
    rows = await alerts(market)
    assert len(rows) == 1
    text = str(rows[0].payload)
    assert 'human-tasks?view=review' in text
    for user in market.users.values():
        assert user.email not in text and str(user.id) not in text
        assert f"'{user.full_name}'" not in text


async def test_a_skill_added_after_verification_is_announced(market):
    await verified_worker(market)
    async with market.db() as db:
        for row in await alerts(market):
            await db.delete(await db.get(MailOutbox, row.id))
        await db.commit()
    await request(market, 'PUT', '/workers/me', role='developer', json={**PROFILE, 'skills': ['translation']})
    assert await alerts(market) == []
    saved = await request(market, 'PUT', '/workers/me', role='developer',
                          json={**PROFILE, 'skills': ['translation', 'proofreading']})
    assert saved['verification_status'] == 'verified' and len(await alerts(market)) == 1


async def test_verification_needs_a_declared_skill(market):
    await request(market, 'PUT', '/workers/me', json=PROFILE)
    worker_id = market.users['owner'].id
    await request(market, 'POST', f'/workers/{worker_id}/verify', role='admin', expected=422, json={
        'verification_status': 'verified', 'attested_skills': [], 'notes': 'Identity checked'})
    await request(market, 'POST', f'/workers/{worker_id}/verify', role='admin', expected=422, json={
        'verification_status': 'verified', 'attested_skills': ['visual_inspection'], 'notes': 'Identity checked'})
    # Historical rows verified with no skill now say why every claim fails.
    from app.models.human import WorkerProfile
    async with market.db() as db:
        row = await db.get(WorkerProfile, worker_id)
        row.verification_status, row.attested_skills = 'verified', []
        await db.commit()
    profile = await request(market, 'GET', '/workers/me')
    assert 'attested_skills_required' in profile['eligibility_reasons']


async def test_one_character_account_name_can_request_a_mission(market):
    created = await request(market, 'POST', '/principals', expected=201,
                            json={'kind': 'individual', 'display_name': 'A'})
    assert created['display_name'] == 'A'


async def test_opportunities_match_the_worker_language_and_skills(market):
    task = await funded_human(market)
    await request(market, 'PUT', '/workers/me', role='developer', json=PROFILE)
    found = await request(market, 'GET', '/worker-portal/opportunities', role='developer')
    assert [o['task_id'] for o in found['items']] == [task['task_id']]
    assert found['items'][0]['evidence_requirements'] == ['report']
    await request(market, 'PUT', '/workers/me', role='developer', json={**PROFILE, 'languages': ['en']})
    assert (await request(market, 'GET', '/worker-portal/opportunities', role='developer'))['total'] == 0
    await request(market, 'PUT', '/workers/me', role='developer', json={**PROFILE, 'skills': ['writing']})
    assert (await request(market, 'GET', '/worker-portal/opportunities', role='developer'))['total'] == 0
    await request(market, 'PUT', '/workers/me', role='developer',
                  json={**PROFILE, 'skills': ['translation', 'writing'], 'languages': ['en', 'fr']})
    assert (await request(market, 'GET', '/worker-portal/opportunities', role='developer'))['total'] == 1


async def test_writing_categories_exist_and_can_be_requested(market):
    taxonomy = await request(market, 'GET', '/human-tasks/taxonomy')
    ids = {c['id']: c for c in taxonomy['categories']}
    assert ids['content_writing']['required_capabilities'] == ['writing']
    assert ids['proofreading']['labels']['fr'] == 'Relecture et correction'
    p = await principal(market)
    await create(market, contract(p['id'], task_category='proofreading', required_capabilities=['proofreading']))


async def test_worker_sees_their_pay_and_requester_sees_requests_left(market):
    task = await funded_human(market)
    await verified_worker(market)
    await request(market, 'POST', f"/human-tasks/{task['task_id']}/claim", role='developer')
    mine = await request(market, 'GET', f"/human-tasks/{task['task_id']}", role='developer')
    assert mine['budget']['amount_minor'] == 1100 and mine['worker_amount_minor'] == 1000
    assert mine['actions']['can_withdraw'] is True and mine['rework_requests_left'] is None
    theirs = await request(market, 'GET', f"/human-tasks/{task['task_id']}")
    assert theirs['worker_amount_minor'] is None and theirs['rework_requests_left'] == 3


async def test_worker_releases_a_claim_and_another_worker_can_take_it(market, evidence_storage):
    task = await funded_human(market)
    await verified_worker(market)
    await verified_worker(market, 'outsider')
    await request(market, 'POST', f"/human-tasks/{task['task_id']}/claim", role='developer')
    assert (await upload(market, task)).status_code == 201
    await request(market, 'POST', f"/human-tasks/{task['task_id']}/withdraw", role='outsider', expected=403)
    released = await request(market, 'POST', f"/human-tasks/{task['task_id']}/withdraw", role='developer')
    assert released['status'] == 'open_for_bids'
    async with market.db() as db:
        row = await db.get(Task, uuid.UUID(task['task_id']))
        assert row.status == 'open_for_bids' and row.input_spec_json.get('_evidence_files') == []
        assert (await db.scalar(select(Assignment).where(Assignment.task_id == row.id))).status == 'cancelled'
    assert not list((evidence_storage / 'human' / task['task_id']).iterdir())
    assert (await request(market, 'GET', '/worker-portal/missions?view=work', role='developer'))['total'] == 0
    await request(market, 'POST', f"/human-tasks/{task['task_id']}/claim", role='outsider')
    mission = await request(market, 'GET', f"/human-tasks/{task['task_id']}", role='outsider')
    assert mission['actions']['can_submit'] is True


async def test_a_delivered_mission_cannot_be_released(market):
    task = await funded_human(market)
    await verified_worker(market)
    await request(market, 'POST', f"/human-tasks/{task['task_id']}/claim", role='developer')
    await request(market, 'POST', f"/human-tasks/{task['task_id']}/result", role='developer', expected=201,
                  json={'summary': 'Relecture terminée', 'evidence': {'report': 'Texte corrigé'}})
    await request(market, 'POST', f"/human-tasks/{task['task_id']}/withdraw", role='developer', expected=409)
    mission = await request(market, 'GET', f"/human-tasks/{task['task_id']}", role='developer')
    assert mission['actions']['can_withdraw'] is False


CONTENT_TYPES = ('<Types><Override PartName="/word/document.xml" ContentType="application/'
                 'vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
RELS = ('<Relationships><Relationship Id="r1" Type="http://schemas.openxmlformats.org/'
        'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')


def docx(extra=None, types=CONTENT_TYPES, compression=zipfile.ZIP_STORED):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w', compression) as archive:
        archive.writestr('[Content_Types].xml', types)
        archive.writestr('word/document.xml', '<w:document/>')
        archive.writestr('word/_rels/document.xml.rels', RELS)
        for name, value in (extra or {}).items():
            archive.writestr(name, value)
    return buffer.getvalue()


async def test_writers_can_attach_pdf_and_word_documents(market):
    from test_task_evidence import assigned
    task = await assigned(market)
    pdf = b'%PDF-1.7\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'
    for data, kind in ((pdf, 'application/pdf'), (docx(), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')):
        response = await upload(market, task, data=data, filename='texte', content_type='application/octet-stream')
        assert response.status_code == 201, response.text
        read = await market.http.get(response.json()['reference'].removeprefix('/api/v1'), headers=market.headers['owner'])
        assert read.status_code == 200 and read.content == data and read.headers['content-type'].startswith(kind)
        assert read.headers['content-disposition'].startswith('attachment;')
        assert read.headers['x-content-type-options'] == 'nosniff'
    assert (await upload(market, task, data=b'PK\x03\x04 not a zip')).status_code == 415


EXTERNAL = ('<Relationships><Relationship Id="r9" Type="http://schemas.openxmlformats.org/officeDocument/2006/'
            'relationships/image" Target="https://tracker.example/x.png" TargetMode=\'External\'/></Relationships>')
TEMPLATE = ('<Relationships><Relationship Id="r9" Type="http://schemas.openxmlformats.org/officeDocument/2006/'
            'relationships/attachedTemplate" Target="file:///template.dotm"/></Relationships>')


@pytest.mark.parametrize('data', [
    docx({'word/vbaProject.bin': 'x'}),
    docx({'word/embeddings/oleObject1.bin': 'x'}),
    docx({'word/activeX/activeX1.xml': '<ax/>'}),
    docx({'word/_rels/settings.xml.rels': EXTERNAL}),
    docx({'word/_rels/settings.xml.rels': TEMPLATE}),
    docx(types=CONTENT_TYPES.replace('document.main+xml', 'document.macroEnabled.main+xml')),
    docx(types=CONTENT_TYPES.replace('wordprocessingml.document.main', 'WordprocessingML.Template.Main')),
    docx(types='<Types/>'),
    # Decompression bomb: a tiny upload that would inflate far beyond any limit.
    docx({'word/media/huge.xml': 'a' * (60 * 1024 * 1024)}, compression=zipfile.ZIP_DEFLATED),
    docx({'word/_rels/big.xml.rels': ' ' * (2 * 1024 * 1024)}),
    docx({f'word/part{i}.xml': '' for i in range(400)}),
    b'%PDF-1.7\n1 0 obj<</OpenAction<</S/JavaScript/JS(app.alert(1))>>>>endobj\n%%EOF',
    b'%PDF-1.7\n1 0 obj<</Type/EmbeddedFile>>endobj\n%%EOF',
])
async def test_active_or_oversized_documents_are_refused(market, data):
    from test_task_evidence import assigned
    task = await assigned(market)
    response = await upload(market, task, data=data, content_type='application/octet-stream')
    assert response.status_code == 415, response.text
    async with market.db() as db:
        assert not (await db.get(Task, uuid.UUID(task['task_id']))).input_spec_json.get('_evidence_files')
