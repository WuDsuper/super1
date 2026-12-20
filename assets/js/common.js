/* ===== ส่วนกลางที่ทุกหน้าใช้ร่วมกัน ===== */
const COLORS = {
  violet:['#8b5cf6','#ec4899'], blue:['#3b82f6','#06b6d4'], teal:['#14b8a6','#22c55e'],
  amber:['#f59e0b','#f97316'], pink:['#ec4899','#f43f5e'], green:['#22c55e','#84cc16'],
  orange:['#f97316','#facc15'], indigo:['#6366f1','#8b5cf6'], rose:['#f43f5e','#fb7185'],
  cyan:['#06b6d4','#3b82f6'], lime:['#84cc16','#14b8a6'], slate:['#475569','#7c3aed']
};
const ICONS = ['info','event_note','diversity_3','lightbulb','workspace_premium','rocket_launch','photo_library','folder_open','psychology',
  'school','menu_book','auto_stories','groups','handshake','emoji_objects','insights','analytics','bar_chart','assignment','task_alt',
  'description','article','campaign','co_present','record_voice_over','video_library','image','link','map','flag','star','favorite',
  'eco','public','hub','account_tree','extension','science','calculate','palette','checklist','edit_note','military_tech','verified',
  'travel_explore','home_work','location_on','forum','volunteer_activism','trending_up','smart_toy','computer','language','sports_score'];
const TYPES = {
  text:{label:'ข้อความ',icon:'notes',bg:'#ede9fe',fg:'#6d28d9'},
  timeline:{label:'กำหนดการ',icon:'schedule',bg:'#dbeafe',fg:'#1d4ed8'},
  image:{label:'รูปภาพ',icon:'image',bg:'#ffedd5',fg:'#c2410c'},
  video:{label:'วิดีโอ',icon:'smart_display',bg:'#fee2e2',fg:'#b91c1c'},
  file:{label:'ไฟล์เอกสาร',icon:'description',bg:'#dcfce7',fg:'#15803d'},
  link:{label:'ลิงก์',icon:'link',bg:'#fce7f3',fg:'#be185d'}
};
const STATUS_CLASS = {'ยังไม่เริ่ม':'todo','กำลังดำเนินการ':'doing','เสร็จแล้ว':'done'};
const CATEGORIES = ['อบรมเชิงปฏิบัติการ','อบรมออนไลน์','ประชุมสัมมนา','ศึกษาดูงาน','ประชุมวิชาการ','วิทยากร','อื่น ๆ'];
const LEVELS = ['สพฐ.','กระทรวงศึกษาธิการ','จังหวัด','เขตพื้นที่','หน่วยงานภายนอก','นานาชาติ'];

let DB = null;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const grad = c => { const g = COLORS[c] || COLORS.violet; return `linear-gradient(135deg,${g[0]},${g[1]})`; };
const col1 = c => (COLORS[c] || COLORS.violet)[0];
const isTrue = v => v === true || String(v).toUpperCase() === 'TRUE';
const TH_M = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const TH_MF = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
function pDate(s){ if(!s) return null; const d = new Date(String(s).slice(0,10)+'T00:00:00'); return isNaN(d) ? null : d; }
function thDate(s, full){ const d = pDate(s); if(!d) return s || ''; return `${d.getDate()} ${(full?TH_MF:TH_M)[d.getMonth()]} ${d.getFullYear()+543}`; }
function thRange(a, b){
  const x = pDate(a), y = pDate(b); if(!x) return '';
  if(!y || +x === +y) return thDate(a, true);
  if(x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()) return `${x.getDate()} - ${y.getDate()} ${TH_MF[x.getMonth()]} ${x.getFullYear()+543}`;
  return `${thDate(a, true)} - ${thDate(b, true)}`;
}
function dateText(t){ return t.dateText || thRange(t.dateStart, t.dateEnd); }
function beYear(s){ const d = pDate(s); return d ? d.getFullYear() + 543 : ''; }
function fiscalYear(s){ const d = pDate(s); if(!d) return ''; return d.getFullYear() + 543 + (d.getMonth() >= 9 ? 1 : 0); }
function today(){ const d = new Date(); d.setHours(0,0,0,0); return d; }
function driveId(url){ if(!url) return ''; const m = String(url).match(/\/d\/([a-zA-Z0-9_-]{20,})/) || String(url).match(/[?&]id=([a-zA-Z0-9_-]{20,})/); return m ? m[1] : ''; }
function imgSrc(url, w){ const id = driveId(url); return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w${w||1200}` : url; }
function embedSrc(url){
  if(!url) return '';
  const yt = String(url).match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/);
  if(yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const id = driveId(url);
  if(id && /drive\.google\.com/.test(url)) return `https://drive.google.com/file/d/${id}/preview`;
  if(/docs\.google\.com\/(document|presentation|spreadsheets)/.test(url)) return url.replace(/\/(edit|view)[^/]*$/,'/preview');
  return url;
}
function linkify(t){ return esc(t).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener" style="color:#7c3aed">$1</a>'); }
function parseAtt(v){ if(Array.isArray(v)) return v; if(!v) return []; try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch(e){ return []; } }
function isImg(a){ return /^image\//.test(a.mimeType||'') || /\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/i.test(a.name||a.url||'') || /^data:image\//.test(a.url||''); }
function attSrc(a, w){ if(a.id) return `https://drive.google.com/thumbnail?id=${a.id}&sz=w${w||600}`; const id = driveId(a.url); return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w${w||600}` : a.url; }
function fileIcon(a){ const m = (a.mimeType||'') + ' ' + (a.name||'');
  if(/pdf/i.test(m)) return ['picture_as_pdf','#dc2626']; if(/word|document|\.docx?/i.test(m)) return ['description','#2563eb'];
  if(/sheet|excel|\.xlsx?|csv/i.test(m)) return ['table_chart','#16a34a']; if(/presentation|powerpoint|\.pptx?/i.test(m)) return ['slideshow','#ea580c'];
  if(/video/i.test(m)) return ['movie','#9333ea']; if(/audio/i.test(m)) return ['music_note','#db2777']; return ['attach_file','#6b6790']; }
function initialOf(name){ return (name||'ผ').replace(/^(นาย|นางสาว|นาง|ดร\.)/,'').trim().charAt(0); }

/* ===== ข้อมูล ===== */
const D = {
  training: id => DB.trainings.find(t => String(t.id) === String(id)),
  menus: tid => DB.menus.filter(m => String(m.trainingId) === String(tid)),
  menu: id => DB.menus.find(m => String(m.id) === String(id)),
  contents: (tid, mid) => DB.contents.filter(c => String(c.trainingId) === String(tid) && (!mid || String(c.menuId) === String(mid))),
  tasks: (tid, mid) => DB.tasks.filter(t => String(t.trainingId) === String(tid) && (!mid || String(t.menuId) === String(mid))),
  pct(list){ if(!list.length) return 0; return Math.round(list.filter(t => t.status === 'เสร็จแล้ว').length / list.length * 100); },
  hasEvidence: t => !!(t.evidenceUrl || parseAtt(t.attachments).length)
};
async function loadAll(){
  DB = await API.call('getAll');
  if(API.token && !DB.admin) API.setToken('');
  return DB;
}

/* ===== UI พื้นฐาน ===== */
function ensureShell(){
  if($('#modalBg')) return;
  document.body.insertAdjacentHTML('beforeend', `
    <div class="modal-bg" id="modalBg"><div class="modal" id="modal"></div></div>
    <div class="toast" id="toast"></div>
    <div class="loader" id="loader"><div class="spin"></div></div>
    <div class="tip" id="tip"></div>
    <input type="file" id="hiddenFile" style="display:none" multiple>`);
  $('#modalBg').addEventListener('click', e => { if(e.target.id === 'modalBg') closeModal(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') closeModal(); });
  if(API.demo) document.body.insertAdjacentHTML('afterbegin', `<div class="demo-bar">โหมดตัวอย่าง ยังไม่ได้ตั้งค่า API_URL ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น (รหัสผู้ดูแลตัวอย่าง 1234)</div>`);
}
function toast(msg, err){ const t = $('#toast'); t.className = 'toast show' + (err ? ' err' : ''); t.innerHTML = `<span class="ms">${err?'error':'check_circle'}</span>${esc(msg)}`; clearTimeout(t._h); t._h = setTimeout(() => t.className = 'toast' + (err?' err':''), 3000); }
function loading(on){ $('#loader').classList.toggle('show', !!on); }
function openModal(html, lg){ const m = $('#modal'); m.className = 'modal' + (lg ? ' lg' : ''); m.innerHTML = html; $('#modalBg').classList.add('show'); setTimeout(() => { const i = m.querySelector('input.inp:not([type=checkbox]),textarea.inp'); if(i) i.focus(); }, 80); }
function closeModal(){ const b = $('#modalBg'); if(b) b.classList.remove('show'); }
function head(icon, title, color){ return `<div class="modal-h"><span class="ms" style="color:${color||'#7c3aed'}">${icon}</span><h3>${esc(title)}</h3><button class="icon-btn" onclick="closeModal()"><span class="ms">close</span></button></div>`; }
function fld(label, input, hint){ return `<div class="field"><label>${label}</label>${input}${hint?`<div class="hint">${hint}</div>`:''}</div>`; }
function emptyBox(icon, txt, btn){ return `<div class="card empty"><span class="ms">${icon}</span><div style="margin:6px 0 12px">${txt}</div>${btn||''}</div>`; }
function party(){ if(window.confetti) confetti({particleCount:120, spread:75, origin:{y:.7}, colors:['#7c3aed','#ec4899','#f59e0b','#22c55e','#06b6d4']}); }
function bindTips(root){
  const tip = $('#tip');
  (root || document).querySelectorAll('[data-tip]').forEach(el => {
    el.addEventListener('mousemove', e => { tip.textContent = el.dataset.tip; tip.style.opacity = 1; tip.style.left = (e.clientX + 12) + 'px'; tip.style.top = (e.clientY - 34) + 'px'; });
    el.addEventListener('mouseleave', () => tip.style.opacity = 0);
  });
}

/* ===== แถบเมนูด้านบน ===== */
function renderTopbar(active, onAuth){
  const s = (DB && DB.settings) || {};
  const el = $('#topbar'); if(!el) return;
  el.innerHTML = `<div class="topbar-in">
    <a class="brand" href="index.html"><span class="logo"><span class="ms">auto_stories</span></span><span>${esc(s.appTitle || APP_CONFIG.APP_NAME)}</span></a>
    <nav class="topnav">
      <a href="index.html" class="${active==='home'?'on':''}"><span class="ms">home</span>หน้าหลัก</a>
      <a href="dashboard.html" class="${active==='dash'?'on':''}"><span class="ms">monitoring</span>แดชบอร์ดผู้บริหาร</a>
      <a href="public.html" class="${active==='public'?'on':''}"><span class="ms">public</span>หน้าเผยแพร่</a>
      ${DB && DB.admin
        ? `<button onclick="doLogout()"><span class="ms">logout</span>ออกจากระบบ</button>`
        : `<button onclick="openLogin()"><span class="ms">lock</span>เข้าสู่ระบบ</button>`}
    </nav></div>`;
  window._onAuth = onAuth;
}
function openLogin(){
  openModal(head('lock','เข้าสู่ระบบผู้ดูแล') + `<div class="modal-b">
    ${fld('รหัสผ่านผู้ดูแล', `<input class="inp" type="password" id="pw" onkeydown="if(event.key==='Enter')doLogin()">`, 'เข้าสู่ระบบแล้วจึงเพิ่ม แก้ไข และเห็นการอบรมที่ยังไม่เผยแพร่ได้')}
  </div><div class="modal-f"><button class="btn btn-light" onclick="closeModal()">ยกเลิก</button><button class="btn btn-primary" onclick="doLogin()"><span class="ms">login</span>เข้าสู่ระบบ</button></div>`);
}
async function doLogin(){
  loading(true);
  try { const r = await API.call('login', {password: $('#pw').value}); API.setToken(r.token); await loadAll(); closeModal(); toast('เข้าสู่ระบบแล้ว'); window._onAuth && window._onAuth(); }
  catch(e){ toast(e.message, true); } finally { loading(false); }
}
async function doLogout(){
  try { await API.call('logout'); } catch(e){}
  API.setToken(''); loading(true);
  try { await loadAll(); } finally { loading(false); }
  toast('ออกจากระบบแล้ว'); window._onAuth && window._onAuth();
}

/* ===== ไฟล์แนบ ===== */
let ATT_BANK = {};
function attGallery(list, key, compact){
  if(!list.length) return '';
  ATT_BANK[key] = list;
  const imgs = list.map((a,i) => ({a,i})).filter(x => isImg(x.a)), files = list.map((a,i) => ({a,i})).filter(x => !isImg(x.a));
  const max = compact ? 4 : 8, shown = imgs.slice(0, max);
  return `${shown.length ? `<div class="att-gal ${compact?'sm':''}">${shown.map((x,k) => `<button class="att-img" onclick="openLightbox('${key}',${x.i})" title="${esc(x.a.name||'')}">
      <img src="${esc(attSrc(x.a))}" loading="lazy" alt="${esc(x.a.name||'')}" onerror="this.style.opacity=.2">
      ${k===shown.length-1 && imgs.length>max ? `<span class="att-more">+${imgs.length-max}</span>` : ''}</button>`).join('')}</div>` : ''}
    ${files.length ? `<div class="att-files">${files.map(x => { const [ic,co] = fileIcon(x.a); return `<button class="att-file" onclick="openLightbox('${key}',${x.i})"><span class="ms" style="font-size:18px;color:${co}">${ic}</span><span class="nm">${esc(x.a.name||'ไฟล์แนบ')}</span></button>`; }).join('')}</div>` : ''}`;
}
let LB = {key:'', i:0};
function openLightbox(key, i){ LB = {key, i}; drawLightbox(); }
function drawLightbox(){
  const list = ATT_BANK[LB.key] || [], a = list[LB.i]; if(!a) return;
  const [ic,co] = fileIcon(a), n = list.length;
  const view = isImg(a) ? `<img src="${esc(attSrc(a,1600))}" alt="">` : `<iframe src="${esc(a.id ? 'https://drive.google.com/file/d/'+a.id+'/preview' : embedSrc(a.url))}" allowfullscreen></iframe>`;
  const nav = n > 1 ? `<button class="lb-nav l" onclick="LB.i=(LB.i-1+${n})%${n};drawLightbox()"><span class="ms">chevron_left</span></button>
    <button class="lb-nav r" onclick="LB.i=(LB.i+1)%${n};drawLightbox()"><span class="ms">chevron_right</span></button>` : '';
  openModal(head(isImg(a)?'image':ic, a.name||'ไฟล์แนบ', isImg(a)?'#c2410c':co) + `<div class="modal-b">
    <div class="lb-wrap">${view}${nav}</div>
    <div class="lb-cap"><span style="color:var(--muted);font-size:13px">ไฟล์ที่ ${LB.i+1} จาก ${n}</span>
      <a class="btn btn-primary btn-sm" style="text-decoration:none" href="${esc(a.url)}" target="_blank" rel="noopener"><span class="ms">open_in_new</span>เปิดไฟล์ต้นฉบับ</a></div></div>`, true);
}
document.addEventListener('keydown', e => {
  const n = (ATT_BANK[LB.key] || []).length; if(!document.querySelector('.modal-bg.show .lb-wrap') || n < 2) return;
  if(e.key === 'ArrowRight'){ LB.i = (LB.i+1) % n; drawLightbox(); } if(e.key === 'ArrowLeft'){ LB.i = (LB.i-1+n) % n; drawLightbox(); }
});
function pickFiles(accept, single){
  return new Promise(res => { const f = $('#hiddenFile'); f.value = ''; f.accept = accept || ''; f.multiple = !single; f.onchange = () => res(Array.from(f.files || [])); f.click(); });
}
function readB64(file){ return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(file); }); }
async function uploadMany(files, trainingId){
  const out = [];
  files = (files || []).filter(f => { if(f.size > 25*1024*1024){ toast(`${f.name} ใหญ่เกิน 25 MB ให้อัปโหลดเข้า Drive แล้วใส่เป็นลิงก์`, true); return false; } return true; });
  if(!files.length) return out;
  loading(true);
  try {
    for(const f of files){
      const b = await readB64(f);
      const r = await API.call('upload', {file:{name:f.name, mimeType:f.type || 'application/octet-stream', data:b, trainingId:trainingId || ''}});
      out.push({id:r.id || '', name:r.name || f.name, url:r.url, mimeType:r.mimeType || f.type, size:f.size});
    }
    toast(`อัปโหลดแล้ว ${out.length} ไฟล์`);
  } catch(e){ toast(e.message || 'อัปโหลดไม่สำเร็จ', true); }
  finally { loading(false); }
  return out;
}

/* ===== ลิงก์หน้าเผยแพร่และ QR ===== */
function pageUrl(page, params){
  const base = ((DB && DB.settings && DB.settings.publicUrl) || location.href.replace(/[^/]*([?#].*)?$/, '')).replace(/[^/]*\.html$/, '');
  const b = base.endsWith('/') ? base : base + '/';
  const q = new URLSearchParams(params || {}).toString();
  return b + page + (q ? '?' + q : '');
}
function qrSrc(text, size){ return `https://api.qrserver.com/v1/create-qr-code/?size=${size||240}x${size||240}&margin=0&data=${encodeURIComponent(text)}`; }
