"""Private, bounded photo and document evidence attached to the existing task contract."""
import asyncio
import hashlib
import io
import os
import re
import uuid
import zipfile
import zlib
from collections import deque
from pathlib import Path
from urllib.parse import unquote
from xml.etree import ElementTree

from fastapi import HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import lazyload

from app.middleware.audit import log_audit
from app.models import Agent, Assignment, Job, Task
from app.models.human import WorkerProfile
from app.services.human_workers import require_eligible_executor
from app.services.task_access import load_execution_task

MAX_PHOTO_BYTES = 10 * 1024 * 1024
MAX_TASK_PHOTOS = 10
PHOTO_TYPES = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}
DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
# Writers, proofreaders and translators deliver documents, not photos.
DOCUMENT_TYPES = {'application/pdf': 'pdf', DOCX: 'docx'}
FILE_TYPES = {**PHOTO_TYPES, **DOCUMENT_TYPES}


# Document checks are defence in depth, not a guarantee. They refuse what we can
# recognize as active or outside content after parsing the file the way a reader
# would; they do not sandbox the reader and other tricks may remain (residual risk,
# accepted). The controls that matter are elsewhere: files are stored privately,
# always served as attachments with our own content type and `nosniff`, never
# inline, and the recipient is told the file comes from the other participant.
MAX_ZIP_ENTRIES = 300
MAX_XML_PART_BYTES = 1024 * 1024
# Text parts (body, headers, notes) can be long; they are read whole or the file is refused.
MAX_STORY_PART_BYTES = 10 * 1024 * 1024
MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024
MAX_COMPRESSION_RATIO = 100
MAX_PDF_OBJECTS = 20_000
UNSAFE_DOCUMENT = 'Save this document as a PDF without links to outside content, then add it again'
DOCX_MAIN = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'
OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
PACKAGE = 'http://schemas.openxmlformats.org/package/2006/relationships/'
MICROSOFT = 'http://schemas.microsoft.com/office/'
HYPERLINK = OFFICE + 'hyperlink'
# The ordinary parts of a Word document. Any other relationship refuses the file.
ALLOWED_RELATIONSHIPS = {OFFICE + name for name in (
    'officeDocument', 'styles', 'settings', 'numbering', 'fontTable', 'theme', 'webSettings',
    'footnotes', 'endnotes', 'header', 'footer', 'comments', 'image', 'hyperlink',
    'extended-properties', 'custom-properties', 'customXml', 'customXmlProps', 'glossaryDocument')} | {
    PACKAGE + 'metadata/core-properties', PACKAGE + 'metadata/thumbnail',
    MICROSOFT + '2007/relationships/stylesWithEffects', MICROSOFT + '2011/relationships/people',
    MICROSOFT + '2011/relationships/commentsExtended', MICROSOFT + '2016/09/relationships/commentsIds',
    MICROSOFT + '2018/08/relationships/commentsExtensible'}
UNSAFE_PARTS = ('word/embeddings/', 'activex', 'oleobject', 'vbaproject', 'vbadata')
UNSAFE_CONTENT_TYPES = ('macroenabled', 'template', 'vbaproject', 'activex', 'oleobject')
XML_ENCODING = re.compile(rb'^\s*<\?xml[^>]*?encoding\s*=\s*["\']([^"\']*)["\']')
UNSAFE_PDF_KEYS = {'/JS', '/JavaScript', '/Launch', '/EmbeddedFile', '/EmbeddedFiles', '/RichMedia',
                   '/XFA', '/OpenAction', '/AA', '/EF', '/RF'}
UNSAFE_PDF_ACTIONS = {'/JavaScript', '/Launch', '/SubmitForm', '/ImportData', '/GoToR', '/GoToE'}
UNSAFE_PDF_TYPES = {'/EmbeddedFile', '/RichMedia', '/FileAttachment'}
# A link may only go to a web address, a place in the document or a viewer command.
SAFE_PDF_ACTIONS = {'/URI', '/GoTo', '/Named'}
WORD = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
# Fields a document may contain: numbering, dates, references, indexes and properties.
# Any other field (INCLUDE*, DDE*, LINK, IMPORT, DATABASE, MACROBUTTON…) refuses the file.
SAFE_FIELDS = {'PAGE', 'NUMPAGES', 'SECTIONPAGES', 'SECTION', 'DATE', 'TIME', 'CREATEDATE', 'SAVEDATE',
               'PRINTDATE', 'TOC', 'TC', 'TOA', 'TA', 'INDEX', 'XE', 'REF', 'PAGEREF', 'NOTEREF',
               'STYLEREF', 'SEQ', 'HYPERLINK', 'BIBLIOGRAPHY', 'CITATION', 'AUTHOR', 'TITLE', 'SUBJECT',
               'FILENAME', 'NUMWORDS', 'NUMCHARS', 'EQ', 'SYMBOL', 'FORMTEXT', 'FORMCHECKBOX',
               'FORMDROPDOWN', 'LISTNUM',
               # Data kept for reference managers and document properties: nothing is fetched or run.
               'ADDIN', 'DOCPROPERTY'}
# Tracked changes: what is inside may or may not be there once the reader accepts or rejects it.
REVISIONS = {WORD + name for name in ('ins', 'del', 'moveFrom', 'moveTo')}
MAX_REVISED_SEGMENTS = 10
MAX_FIELD_SEGMENTS = 2_000
MAX_FIELD_NAME = 32
# Steps allowed to judge the fields of one XML part, whatever its fields look like.
MAX_FIELD_WORK = 1_000_000
MAX_PDF_NODES = 200_000


def refuse():
    raise HTTPException(415, UNSAFE_DOCUMENT)


def part_key(name: str) -> str:
    return unquote(name).replace('\\', '/').lstrip('/').lower()


def parse_xml(archive, info, limit=MAX_XML_PART_BYTES):
    """Read one bounded XML part as plain UTF-8 without declarations that change its meaning."""
    with archive.open(info) as part:
        content = part.read(limit + 1)
    if len(content) > limit:
        refuse()
    if content.startswith((b'\xff\xfe', b'\xfe\xff', b'\x00\x00\xfe\xff')) or b'\x00' in content:
        refuse()
    content = content.removeprefix(b'\xef\xbb\xbf')
    upper = content.upper()
    if b'<!DOCTYPE' in upper or b'<!ENTITY' in upper:
        refuse()
    declared = XML_ENCODING.match(content)
    if declared and declared.group(1).lower().replace(b'_', b'-') not in (b'utf-8', b'utf8'):
        refuse()
    try:
        return ElementTree.fromstring(content)
    except ElementTree.ParseError:
        refuse()


def local(tag: str) -> str:
    return tag.rsplit('}', 1)[-1]


def unsafe_field(instruction: str) -> bool:
    words = instruction.strip().split()
    if not words:
        return False
    first = words[0].upper()
    return first not in SAFE_FIELDS and not first.startswith('=')


def text_segment(value: str, revised: bool) -> tuple:
    """What a piece of instruction text contributes to the field name, worked out once.

    (kind, opens with a space, first token, the token ends inside this piece, only spaces, revised)
    """
    stripped = value.lstrip()
    first = stripped.split(None, 1)[0] if stripped else ''
    return ('text', stripped != value, first[:MAX_FIELD_NAME + 1], len(stripped) > len(first),
            bool(value) and not stripped, revised)


def field_name(segments: list[tuple], absent: set[int], budget: list[int]) -> tuple[str, bool]:
    """The first word of the instruction in one arrangement, and whether a nested field precedes it."""
    word = ''
    for index, segment in enumerate(segments):
        budget[0] -= 1
        if budget[0] < 0:
            refuse()
        if index in absent:
            continue
        if segment[0] == 'nested':
            if not word:
                return '', True
            continue
        _, leading_space, token, ends_here, only_spaces, _ = segment
        if only_spaces or (word and leading_space):
            if word:
                return word, False
            continue
        if not token:
            continue
        word += token
        if ends_here or len(word) > MAX_FIELD_NAME:
            return word, False
    return word, False


def field_is_unsafe(segments: list[tuple], budget: list[int]) -> bool:
    """Whether a complex field can become something other than a named, allowed field.

    ``segments`` are the pieces of its instruction in document order: literal
    text, or the place of a nested field, each marked when it sits in a tracked
    change. A proofread document is delivered with its changes still pending,
    so the field is judged in every combination of accepting or rejecting them.
    A field whose name is not written out is refused: with no literal word, or
    with a nested field before the first one, Word computes the name itself.
    """
    optional = [index for index, segment in enumerate(segments) if segment[-1]]
    if len(segments) > MAX_FIELD_SEGMENTS or len(optional) > MAX_REVISED_SEGMENTS:
        return True
    for mask in range(1 << len(optional)):
        absent = {optional[bit] for bit in range(len(optional)) if mask >> bit & 1}
        word, computed = field_name(segments, absent, budget)
        if computed:
            return True
        if word:
            if word.upper() not in SAFE_FIELDS and not word.startswith('='):
                return True
        elif not optional:
            return True
    return False


def check_fields(root):
    """Refuse fields that fetch outside content, even split across runs or hidden in tracked changes.

    The limits of a field never depend on the reader: a field marker inside a
    tracked change refuses the file. Only the text of an instruction may be
    revised, and it is then judged in every arrangement.
    """
    open_fields: list[dict] = []
    budget = [MAX_FIELD_WORK]
    # Explicit stack, in document order: the depth of the XML is the uploader's choice.
    stack = [(root, False)]
    while stack:
        element, revised = stack.pop()
        tag = element.tag
        revised = revised or tag in REVISIONS
        stack.extend((child, revised) for child in reversed(element))
        top = open_fields[-1] if open_fields else None
        if tag == WORD + 'fldSimple':
            if unsafe_field(element.get(WORD + 'instr') or ''):
                refuse()
            if top and top['instruction']:
                top['segments'].append(('nested', revised))
        elif tag in (WORD + 'instrText', WORD + 'delInstrText'):
            text = element.text or ''
            if top:
                # Text after "separate" is the displayed result, not an instruction.
                if top['instruction']:
                    top['segments'].append(text_segment(text, revised or tag == WORD + 'delInstrText'))
            elif unsafe_field(text):
                refuse()
        elif tag == WORD + 'fldChar':
            if revised:
                refuse()
            kind = element.get(WORD + 'fldCharType')
            if kind == 'begin':
                if top and top['instruction']:
                    top['segments'].append(('nested', False))
                open_fields.append({'instruction': True, 'segments': []})
            elif kind in ('separate', 'end') and top:
                if top['instruction'] and field_is_unsafe(top['segments'], budget):
                    refuse()
                top['instruction'] = False
                if kind == 'end':
                    open_fields.pop()
    # A field left open is judged as it stands.
    if any(field['instruction'] and field_is_unsafe(field['segments'], budget) for field in open_fields):
        refuse()


def docx_type(data: bytes) -> str | None:
    """A plain Word document: no macros, embedded objects, templates or outside content."""
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            entries = archive.infolist()
            if len(entries) > MAX_ZIP_ENTRIES:
                refuse()
            total, seen = 0, set()
            # Every entry is inspected, including a second one with the same name.
            for info in entries:
                name = info.filename
                key = part_key(name)
                if ('\\' in name or name.startswith('/') or '..' in key.split('/')
                        or key.startswith('/') or key in seen):
                    refuse()
                seen.add(key)
                total += info.file_size
                ratio = info.file_size / max(info.compress_size, 1)
                if (info.flag_bits & 0x1 or total > MAX_UNCOMPRESSED_BYTES
                        or (info.file_size > 64 * 1024 and ratio > MAX_COMPRESSION_RATIO)):
                    refuse()
                if any(marker in key for marker in UNSAFE_PARTS):
                    refuse()
            if '[content_types].xml' not in seen or 'word/document.xml' not in seen:
                return None
            main_type = None
            for info in entries:
                key = part_key(info.filename)
                if key == '[content_types].xml':
                    for element in parse_xml(archive, info).iter():
                        kind = (element.get('ContentType') or '').lower()
                        if any(marker in kind for marker in UNSAFE_CONTENT_TYPES):
                            refuse()
                        if local(element.tag) == 'Override' and part_key(element.get('PartName') or '') == 'word/document.xml':
                            main_type = kind
                elif key.endswith('.xml'):
                    # Any part can be wired in by a relationship: every one is checked whole.
                    check_fields(parse_xml(archive, info, MAX_STORY_PART_BYTES))
                elif key.endswith('.rels'):
                    for element in parse_xml(archive, info).iter():
                        if local(element.tag) != 'Relationship':
                            continue
                        kind = element.get('Type') or ''
                        mode = (element.get('TargetMode') or 'Internal').lower()
                        if kind not in ALLOWED_RELATIONSHIPS or (mode != 'internal' and kind != HYPERLINK):
                            refuse()
            if main_type != DOCX_MAIN:
                refuse()
    except (zipfile.BadZipFile, zipfile.LargeZipFile, KeyError, ValueError, RuntimeError,
            EOFError, NotImplementedError, OSError, zlib.error):
        return None
    return DOCX


class PdfWalk:
    """One bounded traversal: each indirect object is checked once per role, total work capped.

    References are queued rather than followed recursively, so neither a long chain nor a
    cycle nor a wide fan-out of references can multiply the work or the recursion depth.
    """

    def __init__(self):
        self.visited: set[tuple[int, int, bool]] = set()
        self.queue: deque = deque()
        self.nodes = 0

    @staticmethod
    def name(value):
        # Names compared below may be stored as separate objects; read them without walking.
        from pypdf.generic import IndirectObject
        return value.get_object() if isinstance(value, IndirectObject) else value

    def follow(self, value, depth, action):
        from pypdf.generic import IndirectObject
        if isinstance(value, IndirectObject):
            self.queue.append((value, action))
        else:
            self.scan(value, depth + 1, action)

    def scan(self, value, depth=0, action=False):
        from pypdf.generic import ArrayObject, DictionaryObject
        self.nodes += 1
        if depth > 64 or self.nodes > MAX_PDF_NODES:
            refuse()
        if isinstance(value, DictionaryObject):
            kind = self.name(value.get('/S'))
            if (action or self.name(value.get('/Type')) == '/Action') and '/S' in value and kind not in SAFE_PDF_ACTIONS:
                refuse()
            if kind in UNSAFE_PDF_ACTIONS:
                refuse()
            if self.name(value.get('/Type')) in UNSAFE_PDF_TYPES or self.name(value.get('/Subtype')) in UNSAFE_PDF_TYPES:
                refuse()
            for key in value:
                if key in UNSAFE_PDF_KEYS:
                    refuse()
                # An action is checked as an action where it is used, even stored as a separate object.
                self.follow(value.raw_get(key), depth, action=key in ('/A', '/Next'))
        elif isinstance(value, ArrayObject):
            for item in list.__iter__(value):
                self.follow(item, depth, action)

    def drain(self):
        while self.queue:
            reference, action = self.queue.popleft()
            key = (reference.idnum, reference.generation, action)
            if key in self.visited:
                continue
            self.visited.add(key)
            self.scan(reference.get_object(), 0, action)


def pdf_is_plain(data: bytes) -> None:
    """Parse the PDF as a reader would (escaped names, object streams) and refuse actions."""
    from pypdf import PdfReader
    from pypdf.generic import IndirectObject
    try:
        reader = PdfReader(io.BytesIO(data), strict=False)
        if reader.is_encrypted:
            refuse()
        trailer = reader.trailer
        ids = {(number, generation) for generation, table in reader.xref.items() for number in table}
        ids |= {(number, 0) for number in reader.xref_objStm}
        if len(ids) > MAX_PDF_OBJECTS:
            refuse()
        walk = PdfWalk()
        walk.scan(trailer)
        for number, generation in sorted(ids):
            walk.queue.append((IndirectObject(number, generation, reader), False))
        walk.drain()
    except HTTPException:
        raise
    except Exception:  # noqa: BLE001 - a PDF we cannot read completely is refused.
        refuse()


def document_type(data: bytes) -> str | None:
    """A PDF or a plain Word document, recognized from its content alone."""
    if data.startswith(b'%PDF-'):
        pdf_is_plain(data)
        return 'application/pdf'
    if data.startswith(b'PK\x03\x04'):
        return docx_type(data)
    return None


def photo_type(data: bytes) -> str:
    """Recognize allowed binary signatures; a client MIME/filename is never proof."""
    document = document_type(data)
    if document:
        return document
    if len(data) >= 4 and data.startswith(b'\xff\xd8\xff'):
        return 'image/jpeg'
    if len(data) >= 24 and data.startswith(b'\x89PNG\r\n\x1a\n') and data[12:16] == b'IHDR':
        return 'image/png'
    if (len(data) >= 16 and data[:4] == b'RIFF' and data[8:12] == b'WEBP'
            and data[12:16] in (b'VP8 ', b'VP8L', b'VP8X')
            and int.from_bytes(data[4:8], 'little') == len(data) - 8):
        return 'image/webp'
    raise HTTPException(415, 'Use a JPEG, PNG or WebP photo, or a PDF or Word (DOCX) document')


def records(task):
    value = (task.input_spec_json or {}).get('_evidence_files', [])
    if not isinstance(value, list) or len(value) > MAX_TASK_PHOTOS or any(not isinstance(row, dict) for row in value):
        raise HTTPException(409, 'Photo evidence records need review')
    return value


def storage_path(task_id: uuid.UUID, file_id: uuid.UUID, media_type: str, *, create=False) -> Path:
    root = Path(os.environ.get('UPLOAD_DIR', '/app/uploads')).resolve()
    human = root / 'human'
    folder = human / str(task_id)
    target = folder / f'{file_id}.{FILE_TYPES[media_type]}'
    # All path segments are server-issued UUIDs; refuse filesystem symlinks too.
    if any(path.is_symlink() for path in (human, folder, target)):
        raise HTTPException(503, 'Private photo storage is unavailable')
    if create:
        root.mkdir(parents=True, exist_ok=True, mode=0o700)
        human.mkdir(exist_ok=True, mode=0o700)
        folder.mkdir(exist_ok=True, mode=0o700)
    return target


async def assigned_worker(db, task_id, user):
    profile = await db.get(WorkerProfile, user.id, populate_existing=True)
    assignment = await db.scalar(select(Assignment).options(lazyload('*')).join(Agent, Agent.id == Assignment.agent_id)
        .where(Assignment.task_id == task_id, Assignment.status == 'active',
               Assignment.agent_id == profile.agent_id, Agent.developer_user_id == user.id)) if profile else None
    if not assignment:
        raise HTTPException(403, 'No active assignment owned by this worker')
    return assignment


def write_private(path, data):
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_NOFOLLOW', 0)
    descriptor = os.open(path, flags, 0o600)
    try:
        with os.fdopen(descriptor, 'wb') as output:
            output.write(data)
            output.flush()
            os.fsync(output.fileno())
    except BaseException:
        path.unlink(missing_ok=True)
        raise


async def upload_photo(db, task_id, user, upload: UploadFile):
    task = await db.get(Task, task_id, options=[lazyload('*')])
    if not task or not task.human_contract_json:
        raise HTTPException(404, 'Human Task not found')
    # Reject unrelated users before reading a potentially large file.
    await assigned_worker(db, task_id, user)
    data = bytearray()
    while chunk := await upload.read(64 * 1024):
        data.extend(chunk)
        if len(data) > MAX_PHOTO_BYTES:
            raise HTTPException(413, 'Each file must be at most 10 MB')
    # Archive inspection is CPU work on untrusted input: keep it off the event loop.
    media_type = await asyncio.to_thread(photo_type, bytes(data))
    # Serialize the final assignment/funding/dependency check and the file limit.
    _, task = await load_execution_task(db, task_id)
    if not task.human_contract_json:
        raise HTTPException(404, 'Human Task not found')
    if task.status not in ('assigned', 'in_progress', 'validation_failed'):
        raise HTTPException(409, 'This task is not accepting evidence')
    assignment = await assigned_worker(db, task_id, user)
    await require_eligible_executor(db, task, assignment.agent_id, accepting=False)
    existing = records(task)
    if len(existing) >= MAX_TASK_PHOTOS:
        raise HTTPException(409, 'This task already has 10 files')
    file_id = uuid.uuid4()
    path = None
    created = False
    try:
        path = storage_path(task.id, file_id, media_type, create=True)
        await asyncio.to_thread(write_private, path, data)
        created = True
        record = {'id': str(file_id), 'type': media_type, 'size': len(data),
                  'sha256': hashlib.sha256(data).hexdigest(), 'author_user_id': str(user.id)}
        task.input_spec_json = {**(task.input_spec_json or {}), '_evidence_files': [*existing, record]}
        await log_audit(db, actor_type='user', actor_id=str(user.id), action='human_task.evidence_uploaded',
            entity_type='task', entity_id=str(task.id), payload={'file_id': str(file_id), 'type': media_type,
                                                               'size': len(data), 'sha256': record['sha256']})
        await db.commit()
    except BaseException:
        if created:
            path.unlink(missing_ok=True)
        raise
    return {'reference': f'/api/v1/human-tasks/{task.id}/evidence/{file_id}'}


def release_files(task, user):
    """Forget the files a worker attached before giving the mission back.

    The successor must not read them, and they would use up the task's file limit.
    Returns the paths to delete once the change is committed.
    """
    kept, removed = [], []
    for record in records(task):
        if record.get('author_user_id') == str(user.id) and record.get('type') in FILE_TYPES:
            try:
                removed.append(storage_path(task.id, uuid.UUID(record['id']), record['type']))
            except (KeyError, ValueError):
                kept.append(record)
        else:
            kept.append(record)
    if removed:
        task.input_spec_json = {**(task.input_spec_json or {}), '_evidence_files': kept}
    return removed


async def download_photo(db, task_id, file_id, identity):
    task = await db.get(Task, task_id, options=[lazyload('*')])
    if not task or not task.human_contract_json:
        raise HTTPException(404, 'Human Task not found')
    user, delegation = identity
    record = next((row for row in records(task) if row.get('id') == str(file_id)), None)
    job = await db.get(Job, task.job_id, options=[lazyload('*')])
    if delegation:
        if (task.human_contract_json.get('delegation_id') != str(delegation.id)
                or task.human_contract_json.get('principal_id') != str(delegation.principal_id)
                or job.client_user_id != user.id):
            raise HTTPException(403, 'Photo evidence is outside this mandate')
    elif job.client_user_id != user.id and user.role != 'admin':
        assignments = (await db.scalars(select(Assignment).options(lazyload('*')).join(Agent, Agent.id == Assignment.agent_id)
            .where(Assignment.task_id == task.id, Agent.developer_user_id == user.id))).all()
        # Reassigned workers keep their own photos, but cannot read a successor's.
        if not any(a.status == 'active' for a in assignments) and not (
                assignments and record and record.get('author_user_id') == str(user.id)):
            raise HTTPException(403, 'Photo evidence is not accessible to this account')
    if not record or record.get('type') not in FILE_TYPES:
        raise HTTPException(404, 'Photo evidence not found')
    path = storage_path(task.id, file_id, record['type'])
    if not path.is_file() or path.stat().st_size != record.get('size'):
        raise HTTPException(404, 'Photo evidence is unavailable')
    return path, record['type']
