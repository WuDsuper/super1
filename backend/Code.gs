/**
 * แฟ้มสะสมผลงานการพัฒนาตนเอง (Full Stack) : Backend API
 * Google Apps Script + Google Sheet + Google Drive
 * Frontend: GitHub Pages (เรียก API นี้ผ่าน fetch)
 * ผู้พัฒนา: นายสรวิศ จันพุ่ม ศึกษานิเทศก์ สพป.นครศรีธรรมราช เขต 1
 *
 * ติดตั้ง
 * 1) สร้าง Google Sheet > ส่วนขยาย > Apps Script วางโค้ดนี้ใน Code.gs
 * 2) เรียกฟังก์ชัน setup หนึ่งครั้ง และอนุญาตสิทธิ์
 * 3) ทำให้ใช้งานได้ > เว็บแอป > ดำเนินการในฐานะ: ฉัน > ผู้มีสิทธิ์: ทุกคน
 * 4) นำ URL ที่ลงท้าย /exec ไปใส่ใน frontend/assets/js/config.js
 *
 * ถ้าเคยใช้เวอร์ชัน 1 (Index.html) ใน Sheet เดิม ระบบจะย้ายข้อมูลเดิมเป็นการอบรมรายการแรกให้อัตโนมัติ
 */

const APP = {
  VERSION: '2.0.0',
  FOLDER_NAME: 'แฟ้มผลงานการอบรม',
  STATUSES: ['ยังไม่เริ่ม', 'กำลังดำเนินการ', 'เสร็จแล้ว'],
  TOKEN_SECONDS: 6 * 60 * 60
};

const HEADERS = {
  Settings: ['key', 'value', 'description'],
  Trainings: ['id', 'name', 'nameEn', 'category', 'level', 'organizer', 'dateStart', 'dateEnd', 'dateText', 'venue',
    'hours', 'role', 'orderRef', 'summary', 'color', 'icon', 'cover', 'published', 'order', 'createdAt', 'updatedAt'],
  Menus: ['id', 'name', 'icon', 'color', 'order', 'active', 'description', 'trainingId'],
  Contents: ['id', 'menuId', 'title', 'type', 'body', 'url', 'order', 'createdAt', 'updatedAt', 'attachments', 'trainingId'],
  Tasks: ['id', 'menuId', 'title', 'detail', 'dueDate', 'status', 'evidenceUrl', 'note', 'order', 'updatedAt', 'attachments', 'trainingId']
};
const WRITABLE = ['Trainings', 'Menus', 'Contents', 'Tasks'];
const TEXT_COLS = { Trainings: ['dateStart', 'dateEnd'], Tasks: ['dueDate'] };

/* ================= HTTP ================= */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!p.action) p.action = 'ping';
  return respond_(p);
}

function doPost(e) {
  let body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) {}
  return respond_(body);
}

function respond_(req) {
  let out;
  try { out = { ok: true, data: route_(req) }; }
  catch (err) { out = { ok: false, error: String((err && err.message) || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function route_(r) {
  ensureSetup_();
  switch (r.action) {
    case 'ping': return { app: 'training-portfolio', version: APP.VERSION };
    case 'getAll': return getAll_(isAuthed_(r.token));
    case 'login': return login_(r.password);
    case 'logout': if (r.token) CacheService.getScriptCache().remove('tk_' + r.token); return true;
    case 'verify': return { valid: isAuthed_(r.token) };
  }
  requireAuth_(r.token);
  switch (r.action) {
    case 'save': return withLock_(() => { save_(r.sheet, r.record || {}); return getAll_(true); });
    case 'remove': return withLock_(() => { remove_(r.sheet, r.id); return getAll_(true); });
    case 'reorder': return withLock_(() => {
      checkSheet_(r.sheet);
      (r.ids || []).forEach((id, i) => upsert_(r.sheet, { id: id, order: i + 1 }));
      return getAll_(true);
    });
    case 'setStatus': return withLock_(() => { upsert_('Tasks', { id: r.id, status: r.status }); return getAll_(true); });
    case 'saveSettings': return withLock_(() => { saveSettings_(r.settings || {}); return getAll_(true); });
    case 'createTraining': return withLock_(() => { const t = createTraining_(r.record || {}, r.template !== false); return { id: t.id, all: getAll_(true) }; });
    case 'duplicateTraining': return withLock_(() => { const t = duplicateTraining_(r.id); return { id: t.id, all: getAll_(true) }; });
    case 'upload': return upload_(r.file || {});
  }
  throw new Error('ไม่รู้จักคำสั่ง ' + r.action);
}

/* ================= Auth ================= */

function login_(password) {
  const real = String(getSettingsMap_().adminPassword || '');
  if (!real || String(password) !== real) {
    Utilities.sleep(800);
    throw new Error('รหัสผ่านไม่ถูกต้อง');
  }
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('tk_' + token, '1', APP.TOKEN_SECONDS);
  return { token: token, expiresIn: APP.TOKEN_SECONDS };
}

function isAuthed_(token) {
  return !!(token && CacheService.getScriptCache().get('tk_' + token));
}

function requireAuth_(token) {
  if (!isAuthed_(token)) throw new Error('AUTH: กรุณาเข้าสู่ระบบใหม่');
}

/* ================= Sheet helpers ================= */

function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

const CHECKED_ = {};

function sheet_(name) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    const h = HEADERS[name];
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#7c3aed').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  } else if (!CHECKED_[name]) {
    const cur = headOf_(sh);
    HEADERS[name].forEach(k => {
      if (cur.indexOf(k) < 0) {
        const c = Math.max(sh.getLastColumn(), 0) + 1;
        sh.getRange(1, c).setValue(k).setFontWeight('bold').setBackground('#7c3aed').setFontColor('#ffffff');
        cur.push(k);
      }
    });
  }
  if (!CHECKED_[name]) {
    const cur = headOf_(sh);
    (TEXT_COLS[name] || []).forEach(k => {
      const c = cur.indexOf(k) + 1;
      if (c > 0) sh.getRange(1, c, sh.getMaxRows(), 1).setNumberFormat('@');
    });
  }
  CHECKED_[name] = true;
  return sh;
}

function headOf_(sh) {
  const n = Math.max(sh.getLastColumn(), 1);
  return sh.getRange(1, 1, 1, n).getValues()[0].map(String);
}

function checkSheet_(name) {
  if (WRITABLE.indexOf(name) < 0) throw new Error('ไม่พบตารางข้อมูล ' + name);
}

function fmt_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Bangkok', 'yyyy-MM-dd');
  return v;
}

function readTable_(name) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  const head = (values.shift() || []).map(String);
  return values.filter(r => String(r[0]).trim() !== '').map(r => {
    const o = {};
    head.forEach((h, i) => { if (h) o[h] = fmt_(r[i]); });
    return o;
  });
}

function newId_(prefix) {
  return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
}

function nowText_() {
  return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
}

function upsert_(name, obj) {
  const sh = sheet_(name);
  const head = headOf_(sh);
  const ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(r => String(r[0]));
  const now = nowText_();
  if (!obj.id) {
    obj.id = newId_(name.charAt(0));
    if (head.indexOf('createdAt') > -1) obj.createdAt = now;
  }
  if (head.indexOf('updatedAt') > -1) obj.updatedAt = now;
  if (Array.isArray(obj.attachments)) obj.attachments = JSON.stringify(obj.attachments);
  const idx = ids.indexOf(String(obj.id));
  const existing = {};
  if (idx > 0) {
    const old = sh.getRange(idx + 1, 1, 1, head.length).getValues()[0];
    head.forEach((h, i) => { existing[h] = old[i]; });
  }
  const row = head.map(h => (obj[h] !== undefined ? obj[h] : (existing[h] !== undefined ? existing[h] : '')));
  if (idx > 0) sh.getRange(idx + 1, 1, 1, head.length).setValues([row]);
  else sh.appendRow(row);
  return obj;
}

function deleteWhere_(name, colName, values) {
  const set = {};
  [].concat(values).forEach(v => { set[String(v)] = true; });
  const sh = sheet_(name);
  const col = headOf_(sh).indexOf(colName) + 1;
  const last = sh.getLastRow();
  if (col < 1 || last < 2) return;
  const vals = sh.getRange(2, col, last - 1, 1).getValues();
  for (let i = vals.length - 1; i >= 0; i--) {
    if (set[String(vals[i][0])]) sh.deleteRow(i + 2);
  }
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function isTrue_(v) {
  return v === true || String(v).toUpperCase() === 'TRUE';
}

function getSettingsMap_() {
  const m = {};
  readTable_('Settings').forEach(r => { m[r.key] = r.value; });
  return m;
}

/* ================= Data ================= */

function getAll_(admin) {
  const settings = getSettingsMap_();
  delete settings.adminPassword;
  const byOrder = (a, b) => (Number(a.order) || 0) - (Number(b.order) || 0);
  let trainings = readTable_('Trainings').sort((a, b) => String(b.dateStart || '').localeCompare(String(a.dateStart || '')));
  if (!admin) trainings = trainings.filter(t => isTrue_(t.published));
  const ok = {};
  trainings.forEach(t => { ok[t.id] = true; });
  const own = r => ok[r.trainingId];
  let menus = readTable_('Menus').filter(own).sort(byOrder);
  if (!admin) menus = menus.filter(m => String(m.active).toUpperCase() !== 'FALSE');
  return {
    admin: !!admin,
    version: APP.VERSION,
    settings: settings,
    trainings: trainings,
    menus: menus,
    contents: readTable_('Contents').filter(own).sort(byOrder),
    tasks: readTable_('Tasks').filter(own).sort(byOrder),
    statuses: APP.STATUSES,
    folderUrl: admin ? (PropertiesService.getScriptProperties().getProperty('FOLDER_URL') || '') : ''
  };
}

function save_(sheetName, rec) {
  checkSheet_(sheetName);
  if (sheetName !== 'Trainings') {
    if (!rec.trainingId && rec.menuId) {
      const m = readTable_('Menus').filter(x => String(x.id) === String(rec.menuId))[0];
      if (m) rec.trainingId = m.trainingId;
    }
    if (!rec.id && !rec.trainingId) throw new Error('ไม่ระบุการอบรม');
  }
  if (!rec.id && (rec.order === undefined || rec.order === '')) {
    rec.order = readTable_(sheetName).filter(x => sheetName === 'Trainings' || String(x.trainingId) === String(rec.trainingId)).length + 1;
  }
  return upsert_(sheetName, rec);
}

function remove_(sheetName, id) {
  checkSheet_(sheetName);
  deleteWhere_(sheetName, 'id', id);
  if (sheetName === 'Trainings') {
    ['Menus', 'Contents', 'Tasks'].forEach(n => deleteWhere_(n, 'trainingId', id));
  } else if (sheetName === 'Menus') {
    deleteWhere_('Contents', 'menuId', id);
    deleteWhere_('Tasks', 'menuId', id);
  }
}

function saveSettings_(obj) {
  const sh = sheet_('Settings');
  const keys = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(r => String(r[0]));
  Object.keys(obj).forEach(k => {
    if (k === 'adminPassword' && !String(obj[k]).trim()) return;
    const i = keys.indexOf(k);
    if (i > 0) sh.getRange(i + 1, 2).setValue(obj[k]);
    else { sh.appendRow([k, obj[k], '']); keys.push(k); }
  });
}

function createTraining_(rec, useTemplate) {
  delete rec.id;
  if (rec.published === undefined) rec.published = false;
  const t = save_('Trainings', rec);
  if (useTemplate) {
    TEMPLATE.menus.forEach((m, i) => {
      const menu = save_('Menus', { name: m.name, icon: m.icon, color: m.color, description: m.description, active: true, order: i + 1, trainingId: t.id });
      (m.tasks || []).forEach((title, k) => save_('Tasks', { trainingId: t.id, menuId: menu.id, title: title, status: APP.STATUSES[0], order: i * 10 + k + 1 }));
      (m.contents || []).forEach((c, k) => save_('Contents', { trainingId: t.id, menuId: menu.id, title: c.title, type: c.type || 'text', body: c.body || '', order: k + 1 }));
    });
  }
  return t;
}

function duplicateTraining_(id) {
  const src = readTable_('Trainings').filter(t => String(t.id) === String(id))[0];
  if (!src) throw new Error('ไม่พบการอบรม');
  const copy = Object.assign({}, src, { name: src.name + ' (สำเนา)', published: false });
  delete copy.id; delete copy.createdAt;
  const t = save_('Trainings', copy);
  const map = {};
  readTable_('Menus').filter(m => String(m.trainingId) === String(id)).forEach(m => {
    const n = Object.assign({}, m, { trainingId: t.id }); delete n.id;
    map[m.id] = save_('Menus', n).id;
  });
  ['Contents', 'Tasks'].forEach(name => {
    readTable_(name).filter(r => String(r.trainingId) === String(id)).forEach(r => {
      const n = Object.assign({}, r, { trainingId: t.id, menuId: map[r.menuId] || '' }); delete n.id;
      if (name === 'Tasks') { n.status = APP.STATUSES[0]; n.attachments = ''; n.evidenceUrl = ''; }
      save_(name, n);
    });
  });
  return t;
}

/* ================= Files ================= */

function upload_(file) {
  if (!file.data) throw new Error('ไม่พบข้อมูลไฟล์');
  const folder = folderFor_(file.trainingId);
  const blob = Utilities.newBlob(Utilities.base64Decode(file.data), file.mimeType || 'application/octet-stream', file.name || 'file');
  const f = folder.createFile(blob);
  try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {
    try { f.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e2) {}
  }
  return { id: f.getId(), name: f.getName(), url: f.getUrl(), mimeType: blob.getContentType(), size: blob.getBytes().length };
}

function rootFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const folder = DriveApp.createFolder(APP.FOLDER_NAME);
  props.setProperty('FOLDER_ID', folder.getId());
  props.setProperty('FOLDER_URL', folder.getUrl());
  return folder;
}

function folderFor_(trainingId) {
  const root = rootFolder_();
  if (!trainingId) return root;
  const props = PropertiesService.getScriptProperties();
  const key = 'FOLDER_' + trainingId;
  const id = props.getProperty(key);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const t = readTable_('Trainings').filter(x => String(x.id) === String(trainingId))[0];
  const name = t ? String(t.name).slice(0, 80) : String(trainingId);
  const sub = root.createFolder(name);
  props.setProperty(key, sub.getId());
  return sub;
}

/* ================= Setup / Migration ================= */

function ensureSetup_() {
  const ss = ss_();
  if (Object.keys(HEADERS).some(n => !ss.getSheetByName(n))) setup();
}

function setup() {
  Object.keys(HEADERS).forEach(n => sheet_(n));
  const settingsEmpty = sheet_('Settings').getLastRow() < 2;
  if (settingsEmpty) writeRows_('Settings', SEED.settings);
  const hasTrainings = sheet_('Trainings').getLastRow() >= 2;
  const hasMenus = sheet_('Menus').getLastRow() >= 2;
  if (!hasTrainings && hasMenus) migrateV1_();
  else if (!hasTrainings) {
    writeRows_('Trainings', [SEED.training]);
    const tid = SEED.training.id;
    writeRows_('Menus', SEED.menus.map(r => Object.assign({ trainingId: tid }, r)));
    writeRows_('Contents', SEED.contents.map(r => Object.assign({ trainingId: tid }, r)));
    writeRows_('Tasks', SEED.tasks.map(r => Object.assign({ trainingId: tid }, r)));
  }
  rootFolder_();
}

/** ย้ายข้อมูลจากเวอร์ชัน 1 (การอบรมเดียว) เป็นการอบรมรายการแรก */
function migrateV1_() {
  const s = getSettingsMap_();
  const t = upsert_('Trainings', {
    name: s.trainingName || 'การอบรม', nameEn: s.trainingNameEn || '', organizer: s.organizer || '',
    dateStart: s.dateStart || '', dateEnd: s.dateEnd || '', dateText: s.dateText || '', venue: s.venue || '',
    role: s.ownerRole || '', orderRef: s.orderRef || '', cover: s.coverImage || '', category: 'อบรมเชิงปฏิบัติการ',
    color: 'violet', icon: 'school', published: true, order: 1
  });
  ['Menus', 'Contents', 'Tasks'].forEach(name => {
    const sh = sheet_(name);
    const col = headOf_(sh).indexOf('trainingId') + 1;
    const last = sh.getLastRow();
    if (last < 2) return;
    const rng = sh.getRange(2, col, last - 1, 1);
    rng.setValues(rng.getValues().map(r => [r[0] || t.id]));
  });
  if (!s.appTitle || s.appTitle === 'แฟ้มสะสมผลงานการฝึกอบรม') saveSettings_({ appTitle: 'แฟ้มสะสมผลงานการพัฒนาตนเอง' });
}

function writeRows_(name, rows) {
  if (!rows.length) return;
  const sh = sheet_(name);
  const head = headOf_(sh);
  const now = nowText_();
  const data = rows.map(r => head.map(h => {
    if ((h === 'createdAt' || h === 'updatedAt') && !r[h]) return now;
    return r[h] !== undefined ? r[h] : '';
  }));
  sh.getRange(sh.getLastRow() + 1, 1, data.length, head.length).setValues(data);
}

/* ================= Template สำหรับการอบรมใหม่ ================= */

const TEMPLATE = {
  menus: [
    { name: 'ข้อมูลการอบรม', icon: 'info', color: 'violet', description: 'รายละเอียด ที่มา และหนังสือราชการ',
      contents: [{ title: 'ภาพรวมการอบรม', body: 'หน่วยงานผู้จัด:\nวัตถุประสงค์:\nกลุ่มเป้าหมาย:' }] },
    { name: 'กำหนดการ', icon: 'event_note', color: 'blue', description: 'กำหนดการอบรม',
      contents: [{ title: 'กำหนดการวันที่ 1', type: 'timeline', body: '08.30 - 09.00 น. | ลงทะเบียน | \n09.00 - 12.00 น. | กิจกรรม | วิทยากร' }] },
    { name: 'องค์ความรู้จากการอบรม', icon: 'lightbulb', color: 'amber', description: 'สาระสำคัญจากการบรรยายและกิจกรรม',
      tasks: ['บันทึกสาระสำคัญจากการอบรม'] },
    { name: 'ชิ้นงานและผลงาน', icon: 'workspace_premium', color: 'pink', description: 'ชิ้นงานที่เกิดจากการอบรม',
      tasks: ['แนบชิ้นงานจากการอบรม'] },
    { name: 'ภาพกิจกรรม', icon: 'photo_library', color: 'orange', description: 'ภาพบรรยากาศการอบรม',
      tasks: ['รวบรวมภาพกิจกรรม'] },
    { name: 'เอกสารหลักฐาน', icon: 'folder_open', color: 'indigo', description: 'หนังสือราชการ คำสั่ง เกียรติบัตร',
      tasks: ['หนังสือขออนุมัติไปราชการ', 'เกียรติบัตรหรือวุฒิบัตร', 'รายงานผลการไปราชการ'] },
    { name: 'ถอดบทเรียนและการนำไปใช้', icon: 'psychology', color: 'rose', description: 'สิ่งที่ได้เรียนรู้และแนวทางขยายผล',
      tasks: ['ถอดบทเรียนและแนวทางนำไปใช้ในงานนิเทศ'] }
  ]
};

/* ================= ข้อมูลตั้งต้น ================= */

const SEED = {
  settings: [
    { key: 'appTitle', value: 'แฟ้มสะสมผลงานการพัฒนาตนเอง', description: 'ชื่อระบบ' },
    { key: 'ownerName', value: 'นายสรวิศ จันพุ่ม', description: 'ชื่อเจ้าของผลงาน' },
    { key: 'ownerPosition', value: 'ศึกษานิเทศก์ชำนาญการ', description: 'ตำแหน่ง' },
    { key: 'ownerOrg', value: 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษานครศรีธรรมราช เขต 1', description: 'สังกัด' },
    { key: 'ownerPhoto', value: '', description: 'ลิงก์รูปโปรไฟล์ (ถ้ามี)' },
    { key: 'reportTo', value: 'ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษาประถมศึกษานครศรีธรรมราช เขต 1', description: 'ผู้รับรายงาน' },
    { key: 'publicUrl', value: '', description: 'URL หน้าเว็บบน GitHub Pages (ใช้สร้าง QR ในรายงาน)' },
    { key: 'adminPassword', value: '1234', description: 'รหัสผ่านผู้ดูแล (ควรเปลี่ยน)' }
  ],
  training: {
    id: 'TR01', name: 'การอบรมเชิงปฏิบัติการพัฒนาศักยภาพศึกษานิเทศก์ผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา',
    nameEn: 'CONNEXTOR INNO WORKSHOP: FROM FUTURE LEADERS TO CHANGE MAKERS', category: 'อบรมเชิงปฏิบัติการ', level: 'สพฐ.',
    organizer: 'สำนักพัฒนานวัตกรรมการจัดการศึกษา สพฐ. ร่วมกับมูลนิธิสานอนาคตการศึกษา (คอนเน็กซ์อีดี)',
    dateStart: '2026-12-20', dateEnd: '2026-12-22', dateText: '20 - 22 ธันวาคม 2569', venue: 'โรงแรมเอวาน่า บางนา กรุงเทพมหานคร',
    hours: '', role: 'ศึกษานิเทศก์ผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา (CONNEXTOR INNO)',
    orderRef: 'คำสั่งสำนักงานคณะกรรมการการศึกษาขั้นพื้นฐาน ที่ 3336/2569 เรื่อง แต่งตั้งศึกษานิเทศก์ผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา (CONNEXTOR INNO)',
    summary: 'พัฒนาศักยภาพศึกษานิเทศก์ในบทบาทผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา ภายใต้โครงการคอนเน็กซ์อีดี มุ่งขับเคลื่อนการจัดการเรียนรู้ที่ยึดผู้เรียนเป็นศูนย์กลาง (Child Centric Learning) ผ่านศูนย์การเรียนรู้ (Learning Center)',
    color: 'violet', icon: 'rocket_launch', cover: '', published: true, order: 1
  },
  menus: [
    { id: 'M01', name: 'ข้อมูลการอบรม', icon: 'info', color: 'violet', order: 1, active: true, description: 'รายละเอียด ที่มา และหนังสือราชการที่เกี่ยวข้อง' },
    { id: 'M02', name: 'กำหนดการอบรม', icon: 'event_note', color: 'blue', order: 2, active: true, description: 'กำหนดการ 3 วัน 20 - 22 ธันวาคม 2569' },
    { id: 'M03', name: 'บทบาท CONNEXTOR INNO', icon: 'diversity_3', color: 'teal', order: 3, active: true, description: 'หน้าที่ตามคำสั่งแต่งตั้ง 5 ด้าน' },
    { id: 'M04', name: 'องค์ความรู้จากการอบรม', icon: 'lightbulb', color: 'amber', order: 4, active: true, description: 'บันทึกสาระสำคัญจากการบรรยายและกิจกรรม' },
    { id: 'M05', name: 'ชิ้นงานและผลงาน', icon: 'workspace_premium', color: 'pink', order: 5, active: true, description: 'ชิ้นงานจากการประชุมเชิงปฏิบัติการกลุ่ม' },
    { id: 'M06', name: 'แผนขับเคลื่อน Child Centric', icon: 'rocket_launch', color: 'green', order: 6, active: true, description: 'วิเคราะห์สถานศึกษาในเขตพื้นที่และออกแบบแผนการขับเคลื่อน' },
    { id: 'M07', name: 'ภาพกิจกรรม', icon: 'photo_library', color: 'orange', order: 7, active: true, description: 'ภาพบรรยากาศการอบรมทั้ง 3 วัน' },
    { id: 'M08', name: 'เอกสารหลักฐาน', icon: 'folder_open', color: 'indigo', order: 8, active: true, description: 'หนังสือราชการ คำสั่ง เกียรติบัตร และรายงานการไปราชการ' },
    { id: 'M09', name: 'ถอดบทเรียนและสะท้อนคิด', icon: 'psychology', color: 'rose', order: 9, active: true, description: 'สิ่งที่ได้เรียนรู้และแนวทางขยายผลในเขตพื้นที่' }
  ],
  contents: [
    { id: 'C01', menuId: 'M01', title: 'ภาพรวมการอบรม', type: 'text', order: 1, url: '',
      body: 'สำนักงานคณะกรรมการการศึกษาขั้นพื้นฐาน ร่วมกับมูลนิธิสานอนาคตการศึกษา คอนเน็กซ์อีดี จัดการอบรมเชิงปฏิบัติการพัฒนาศักยภาพศึกษานิเทศก์ผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา (CONNEXTOR INNO WORKSHOP: FROM FUTURE LEADERS TO CHANGE MAKERS)\n\nวันที่: 20 - 22 ธันวาคม 2569\nสถานที่: โรงแรมเอวาน่า บางนา กรุงเทพมหานคร\nผู้เข้าร่วม: ศึกษานิเทศก์ที่ได้รับแต่งตั้งเป็น CONNEXTOR INNO สำนักงานเขตละ 1 คน รวม 254 คน\n\nงบประมาณ: ค่าที่พักและค่าอาหารระหว่างการอบรม สพฐ. เป็นผู้รับผิดชอบ ค่าใช้จ่ายในการเดินทางไปราชการโอนจัดสรรมาตั้งเบิก ณ สำนักงานเขตพื้นที่การศึกษาต้นสังกัด (งบประมาณปี 2570 โครงการส่งเสริมพื้นที่นวัตกรรมการศึกษา)' },
    { id: 'C02', menuId: 'M01', title: 'ที่มาและความสำคัญ', type: 'text', order: 2, url: '',
      body: 'สพฐ. ร่วมกับมูลนิธิสานอนาคตการศึกษา คอนเน็กซ์อีดี ดำเนินโครงการคอนเน็กซ์อีดี เดิมมีคำสั่งแต่งตั้ง School Partner (SP) ต่อมาได้ยกเลิกคำสั่งดังกล่าวและแต่งตั้งศึกษานิเทศก์ผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา (CONNEXTOR INNO) เพื่อให้การพัฒนาคุณภาพการจัดการศึกษาของโรงเรียนในโครงการเป็นไปอย่างมีประสิทธิภาพ เกิดประโยชน์ต่อโรงเรียนและสำนักงานเขตพื้นที่การศึกษา ภายใต้ความร่วมมือและวัฒนธรรมการมีส่วนร่วมด้านการศึกษาในทุกระดับและทุกภาคส่วน' },
    { id: 'C03', menuId: 'M01', title: 'หนังสือราชการและคำสั่ง (ไฟล์ต้นฉบับ)', type: 'file', order: 3, body: 'บันทึกข้อความขออนุมัติไปราชการ หนังสือ สพฐ. คำสั่งแต่งตั้ง กำหนดการ และบัญชีจัดสรรงบประมาณ',
      url: 'https://drive.google.com/file/d/1HtRyiMYQGdfuVL3KJfjynXLFu8D4tJ1y/view' },
    { id: 'C04', menuId: 'M02', title: 'วันที่ 20 ธันวาคม 2569', type: 'timeline', order: 1, url: '',
      body: '12.00 - 13.00 น. | ลงทะเบียนเข้าร่วมอบรม | \n13.00 - 13.30 น. | พิธีเปิดการอบรม | ผู้อำนวยการสำนักพัฒนานวัตกรรมการจัดการศึกษา กล่าวรายงาน\nช่วงบ่าย | ชี้แจงแผนการดำเนินงานโครงการคอนเน็กซ์อีดี ตาม 5 ยุทธศาสตร์ ปี 2570 - 2571 และร่วมวางแผนการดำเนินงานของเขตพื้นที่การศึกษา | คณะทำงานมูลนิธิสานอนาคตการศึกษา\nช่วงบ่าย | การดำเนินงานสิ่งแวดล้อมศึกษาเพื่อการพัฒนาที่ยั่งยืน | สพฐ.\n16.00 - 17.00 น. | แนวทางการปฏิบัติงานของศึกษานิเทศก์ในบทบาท CONNEXTOR INNO | หัวหน้าหน่วยศึกษานิเทศก์ และคณะ\n18.00 - 20.00 น. | พบปะและมอบนโยบาย | ผู้แทน สพฐ.' },
    { id: 'C05', menuId: 'M02', title: 'วันที่ 21 ธันวาคม 2569', type: 'timeline', order: 2, url: '',
      body: 'ช่วงเช้า | ภาพรวมความร่วมมือภาครัฐและภาคเอกชน | \nช่วงเช้า | แผนการขับเคลื่อนกระบวนการ Child Centric Learning ผ่านศูนย์การเรียนรู้ (Learning Center) | คณะทำงานมูลนิธิ\nช่วงเช้า | การบริหารผู้มีส่วนได้ส่วนเสีย (Stakeholder Management) และการทำงานร่วมกัน (Collaboration) | PACRIM\nช่วงบ่าย | การคิดเชิงนวัตกรรม และกระบวนการออกแบบ (Design Thinking) | NIA และคณะวิทยากร\n15.45 - 16.30 น. | นำเสนอโรงเรียนต้นแบบ Child Centric (Learning Center Showcase) | คณะทำงานและผู้แทนโรงเรียน\n16.30 - 21.00 น. | ประชุมเชิงปฏิบัติการกลุ่ม วิเคราะห์สถานศึกษาในเขตพื้นที่ และออกแบบแผนการขับเคลื่อนกระบวนการ Child Centric | PACRIM / NIA ร่วมกับคณะทำงานภาครัฐและภาคเอกชน' },
    { id: 'C06', menuId: 'M02', title: 'วันที่ 22 ธันวาคม 2569', type: 'timeline', order: 3, url: '',
      body: 'ช่วงเช้า | Success case & Story telling | วิทยากรผู้ทรงคุณวุฒิ\nช่วงเช้า - 16.00 น. | นำเสนอแผนการขับเคลื่อนกระบวนการ Child Centric และแผนการขับเคลื่อนระยะต่อไป | คณะทำงาน\n16.00 - 16.30 น. | สรุปการร่วมกิจกรรม และพิธีปิดการอบรม | ผู้อำนวยการสำนักพัฒนานวัตกรรมการจัดการศึกษา' },
    { id: 'C07', menuId: 'M03', title: '1. ศึกษา วิเคราะห์ และจัดกลุ่มสถานศึกษา', type: 'text', order: 1, url: '',
      body: 'ใช้ข้อมูลจากระบบ School Management System (SMS) จำแนกสถานศึกษาในเขตพื้นที่การศึกษาออกเป็น 3 กลุ่ม ได้แก่ กลุ่มสีเขียว กลุ่มสีเหลือง และกลุ่มสีแดง' },
    { id: 'C08', menuId: 'M03', title: '2. ประสานความร่วมมือระดับเขตพื้นที่การศึกษา', type: 'text', order: 2, url: '',
      body: 'ดูแลสถานศึกษาในโครงการคอนเน็กซ์อีดีและเครือข่ายที่เกี่ยวข้อง เชื่อมโยงบริบทและความต้องการของสถานศึกษากับทรัพยากรหรือโครงการสนับสนุนจากภาคเอกชน เช่น Crowdfunding, World Library และ Learning Center' },
    { id: 'C09', menuId: 'M03', title: '3. ส่งเสริมการพัฒนาศักยภาพผู้บริหารและครู', type: 'text', order: 3, url: '',
      body: 'ให้คำแนะนำผ่านกระบวนการ PLC, Active Learning และการประยุกต์ใช้ AI พร้อมประสานความร่วมมือกับ School Partner (SP) ภาคเอกชน เพื่อพัฒนาและต่อยอดทักษะผ่านองค์ความรู้และความเชี่ยวชาญของแต่ละฝ่าย' },
    { id: 'C10', menuId: 'M03', title: '4. ขับเคลื่อนโครงการร่วมกับพันธมิตรในพื้นที่', type: 'text', order: 4, url: '',
      body: 'ส่งเสริมการจัดการเรียนรู้ที่ยึดผู้เรียนเป็นศูนย์กลาง (Child Centric Learning) ผ่านศูนย์การเรียนรู้ (Learning Center) รวมทั้งสนับสนุนการสร้างโรงเรียนต้นแบบในเขตพื้นที่การศึกษา' },
    { id: 'C11', menuId: 'M03', title: '5. รวบรวม ถอดบทเรียน และขยายผล', type: 'text', order: 5, url: '',
      body: 'รวบรวมผลการดำเนินงาน ถอดบทเรียน และขยายผลการดำเนินงานของโรงเรียนต้นแบบ เผยแพร่กรณีศึกษาที่ประสบความสำเร็จ และถ่ายทอดผลสำเร็จให้แก่พันธมิตร เพื่อต่อยอดเครือข่ายโรงเรียนพี่โรงเรียนน้องในพื้นที่' },
    { id: 'C12', menuId: 'M04', title: 'แผนการดำเนินงานโครงการคอนเน็กซ์อีดี 5 ยุทธศาสตร์ ปี 2570 - 2571', type: 'text', order: 1, url: '',
      body: 'บันทึกสาระสำคัญ:\n\nสิ่งที่นำไปใช้ในเขตพื้นที่:\n' },
    { id: 'C13', menuId: 'M04', title: 'Child Centric Learning ผ่านศูนย์การเรียนรู้ (Learning Center)', type: 'text', order: 2, url: '',
      body: 'บันทึกสาระสำคัญ:\n\nสิ่งที่นำไปใช้ในเขตพื้นที่:\n' },
    { id: 'C14', menuId: 'M04', title: 'Stakeholder Management และ Collaboration', type: 'text', order: 3, url: '',
      body: 'บันทึกสาระสำคัญ:\n\nสิ่งที่นำไปใช้ในเขตพื้นที่:\n' },
    { id: 'C15', menuId: 'M04', title: 'การคิดเชิงนวัตกรรมและ Design Thinking', type: 'text', order: 4, url: '',
      body: 'ขั้นตอน: Empathize, Define, Ideate, Prototype, Test\n\nบันทึกสาระสำคัญ:\n\nสิ่งที่นำไปใช้ในเขตพื้นที่:\n' },
    { id: 'C16', menuId: 'M04', title: 'Success case & Story telling', type: 'text', order: 5, url: '',
      body: 'บันทึกสาระสำคัญ:\n\nสิ่งที่นำไปใช้ในเขตพื้นที่:\n' },
    { id: 'C17', menuId: 'M06', title: 'การจัดกลุ่มสถานศึกษาในเขตพื้นที่ (ข้อมูล SMS)', type: 'text', order: 1, url: '',
      body: 'กลุ่มสีเขียว: \nกลุ่มสีเหลือง: \nกลุ่มสีแดง: \n\nข้อค้นพบจากการวิเคราะห์:\n' }
  ],
  tasks: [
    { id: 'T01', menuId: 'M04', title: 'บันทึกสาระสำคัญการอบรมวันที่ 1', detail: 'สรุปการบรรยายวันที่ 20 ธันวาคม 2569', dueDate: '2026-12-20', status: 'ยังไม่เริ่ม', order: 1 },
    { id: 'T02', menuId: 'M04', title: 'บันทึกสาระสำคัญการอบรมวันที่ 2', detail: 'Child Centric, Stakeholder Management, Design Thinking', dueDate: '2026-12-21', status: 'ยังไม่เริ่ม', order: 2 },
    { id: 'T03', menuId: 'M04', title: 'บันทึกสาระสำคัญการอบรมวันที่ 3', detail: 'Success case & Story telling', dueDate: '2026-12-22', status: 'ยังไม่เริ่ม', order: 3 },
    { id: 'T04', menuId: 'M05', title: 'ชิ้นงาน Design Thinking จากการประชุมกลุ่ม', detail: 'แนบภาพถ่ายหรือไฟล์ชิ้นงาน', dueDate: '2026-12-21', status: 'ยังไม่เริ่ม', order: 4 },
    { id: 'T05', menuId: 'M06', title: 'วิเคราะห์และจัดกลุ่มสถานศึกษาในเขตจากระบบ SMS', detail: 'จำแนกกลุ่มสีเขียว สีเหลือง สีแดง', dueDate: '2026-12-21', status: 'ยังไม่เริ่ม', order: 5 },
    { id: 'T06', menuId: 'M06', title: 'ออกแบบแผนการขับเคลื่อนกระบวนการ Child Centric ของเขต', detail: 'ผลงานจากการประชุมเชิงปฏิบัติการกลุ่ม', dueDate: '2026-12-22', status: 'ยังไม่เริ่ม', order: 6 },
    { id: 'T07', menuId: 'M06', title: 'นำเสนอแผนการขับเคลื่อนและแผนระยะต่อไป', detail: 'ไฟล์นำเสนอและภาพการนำเสนอ', dueDate: '2026-12-22', status: 'ยังไม่เริ่ม', order: 7 },
    { id: 'T08', menuId: 'M07', title: 'รวบรวมภาพกิจกรรมการอบรมทั้ง 3 วัน', detail: 'อัปโหลดภาพหรือแนบลิงก์โฟลเดอร์ภาพ', dueDate: '2026-12-22', status: 'ยังไม่เริ่ม', order: 8 },
    { id: 'T09', menuId: 'M08', title: 'เกียรติบัตรหรือวุฒิบัตรการอบรม', detail: '', dueDate: '', status: 'ยังไม่เริ่ม', order: 9 },
    { id: 'T10', menuId: 'M08', title: 'รายงานผลการไปราชการเสนอผู้อำนวยการ สพป.', detail: 'สรุปผลการอบรมและข้อเสนอการขยายผล', dueDate: '', status: 'ยังไม่เริ่ม', order: 10 },
    { id: 'T11', menuId: 'M03', title: 'ประสานภาคเอกชนเชื่อมโยงทรัพยากรสู่สถานศึกษา', detail: 'Crowdfunding, World Library, Learning Center', dueDate: '', status: 'ยังไม่เริ่ม', order: 11 },
    { id: 'T12', menuId: 'M09', title: 'ถอดบทเรียนและแนวทางขยายผลในเขตพื้นที่', detail: 'สิ่งที่ได้เรียนรู้ สิ่งที่จะนำไปใช้ และโรงเรียนเป้าหมาย', dueDate: '', status: 'ยังไม่เริ่ม', order: 12 }
  ]

};
