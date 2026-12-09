"""First-user worker journey: review loop, opportunities, pay shown, release and documents."""
import base64
import io
import os
import uuid
import zipfile
import zlib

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



def pdf(objects, catalog_extra=b''):
    """Classic xref PDF. objects: list of bytes bodies for objects 4.. ; 1 catalog, 2 pages, 3 page."""
    bodies = [b'<< /Type /Catalog /Pages 2 0 R ' + catalog_extra + b'>>',
              b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
              b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 10 10] >>', *objects]
    out = bytearray(b'%PDF-1.7\n')
    offsets = []
    for i, body in enumerate(bodies, 1):
        offsets.append(len(out))
        out += b'%d 0 obj\n' % i + body + b'\nendobj\n'
    xref = len(out)
    out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(bodies) + 1)
    for o in offsets:
        out += b'%010d 00000 n \n' % o
    out += b'trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(bodies) + 1, xref)
    return bytes(out)


def pdf_object_stream(hidden):
    """Object 5 lives compressed inside object stream 4; only an xref stream points at it."""
    bodies = {1: b'<< /Type /Catalog /Pages 2 0 R /Extra 5 0 R >>',
              2: b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
              3: b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 10 10] >>'}
    header = b'5 0 '
    raw = zlib.compress(header + hidden)
    bodies[4] = (b'<< /Type /ObjStm /N 1 /First %d /Filter /FlateDecode /Length %d >>\nstream\n' % (len(header), len(raw))
                 + raw + b'\nendstream')
    out = bytearray(b'%PDF-1.7\n')
    offsets = {}
    for i in (1, 2, 3, 4):
        offsets[i] = len(out)
        out += b'%d 0 obj\n' % i + bodies[i] + b'\nendobj\n'
    offsets[6] = len(out)
    rows = b'\x00' + (0).to_bytes(4, 'big') + b'\xff\xff'
    for i in (1, 2, 3, 4):
        rows += b'\x01' + offsets[i].to_bytes(4, 'big') + b'\x00\x00'
    rows += b'\x02' + (4).to_bytes(4, 'big') + b'\x00\x00'
    rows += b'\x01' + offsets[6].to_bytes(4, 'big') + b'\x00\x00'
    out += (b'6 0 obj\n<< /Type /XRef /Size 7 /W [1 4 2] /Root 1 0 R /Length %d >>\nstream\n' % len(rows)
            + rows + b'\nendstream\nendobj\n')
    out += b'startxref\n%d\n%%%%EOF\n' % offsets[6]
    return bytes(out)


def encrypted_pdf():
    from pypdf import PdfWriter
    writer = PdfWriter()
    writer.add_blank_page(10, 10)
    writer.encrypt('secret', algorithm='RC4-128')
    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
CONTENT_TYPES = ('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                 '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                 '<Default Extension="xml" ContentType="application/xml"/>'
                 '<Override PartName="/word/document.xml" ContentType="application/'
                 'vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')


def rels(*relations):
    body = ''.join(f'<Relationship Id="r{i}" {r}/>' for i, r in enumerate(relations))
    return f'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">{body}</Relationships>'


ROOT_RELS = rels(f'Type="{NS}officeDocument" Target="word/document.xml"')
DOC_RELS = rels(f'Type="{NS}styles" Target="styles.xml"',
                f'Type="{NS}hyperlink" Target="https://example.org/source" TargetMode="External"')


W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'


def body(*runs):
    return f'<w:document xmlns:w="{W}"><w:body><w:p>{"".join(runs)}</w:p></w:body></w:document>'


def field(*instructions):
    # Markup (a nested field) is inserted as is; text becomes instruction runs.
    parts = ''.join(i if i.startswith('<') else f'<w:r><w:instrText xml:space="preserve">{i}</w:instrText></w:r>'
                    for i in instructions)
    return (f'<w:r><w:fldChar w:fldCharType="begin"/></w:r>{parts}'
            '<w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r>'
            '<w:r><w:fldChar w:fldCharType="end"/></w:r>')


FIELD_BEGIN = '<w:r><w:fldChar w:fldCharType="begin"/></w:r>'
FIELD_SEPARATE = '<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
FIELD_END = '<w:r><w:fldChar w:fldCharType="end"/></w:r>'


def tracked(kind, *runs):
    return f'<w:{kind} w:id="1" w:author="A" w:date="2026-12-09T10:00:00Z">{"".join(runs)}</w:{kind}>'


def instruction(text):
    return f'<w:r><w:instrText xml:space="preserve">{text}</w:instrText></w:r>'


def docx(extra=None, types=CONTENT_TYPES, compression=zipfile.ZIP_STORED, document_rels=DOC_RELS,
         document=body('<w:r><w:t>Bonjour</w:t></w:r>', field(' PAGE '))):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w', compression) as archive:
        archive.writestr('[Content_Types].xml', types)
        archive.writestr('_rels/.rels', ROOT_RELS)
        archive.writestr('word/document.xml', document)
        archive.writestr('word/_rels/document.xml.rels', document_rels)
        for name, value in (extra or {}).items():
            archive.writestr(name, value)
    return buffer.getvalue()


PLAIN_PDF = pdf([])


def fan_out(first, count):
    """Actions that all point at all the others: exponential work without a visited set."""
    everyone = b' '.join(b'%d 0 R' % n for n in range(first, first + count))
    return [b'<< /S /URI /URI (https://example.org) /Next [' + everyone + b'] >>' for _ in range(count)]


async def test_writers_can_attach_pdf_and_word_documents(market):
    from test_task_evidence import assigned
    task = await assigned(market)
    accepted = ((PLAIN_PDF, 'application/pdf'),
                (pdf_object_stream(b'<< /Title (Relecture) >>'), 'application/pdf'),
                (pdf([b'<< /Type /Annot /Subtype /Link /Rect [0 0 1 1] /A << /S /URI /URI (https://example.org) >> >>',
                      b'<< /Type /StructElem /S /P >>']), 'application/pdf'),
                # Wide fan-out and a reference cycle: each object is checked once, so this stays quick.
                (pdf([b'<< /Type /Annot /Subtype /Link /A 5 0 R >>', *fan_out(5, 40)]), 'application/pdf'),
                (pdf([b'<< /Type /Annot /Subtype /Link /A 5 0 R >>', b'<< /S /GoTo /D [3 0 R /Fit] /Next 6 0 R >>',
                      b'<< /S /GoTo /D [3 0 R /Fit] /Next 5 0 R >>']), 'application/pdf'),
                (docx(document=body(field(' = ', field(' PAGE '), ' + 1 '), field('HYPERLINK "https://example.org"'))),
                 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
                (docx(), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
                # A proofread document: tracked changes in the text, and inside an instruction that stays a page field.
                (docx(document=body(tracked('del', '<w:r><w:delText>ancien</w:delText></w:r>'),
                                    tracked('ins', '<w:r><w:t>nouveau</w:t></w:r>'),
                                    FIELD_BEGIN, instruction(' PAGE '),
                                    tracked('del', '<w:r><w:delInstrText xml:space="preserve"> \\* MERGEFORMAT </w:delInstrText></w:r>'),
                                    tracked('ins', instruction(' \\* Arabic ')), FIELD_SEPARATE, FIELD_END),
                      extra={'word/refs.xml': body(field(' ADDIN ZOTERO_ITEM CSL_CITATION {} '))}),
                 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))
    for data, kind in accepted:
        # The uploaded name and type are ignored; ours are served, always as an attachment.
        response = await upload(market, task, data=data, filename='texte.html', content_type='text/html')
        assert response.status_code == 201, response.text
        read = await market.http.get(response.json()['reference'].removeprefix('/api/v1'), headers=market.headers['owner'])
        assert read.status_code == 200 and read.content == data and read.headers['content-type'].startswith(kind)
        assert read.headers['content-disposition'].startswith('attachment;')
        assert read.headers['x-content-type-options'] == 'nosniff'
    assert (await upload(market, task, data=b'PK\x03\x04 not a zip')).status_code == 415


def utf16(text):
    return text.encode('utf-16')


@pytest.mark.parametrize('data', [
    # Word: macros, embedded objects, controls, templates and outside content.
    docx({'word/vbaProject.bin': 'x'}),
    docx({'word/embeddings/oleObject1.bin': 'x'}),
    docx({'word/activeX/activeX1.xml': '<ax/>'}),
    docx(document_rels=rels(f'Type="{NS}image" Target="https://tracker.example/x.png" TargetMode=\'EXTERNAL\'')),
    docx(document_rels=rels(f'TargetMode="External" Target="file:///t.dotm" Type="{NS}attachedTemplate"')),
    docx(document_rels=rels(f'Type="{NS}subDocument" Target="other.docx"')),
    docx(document_rels=rels(f'Type="{NS}oleObject" Target="embeddings/x.bin"')),
    docx(types=CONTENT_TYPES.replace('document.main+xml', 'document.macroEnabled.main+xml')),
    docx(types=CONTENT_TYPES.replace('wordprocessingml.document.main', 'WordprocessingML.Template.Main')),
    docx(types='<Types/>'),
    # Parser differentials: other encodings, entities, duplicate or escaped part names.
    docx({'word/_rels/settings.xml.rels': utf16(rels(f'Type="{NS}attachedTemplate" Target="x"'))}),
    docx(document_rels='<?xml version="1.0" encoding="ISO-8859-1"?>' + DOC_RELS),
    docx(document_rels='<!DOCTYPE r [<!ENTITY t "External">]>' + DOC_RELS),
    docx({'word/_rels/Document.xml.rels': rels(f'Type="{NS}attachedTemplate" Target="x"')}),
    docx({'word/%64ocument.xml': body()}),
    # Word fields that fetch outside content, also split across runs, in notes or headers.
    docx(document=body(field(' INCLUDE', 'TEXT "https://tracker.example/x" '))),
    docx(document=body(f'<w:fldSimple w:instr=" ddeauto c:\\\\windows\\\\calc.exe "><w:r><w:t>x</w:t></w:r></w:fldSimple>')),
    docx({'word/header1.xml': body(field('INCLUDEPICTURE "https://tracker.example/p.png" \\d'))}),
    docx({'word/footnotes.xml': body(field('LINK Excel.Sheet "C:\\\\x.xlsx"'))}),
    docx(document=body(field('  ', 'DDE', ' Excel "x" '))),
    # Only known harmless fields are accepted, in any part, nested ones judged on their own.
    docx(document=body(field('MACROBUTTON Run "Click"'))),
    docx(document=body(field(' IF 1 = 1 ', field('PAGE'), ' "x" '))),
    docx(document=body(field(' = ', field('LINK Excel.Sheet "x"'), ' + 1 '))),
    # The field name must be written out: a nested field in its place, or no name at all, is refused.
    docx(document=body(field(field('QUOTE "INCLUDETEXT"'), ' "https://tracker.example/x" '))),
    docx(document=body(field('  ', field(' PAGE '), ' INCLUDETEXT "https://tracker.example/x" '))),
    docx(document=body(field())),
    # Tracked changes must not decide what a field does: each way of accepting or rejecting them is judged.
    docx(document=body(FIELD_BEGIN, tracked('del', '<w:r><w:delInstrText xml:space="preserve"> PAGE </w:delInstrText></w:r>'),
                       instruction(' INCLUDETEXT "https://tracker.example/x" '), FIELD_END)),
    docx(document=body(FIELD_BEGIN, tracked('ins', instruction(' PAGE ')),
                       instruction(' INCLUDETEXT "https://tracker.example/x" '), FIELD_END)),
    docx(document=body(FIELD_BEGIN, tracked('del', instruction(' PAGE '), FIELD_SEPARATE),
                       instruction(' INCLUDETEXT "https://tracker.example/x" '), FIELD_END)),
    docx(document=body(FIELD_BEGIN, tracked('ins', field(' PAGE ')), instruction(' INCLUDETEXT "x" '), FIELD_END)),
    docx(document=body(FIELD_BEGIN, *[tracked('ins', instruction(' PAGE ')) for _ in range(11)], FIELD_END)),
    # The limits of a field may not sit in a tracked change, whoever made it.
    docx(document=body(tracked('del', FIELD_BEGIN, '<w:r><w:delInstrText xml:space="preserve"> PAGE </w:delInstrText></w:r>',
                               FIELD_SEPARATE, FIELD_END))),
    docx(document=body(tracked('ins', field(' PAGE ')))),
    docx(document=body(FIELD_BEGIN, instruction(' PAGE '), tracked('del', FIELD_END), instruction(' INCLUDETEXT "x" '), FIELD_END)),
    # Bounded work: a field made of thousands of pieces is refused, not explored.
    docx(document=body(FIELD_BEGIN, *[instruction(' ') for _ in range(2001)], instruction('PAGE'), FIELD_END)),
    docx(document=body(field(f'<w:fldSimple w:instr=" QUOTE &quot;INCLUDETEXT&quot; "><w:r><w:t>x</w:t></w:r></w:fldSimple>',
                             ' "https://tracker.example/x" '))),
    docx(document=body('<w:r><w:fldChar w:fldCharType="begin"/></w:r>'
                       '<w:r><w:delInstrText xml:space="preserve"> INCLUDETEXT "https://tracker.example/x" </w:delInstrText></w:r>'
                       '<w:r><w:fldChar w:fldCharType="end"/></w:r>')),
    docx(document=body(field('   '))),
    docx({'word/anything/part.xml': body(field('LINK Excel.Sheet "C:\\\\x.xlsx"'))}),
    docx(document=f'<w:document xmlns:w="{W}"><w:body><w:t>' + base64.b64encode(os.urandom(8 * 1024 * 1024)).decode()
         + '</w:t></w:body></w:document>', compression=zipfile.ZIP_DEFLATED),
    docx({'../outside.xml': '<x/>'}),
    docx({'word\\_rels\\x.rels': '<x/>'}),
    # Size: a tiny upload that would inflate far beyond any limit, oversized XML, too many parts.
    docx({'word/media/huge.xml': 'a' * (60 * 1024 * 1024)}, compression=zipfile.ZIP_DEFLATED),
    docx({'word/_rels/big.xml.rels': ' ' * (2 * 1024 * 1024)}),
    docx({f'word/part{i}.xml': '' for i in range(400)}),
    # PDF: actions and attachments, also behind escaped names and inside compressed object streams.
    pdf([], catalog_extra=b'/OpenAction 4 0 R '),
    pdf([b'<< /Type /Action /S /J#61vaScript >>']),
    pdf([b'<< /Type /Annot /J#53 (app.alert(1)) >>']),
    pdf([b'<< /Type /Action /S /Launch /F (calc.exe) >>']),
    pdf([b'<< /Names << /EmbeddedFiles 5 0 R >> >>']),
    pdf_object_stream(b'<< /S /JavaScript /JS (app.alert(1)) >>'),
    pdf_object_stream(b'<< /Type /Annot /AA << /O 7 0 R >> >>'),
    # Names stored as separate objects are resolved before they are compared.
    pdf([b'<< /Type /Annot /Subtype /Link /A 5 0 R >>', b'<< /S 6 0 R >>', b'/JavaScript']),
    pdf([b'<< /Type /Annot /Subtype /Link /A << /S /Hide /T (x) >> >>']),
    pdf([b'<< /Type /Annot /Subtype 5 0 R /Rect [0 0 1 1] >>', b'/FileAttachment']),
    pdf([b'<< /Type /Filespec /F (invoice.exe) /EF << /F 5 0 R >> >>', b'<< /Length 0 >>\nstream\n\nendstream']),
    encrypted_pdf(),
    # Too much to walk: refused rather than inspected partially.
    pdf([b'[' + b'0 ' * 200_001 + b']']),
    b'%PDF-1.7\nnot really a pdf',
])
async def test_active_or_oversized_documents_are_refused(market, data):
    from test_task_evidence import assigned
    task = await assigned(market)
    response = await upload(market, task, data=data, content_type='application/octet-stream')
    assert response.status_code == 415, response.text
    async with market.db() as db:
        assert not (await db.get(Task, uuid.UUID(task['task_id']))).input_spec_json.get('_evidence_files')
