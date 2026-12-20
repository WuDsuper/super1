/* ===== กู้คืนข้อมูลที่บันทึกไว้ในโหมดตัวอย่าง (localStorage) เข้าสู่ Google Sheet ===== */
const DEMO_KEY = 'fp_demo_v2', DONE_KEY = 'fp_restored_ids';
const SEED_IDS = new Set(['TR01','TR02','TR03','M01','M02','M04','M06','M08','N01','N02','P01','C01','C05','C13',
  'T01','T02','T05','T06','T09','U01','U02','U03','V01']);
let DEMO = null, PLAN = [], DONE = new Set();

(async function init(){
  ensureShell();
  try { DONE = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]')); } catch(e){}
  try { DEMO = JSON.parse(localStorage.getItem(DEMO_KEY) || 'null'); } catch(e){ DEMO = null; }
  try { await loadAll(); } catch(e){ $('#app').innerHTML = `<div class="page">${emptyBox('cloud_off','โหลดข้อมูลไม่สำเร็จ: ' + esc(e.message))}</div>`; return; }
  render();
})();

/* รายการที่ผู้ใช้สร้างหรือแก้ไขในโหมดตัวอย่าง: มี updatedAt หรือรหัสไม่ใช่ข้อมูลตัวอย่าง */
const touched = r => !!r.updatedAt || !SEED_IDS.has(r.id);

function buildPlan(){
  if(!DEMO) return [];
  const groups = [];
  DEMO.trainings.forEach(t => {
    const isNew = !SEED_IDS.has(t.id);
    const menus = DEMO.menus.filter(m => m.trainingId === t.id);
    const items = [
      ...DEMO.contents.filter(c => c.trainingId === t.id && touched(c)).map(c => ({kind:'Contents', rec:c})),
      ...DEMO.tasks.filter(x => x.trainingId === t.id && touched(x)).map(x => ({kind:'Tasks', rec:x}))
    ].filter(i => !DONE.has(i.rec.id));
    const newMenus = menus.filter(m => touched(m) && !DONE.has(m.id));
    if(!isNew && !items.length && !newMenus.length) return;
    if(isNew && DONE.has(t.id) && !items.length) return;
    const same = DB.trainings.find(r => r.name === t.name) || (t.id === 'TR01' ? DB.trainings.find(r => /CONNEXTOR/i.test(r.nameEn || r.name)) : null);
    groups.push({ t, isNew, menus, items, newMenus, target: same ? same.id : '__new' });
  });
  return groups;
}

function render(){
  renderTopbar('home', render);
  PLAN = buildPlan();
  const total = PLAN.reduce((a,g) => a + g.items.length, 0);
  $('#app').innerHTML = `
  <header class="hero sm" style="background:linear-gradient(120deg,#0f766e,#7c3aed)"><div class="hero-inner"><div>
    <div class="chip" style="margin-bottom:10px"><span class="ms">settings_backup_restore</span>กู้คืนข้อมูล</div>
    <h1>กู้คืนงานที่บันทึกไว้ในโหมดตัวอย่าง</h1>
    <div style="opacity:.95">ดึงงานที่ค้างอยู่ในเบราว์เซอร์เครื่องนี้ ส่งเข้า Google Sheet</div></div></div></header>
  <div class="page" style="margin-top:-50px;position:relative">
    ${API.demo ? emptyBox('warning','หน้าเว็บยังไม่ได้ตั้งค่า API_URL จึงยังกู้คืนเข้า Sheet ไม่ได้') :
      !DEMO ? emptyBox('search_off','ไม่พบข้อมูลโหมดตัวอย่างในเบราว์เซอร์นี้<div style="font-size:13.5px;margin-top:6px">ให้เปิดหน้านี้จากเบราว์เซอร์และเครื่องเดียวกับที่ใช้บันทึกงานในช่วงที่ยังเป็นโหมดตัวอย่าง</div>') :
      !DB.admin ? emptyBox('lock','กรุณาเข้าสู่ระบบผู้ดูแลก่อน', '<button class="btn btn-primary" onclick="openLogin()"><span class="ms">login</span>เข้าสู่ระบบ</button>') :
      !PLAN.length ? emptyBox('task_alt','ไม่มีงานค้างให้กู้คืน งานในเบราว์เซอร์นี้เป็นข้อมูลตัวอย่างเดิม หรือกู้คืนไปแล้ว', clearBtn()) : `
    <div class="card" style="margin-bottom:16px"><div class="chart-title"><span class="ms" style="color:#0f766e">info</span>พบงานที่บันทึกในโหมดตัวอย่าง ${total} รายการ</div>
      <p class="chart-sub" style="margin:0">เลือกรายการที่ต้องการ และเลือกการอบรมปลายทาง ระบบจะเพิ่มเป็นรายการใหม่ ไม่เขียนทับข้อมูลเดิมใน Sheet
      ถ้าเมนูชื่อเดียวกันไม่มีในการอบรมปลายทาง ระบบจะสร้างเมนูให้ รูปและไฟล์ที่แนบในโหมดตัวอย่างจะอัปโหลดเข้า Google Drive ให้</p></div>
    ${PLAN.map((g, gi) => groupHtml(g, gi)).join('')}
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px">
      ${clearBtn()}
      <button class="btn btn-primary" onclick="runRestore()"><span class="ms">cloud_upload</span>กู้คืนรายการที่เลือกเข้า Google Sheet</button></div>
    <div class="card" id="log" style="margin-top:16px;display:none"></div>`}
  </div>`;
  bindTips();
}
function clearBtn(){ return DEMO ? `<button class="btn btn-light" onclick="clearDemo()"><span class="ms">delete_sweep</span>ล้างข้อมูลโหมดตัวอย่างในเบราว์เซอร์นี้</button>` : ''; }

function groupHtml(g, gi){
  const opts = DB.trainings.map(r => `<option value="${esc(r.id)}" ${g.target===r.id?'selected':''}>${esc(r.name)}</option>`).join('');
  const menuName = id => (g.menus.find(m => m.id === id) || {}).name || 'ไม่ระบุเมนู';
  return `<div class="card" style="margin-bottom:16px">
    <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
      <span class="ico" style="width:42px;height:42px;border-radius:13px;display:grid;place-items:center;color:#fff;background:${grad(g.t.color)}"><span class="ms">${esc(g.t.icon||'school')}</span></span>
      <div style="flex:1;min-width:220px"><div style="font-weight:600">${esc(g.t.name)}</div>
        <div style="font-size:13px;color:var(--muted)">${g.isNew ? 'การอบรมที่ท่านสร้างในโหมดตัวอย่าง' : 'การอบรมในข้อมูลตัวอย่าง'}</div></div>
      <label style="font-size:13.5px">ส่งเข้า <select class="sel" data-g="${gi}" style="max-width:420px">
        <option value="__new" ${g.target==='__new'?'selected':''}>สร้างการอบรมใหม่ชื่อนี้</option>${opts}</select></label>
    </div>
    ${g.items.length ? g.items.map((it, ii) => { const r = it.rec, atts = parseAtt(r.attachments);
      const preview = String(r.detail || r.body || r.note || '').replace(/\s+/g,' ').slice(0, 160);
      return `<label class="task ${it.kind==='Tasks' ? (STATUS_CLASS[r.status]||'todo') : 'todo'}" style="box-shadow:none;background:#faf9ff;cursor:pointer">
        <input type="checkbox" data-i="${gi}:${ii}" checked style="width:20px;height:20px;margin-top:4px">
        <div style="flex:1;min-width:0"><div class="t-title" style="text-decoration:none;color:var(--ink)">${esc(r.title)}</div>
          ${preview ? `<div class="t-detail">${esc(preview)}${preview.length >= 160 ? '...' : ''}</div>` : ''}
          <div class="t-meta"><span class="pill ${it.kind==='Tasks'?'done':'todo'}">${it.kind==='Tasks'?'งาน':'เนื้อหา'}</span>
            <span class="pill" style="background:#f4f2fe;color:#4c4577">${esc(menuName(r.menuId))}</span>
            ${it.kind==='Tasks' ? `<span class="pill due">${esc(r.status||'ยังไม่เริ่ม')}</span>` : ''}
            ${atts.length ? `<span class="pill" style="background:#f0fdf4;color:#15803d">แนบ ${atts.length} ไฟล์</span>` : ''}
            ${r.evidenceUrl || r.url ? `<span class="pill link">มีลิงก์</span>` : ''}
            ${SEED_IDS.has(r.id) ? `<span class="pill late" data-tip="รายการนี้มาจากข้อมูลตัวอย่าง และท่านแก้ไขในโหมดตัวอย่าง">แก้ไขจากข้อมูลตัวอย่าง</span>` : ''}</div></div></label>`; }).join('')
      : `<p class="chart-sub">ไม่มีงานหรือเนื้อหาที่บันทึกเพิ่ม จะสร้างเฉพาะการอบรมและเมนู</p>`}
  </div>`;
}

function dataUrlParts(u){ const m = String(u).match(/^data:([^;]+);base64,(.*)$/); return m ? {mimeType:m[1], data:m[2]} : null; }
function log(msg, err){ const el = $('#log'); el.style.display = ''; el.insertAdjacentHTML('beforeend', `<div style="font-size:14px;color:${err?'#b91c1c':'#1f1b3a'}"><span class="ms" style="font-size:17px;vertical-align:-3px;color:${err?'#dc2626':'#16a34a'}">${err?'error':'check'}</span> ${esc(msg)}</div>`); }
function markDone(id){ DONE.add(id); try { localStorage.setItem(DONE_KEY, JSON.stringify([...DONE])); } catch(e){} }

async function ensureMenu(targetId, dm, menuMap){
  if(menuMap[dm.id]) return menuMap[dm.id];
  const exist = DB.menus.find(m => m.trainingId === targetId && m.name === dm.name);
  if(exist) return (menuMap[dm.id] = exist.id);
  DB = await API.call('save', {sheet:'Menus', record:{trainingId:targetId, name:dm.name, icon:dm.icon, color:dm.color, description:dm.description||'', active:true}});
  const made = DB.menus.filter(m => m.trainingId === targetId && m.name === dm.name).pop();
  log(`สร้างเมนู ${dm.name}`);
  markDone(dm.id);
  return (menuMap[dm.id] = made.id);
}
async function fixAttachments(list, targetId){
  const out = [];
  for(const a of parseAtt(list)){
    const p = dataUrlParts(a.url);
    if(!p){ out.push(a); continue; }
    const r = await API.call('upload', {file:{name:a.name || 'file', mimeType:p.mimeType, data:p.data, trainingId:targetId}});
    out.push({id:r.id, name:r.name || a.name, url:r.url, mimeType:r.mimeType || p.mimeType, size:a.size || ''});
  }
  return out;
}

async function runRestore(){
  document.querySelectorAll('[data-g]').forEach(s => PLAN[+s.dataset.g].target = s.value);
  const picked = new Set([...document.querySelectorAll('[data-i]:checked')].map(c => c.dataset.i));
  if(!picked.size && !PLAN.some(g => g.isNew && g.target === '__new')) return toast('ยังไม่ได้เลือกรายการ', true);
  $('#log').innerHTML = '<div class="chart-title"><span class="ms" style="color:#0f766e">sync</span>ผลการกู้คืน</div>';
  loading(true);
  let ok = 0, fail = 0;
  try {
    for(const [gi, g] of PLAN.entries()){
      const chosen = g.items.filter((_, ii) => picked.has(`${gi}:${ii}`));
      if(!chosen.length && !(g.isNew && g.target === '__new')) continue;
      let targetId = g.target;
      const menuMap = {};
      if(targetId === '__new'){
        const rec = Object.assign({}, g.t); ['id','createdAt','updatedAt','order'].forEach(k => delete rec[k]); rec.published = false;
        const r = await API.call('createTraining', {record:rec, template:false}); DB = r.all; targetId = r.id;
        log(`สร้างการอบรม ${g.t.name} (ฉบับร่าง)`); markDone(g.t.id);
        if(g.isNew) for(const m of g.menus) await ensureMenu(targetId, m, menuMap);
      }
      for(const it of chosen){
        const r = it.rec;
        try {
          const dm = g.menus.find(m => m.id === r.menuId) || {id:'_none', name:'งานที่กู้คืน', icon:'restore', color:'slate'};
          const menuId = await ensureMenu(targetId, dm, menuMap);
          const rec = Object.assign({}, r, {trainingId:targetId, menuId, attachments: await fixAttachments(r.attachments, targetId)});
          ['id','createdAt','updatedAt','order'].forEach(k => delete rec[k]);
          DB = await API.call('save', {sheet:it.kind, record:rec});
          markDone(r.id); ok++; log(`${it.kind==='Tasks'?'งาน':'เนื้อหา'}: ${r.title}`);
        } catch(e){ fail++; log(`${r.title}: ${e.message}`, true); if(e.auth) throw e; }
      }
    }
    log(`เสร็จสิ้น กู้คืนสำเร็จ ${ok} รายการ${fail ? ` ไม่สำเร็จ ${fail} รายการ` : ''}`, fail > 0);
    toast(`กู้คืนสำเร็จ ${ok} รายการ`, fail > 0);
    if(!fail) party();
    $('#log').insertAdjacentHTML('beforeend', `<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-primary" href="index.html"><span class="ms">home</span>ไปดูที่หน้าหลัก</a>${clearBtn()}</div>`);
  } catch(e){ toast(e.message, true); log(e.message, true); if(e.auth) openLogin(); }
  finally { loading(false); }
}

function clearDemo(){
  openModal(head('delete_sweep','ล้างข้อมูลโหมดตัวอย่าง','#dc2626') + `<div class="modal-b">ข้อมูลโหมดตัวอย่างในเบราว์เซอร์นี้จะถูกลบถาวร ข้อมูลใน Google Sheet ไม่ได้รับผลกระทบ
    ควรกู้คืนงานที่ต้องการให้เสร็จก่อน</div><div class="modal-f"><button class="btn btn-light" onclick="closeModal()">ยกเลิก</button>
    <button class="btn btn-danger" onclick="localStorage.removeItem('${DEMO_KEY}');localStorage.removeItem('${DONE_KEY}');DEMO=null;closeModal();render();toast('ล้างข้อมูลแล้ว')"><span class="ms">delete</span>ล้างข้อมูล</button></div>`);
}
