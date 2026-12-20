/* ===== ชั้นเชื่อมต่อ API (fetch ไป Apps Script) ===== */
const API = {
  get url(){ return ((window.APP_CONFIG || {}).API_URL || '').trim(); },
  get demo(){ return !this.url; },
  token: (() => { try { return localStorage.getItem('fp_token') || ''; } catch(e){ return ''; } })(),
  setToken(t){ this.token = t || ''; try { t ? localStorage.setItem('fp_token', t) : localStorage.removeItem('fp_token'); } catch(e){} },
  async call(action, payload){
    const body = Object.assign({ action, token: this.token }, payload || {});
    let res;
    if(this.demo){ await new Promise(r => setTimeout(r, 150)); res = Mock.handle(body); }
    else {
      let r;
      try { r = await fetch(this.url, { method:'POST', body: JSON.stringify(body) }); }
      catch(e){ throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบ API_URL และการเผยแพร่เว็บแอป'); }
      try { res = await r.json(); } catch(e){ throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง ตรวจสอบสิทธิ์การเข้าถึงเว็บแอปเป็น "ทุกคน"'); }
    }
    if(!res.ok){
      const msg = String(res.error || 'เกิดข้อผิดพลาด');
      if(/^AUTH/.test(msg)) this.setToken('');
      const err = new Error(msg.replace(/^AUTH:\s*/, '')); err.auth = /^AUTH/.test(msg); throw err;
    }
    return res.data;
  }
};

/* ===== Backend จำลองสำหรับโหมดตัวอย่าง (ทำงานเหมือน Apps Script) ===== */
const Mock = (() => {
  const KEY = 'fp_demo_v2', PW = '1234', TOKEN = 'demo-token';
  const ST = ['ยังไม่เริ่ม','กำลังดำเนินการ','เสร็จแล้ว'];
  const seed = () => ({
    settings:{ appTitle:'แฟ้มสะสมผลงานการพัฒนาตนเอง', ownerName:'นายสรวิศ จันพุ่ม', ownerPosition:'ศึกษานิเทศก์ชำนาญการ',
      ownerOrg:'สำนักงานเขตพื้นที่การศึกษาประถมศึกษานครศรีธรรมราช เขต 1', ownerPhoto:'',
      reportTo:'ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษาประถมศึกษานครศรีธรรมราช เขต 1', publicUrl:'' },
    trainings:[
      { id:'TR01', name:'การอบรมเชิงปฏิบัติการพัฒนาศักยภาพศึกษานิเทศก์ผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา', nameEn:'CONNEXTOR INNO WORKSHOP: FROM FUTURE LEADERS TO CHANGE MAKERS',
        category:'อบรมเชิงปฏิบัติการ', level:'สพฐ.', organizer:'สำนักพัฒนานวัตกรรมการจัดการศึกษา สพฐ. ร่วมกับมูลนิธิสานอนาคตการศึกษา (คอนเน็กซ์อีดี)',
        dateStart:'2026-12-20', dateEnd:'2026-12-22', dateText:'20 - 22 ธันวาคม 2569', venue:'โรงแรมเอวาน่า บางนา กรุงเทพมหานคร', hours:'',
        role:'ศึกษานิเทศก์ผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา (CONNEXTOR INNO)', orderRef:'คำสั่ง สพฐ. ที่ 3336/2569 แต่งตั้งศึกษานิเทศก์ผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา',
        summary:'พัฒนาศักยภาพศึกษานิเทศก์ในบทบาทผู้นำการขับเคลื่อนนวัตกรรมทางการศึกษา ภายใต้โครงการคอนเน็กซ์อีดี มุ่งขับเคลื่อน Child Centric Learning ผ่านศูนย์การเรียนรู้ (Learning Center)',
        color:'violet', icon:'rocket_launch', cover:'', published:true, order:1 },
      { id:'TR02', name:'ตัวอย่างการอบรม การใช้ AI สนับสนุนการนิเทศการศึกษา', nameEn:'', category:'อบรมออนไลน์', level:'เขตพื้นที่',
        organizer:'ข้อมูลตัวอย่างสำหรับทดลองระบบ', dateStart:'2026-08-14', dateEnd:'2026-08-15', dateText:'14 - 15 สิงหาคม 2569', venue:'ออนไลน์',
        hours:'12', role:'ผู้เข้ารับการอบรม', orderRef:'', summary:'ข้อมูลตัวอย่าง ลบได้เมื่อเริ่มใช้งานจริง', color:'teal', icon:'smart_toy', cover:'', published:true, order:2 },
      { id:'TR03', name:'ตัวอย่างการประชุม การพัฒนาระบบนิเทศภายในสถานศึกษา', nameEn:'', category:'ประชุมสัมมนา', level:'จังหวัด',
        organizer:'ข้อมูลตัวอย่างสำหรับทดลองระบบ', dateStart:'2025-11-03', dateEnd:'2025-11-03', dateText:'3 พฤศจิกายน 2568', venue:'นครศรีธรรมราช',
        hours:'6', role:'วิทยากร', orderRef:'', summary:'ข้อมูลตัวอย่าง', color:'amber', icon:'groups', cover:'', published:false, order:3 }
    ],
    menus:[
      { id:'M01', trainingId:'TR01', name:'ข้อมูลการอบรม', icon:'info', color:'violet', order:1, active:true, description:'รายละเอียดและที่มา' },
      { id:'M02', trainingId:'TR01', name:'กำหนดการอบรม', icon:'event_note', color:'blue', order:2, active:true, description:'กำหนดการ 3 วัน' },
      { id:'M04', trainingId:'TR01', name:'องค์ความรู้จากการอบรม', icon:'lightbulb', color:'amber', order:3, active:true, description:'สาระสำคัญจากการบรรยาย' },
      { id:'M06', trainingId:'TR01', name:'แผนขับเคลื่อน Child Centric', icon:'rocket_launch', color:'green', order:4, active:true, description:'แผนการขับเคลื่อนระดับเขต' },
      { id:'M08', trainingId:'TR01', name:'เอกสารหลักฐาน', icon:'folder_open', color:'indigo', order:5, active:true, description:'หนังสือราชการ เกียรติบัตร' },
      { id:'N01', trainingId:'TR02', name:'องค์ความรู้', icon:'lightbulb', color:'amber', order:1, active:true, description:'' },
      { id:'N02', trainingId:'TR02', name:'ชิ้นงาน', icon:'workspace_premium', color:'pink', order:2, active:true, description:'' },
      { id:'P01', trainingId:'TR03', name:'เอกสารหลักฐาน', icon:'folder_open', color:'indigo', order:1, active:true, description:'' }
    ],
    contents:[
      { id:'C01', trainingId:'TR01', menuId:'M01', title:'ภาพรวมการอบรม', type:'text', order:1, url:'', body:'สพฐ. ร่วมกับมูลนิธิสานอนาคตการศึกษา คอนเน็กซ์อีดี จัดการอบรมระหว่างวันที่ 20 - 22 ธันวาคม 2569 ณ โรงแรมเอวาน่า บางนา กรุงเทพมหานคร ผู้เข้าร่วมเป็นศึกษานิเทศก์ที่ได้รับแต่งตั้งเป็น CONNEXTOR INNO' },
      { id:'C05', trainingId:'TR01', menuId:'M02', title:'วันที่ 21 ธันวาคม 2569', type:'timeline', order:1, url:'', body:'ช่วงเช้า | Child Centric Learning ผ่าน Learning Center | คณะทำงานมูลนิธิ\nช่วงเช้า | Stakeholder Management และ Collaboration | PACRIM\nช่วงบ่าย | Design Thinking | NIA และคณะวิทยากร\n16.30 - 21.00 น. | ประชุมเชิงปฏิบัติการกลุ่ม | PACRIM / NIA' },
      { id:'C13', trainingId:'TR01', menuId:'M04', title:'Child Centric Learning ผ่านศูนย์การเรียนรู้', type:'text', order:1, url:'', body:'บันทึกสาระสำคัญ:\n\nสิ่งที่นำไปใช้ในเขตพื้นที่:' }
    ],
    tasks:[
      { id:'T01', trainingId:'TR01', menuId:'M04', title:'บันทึกสาระสำคัญการอบรมวันที่ 1', detail:'', dueDate:'2026-12-20', status:'เสร็จแล้ว', order:1 },
      { id:'T02', trainingId:'TR01', menuId:'M04', title:'บันทึกสาระสำคัญการอบรมวันที่ 2', detail:'', dueDate:'2026-12-21', status:'กำลังดำเนินการ', order:2 },
      { id:'T05', trainingId:'TR01', menuId:'M06', title:'วิเคราะห์และจัดกลุ่มสถานศึกษาจากระบบ SMS', detail:'กลุ่มสีเขียว สีเหลือง สีแดง', dueDate:'2026-12-21', status:'ยังไม่เริ่ม', order:3 },
      { id:'T06', trainingId:'TR01', menuId:'M06', title:'ออกแบบแผนการขับเคลื่อน Child Centric ของเขต', detail:'', dueDate:'2026-12-22', status:'ยังไม่เริ่ม', order:4 },
      { id:'T09', trainingId:'TR01', menuId:'M08', title:'เกียรติบัตรหรือวุฒิบัตรการอบรม', detail:'', dueDate:'', status:'ยังไม่เริ่ม', order:5 },
      { id:'U01', trainingId:'TR02', menuId:'N01', title:'บันทึกสาระสำคัญ', detail:'', dueDate:'2026-08-15', status:'เสร็จแล้ว', order:1, evidenceUrl:'https://drive.google.com' },
      { id:'U02', trainingId:'TR02', menuId:'N02', title:'แนบชิ้นงาน', detail:'', dueDate:'2026-08-20', status:'เสร็จแล้ว', order:2 },
      { id:'U03', trainingId:'TR02', menuId:'N02', title:'ถอดบทเรียน', detail:'', dueDate:'2026-08-25', status:'กำลังดำเนินการ', order:3 },
      { id:'V01', trainingId:'TR03', menuId:'P01', title:'เกียรติบัตรวิทยากร', detail:'', dueDate:'', status:'เสร็จแล้ว', order:1 }
    ]
  });
  const TPL = [['ข้อมูลการอบรม','info','violet'],['กำหนดการ','event_note','blue'],['องค์ความรู้จากการอบรม','lightbulb','amber',['บันทึกสาระสำคัญจากการอบรม']],
    ['ชิ้นงานและผลงาน','workspace_premium','pink',['แนบชิ้นงานจากการอบรม']],['ภาพกิจกรรม','photo_library','orange',['รวบรวมภาพกิจกรรม']],
    ['เอกสารหลักฐาน','folder_open','indigo',['หนังสือขออนุมัติไปราชการ','เกียรติบัตรหรือวุฒิบัตร','รายงานผลการไปราชการ']],['ถอดบทเรียนและการนำไปใช้','psychology','rose',['ถอดบทเรียนและแนวทางนำไปใช้ในงานนิเทศ']]];
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch(e){ db = seed(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch(e){ throw new Error('พื้นที่เก็บข้อมูลในเบราว์เซอร์เต็ม'); } };
  const T = n => ({Trainings:'trainings',Menus:'menus',Contents:'contents',Tasks:'tasks'})[n];
  const id = p => p + Date.now().toString(36) + Math.floor(Math.random()*1296).toString(36);
  const now = () => new Date().toISOString().slice(0,16).replace('T',' ');
  const isTrue = v => v === true || String(v).toUpperCase() === 'TRUE';
  const ord = (a,b) => (+a.order||0) - (+b.order||0);
  function all(admin){
    let tr = db.trainings.slice().sort((a,b) => String(b.dateStart||'').localeCompare(String(a.dateStart||'')));
    if(!admin) tr = tr.filter(t => isTrue(t.published));
    const ok = new Set(tr.map(t => t.id)), own = r => ok.has(r.trainingId);
    let menus = db.menus.filter(own).sort(ord); if(!admin) menus = menus.filter(m => String(m.active).toUpperCase() !== 'FALSE');
    return JSON.parse(JSON.stringify({ admin, version:'2.0.0-demo', settings:db.settings, trainings:tr, menus,
      contents:db.contents.filter(own).sort(ord), tasks:db.tasks.filter(own).sort(ord), statuses:ST, folderUrl:'' }));
  }
  function upsert(sheet, rec){
    const L = db[T(sheet)]; if(!L) throw new Error('ไม่พบตารางข้อมูล');
    if(sheet !== 'Trainings' && !rec.trainingId && rec.menuId){ const m = db.menus.find(x => x.id === rec.menuId); if(m) rec.trainingId = m.trainingId; }
    const i = rec.id ? L.findIndex(x => x.id === rec.id) : -1;
    rec.updatedAt = now();
    if(i > -1){ L[i] = Object.assign({}, L[i], rec); return L[i]; }
    rec.id = rec.id || id(sheet[0]); rec.createdAt = now();
    if(rec.order === undefined || rec.order === '') rec.order = L.filter(x => sheet === 'Trainings' || x.trainingId === rec.trainingId).length + 1;
    L.push(rec); return rec;
  }
  function remove(sheet, rid){
    db[T(sheet)] = db[T(sheet)].filter(x => x.id !== rid);
    if(sheet === 'Trainings') ['menus','contents','tasks'].forEach(k => db[k] = db[k].filter(x => x.trainingId !== rid));
    if(sheet === 'Menus') ['contents','tasks'].forEach(k => db[k] = db[k].filter(x => x.menuId !== rid));
  }
  function handle(b){
    try {
      const authed = b.token === TOKEN;
      switch(b.action){
        case 'ping': return {ok:true, data:{app:'demo'}};
        case 'getAll': return {ok:true, data:all(authed)};
        case 'verify': return {ok:true, data:{valid:authed}};
        case 'login': if(String(b.password) !== PW) throw new Error('รหัสผ่านไม่ถูกต้อง'); return {ok:true, data:{token:TOKEN}};
        case 'logout': return {ok:true, data:true};
      }
      if(!authed) throw new Error('AUTH: กรุณาเข้าสู่ระบบใหม่');
      let out;
      switch(b.action){
        case 'save': upsert(b.sheet, b.record || {}); out = all(true); break;
        case 'remove': remove(b.sheet, b.id); out = all(true); break;
        case 'reorder': (b.ids||[]).forEach((x,i) => { const r = db[T(b.sheet)].find(y => y.id === x); if(r) r.order = i+1; }); out = all(true); break;
        case 'setStatus': upsert('Tasks', {id:b.id, status:b.status}); out = all(true); break;
        case 'saveSettings': { const s = Object.assign({}, b.settings); delete s.adminPassword; Object.assign(db.settings, s); out = all(true); break; }
        case 'createTraining': {
          const r = Object.assign({}, b.record); delete r.id; if(r.published === undefined) r.published = false;
          const t = upsert('Trainings', r);
          if(b.template !== false) TPL.forEach((m,i) => { const mm = upsert('Menus', {trainingId:t.id, name:m[0], icon:m[1], color:m[2], active:true, order:i+1, description:''});
            (m[3]||[]).forEach((x,k) => upsert('Tasks', {trainingId:t.id, menuId:mm.id, title:x, status:ST[0], order:i*10+k+1})); });
          out = {id:t.id, all:all(true)}; break; }
        case 'duplicateTraining': {
          const src = db.trainings.find(x => x.id === b.id); if(!src) throw new Error('ไม่พบการอบรม');
          const c = Object.assign({}, src, {name:src.name+' (สำเนา)', published:false}); delete c.id; const t = upsert('Trainings', c); const map = {};
          db.menus.filter(m => m.trainingId === src.id).forEach(m => { const n = Object.assign({}, m, {trainingId:t.id}); delete n.id; map[m.id] = upsert('Menus', n).id; });
          ['Contents','Tasks'].forEach(s => db[T(s)].filter(r => r.trainingId === src.id).forEach(r => { const n = Object.assign({}, r, {trainingId:t.id, menuId:map[r.menuId]||''}); delete n.id;
            if(s === 'Tasks'){ n.status = ST[0]; n.attachments = ''; n.evidenceUrl = ''; } upsert(s, n); }));
          out = {id:t.id, all:all(true)}; break; }
        case 'upload': { const f = b.file || {}; if((f.data||'').length > 2800000) throw new Error('โหมดตัวอย่างรับไฟล์ไม่เกิน 2 MB');
          return {ok:true, data:{id:'', name:f.name, mimeType:f.mimeType, url:`data:${f.mimeType};base64,${f.data}`}}; }
        default: throw new Error('ไม่รู้จักคำสั่ง ' + b.action);
      }
      save(); return {ok:true, data:out};
    } catch(e){ return {ok:false, error:e.message}; }
  }
  return { handle, reset(){ localStorage.removeItem(KEY); db = seed(); } };
})();
