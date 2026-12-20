/* ===== หน้าหลัก: รายการการอบรม และพื้นที่ทำงานของแต่ละการอบรม ===== */
const S = { route:{page:'home'}, tab:'content', q:'', taskFilter:'all', homeQ:'', year:'', cat:'' };

(async function init(){
  ensureShell();
  renderTopbar('home', render);
  try { await loadAll(); }
  catch(e){ $('#app').innerHTML = `<div class="page">${emptyBox('cloud_off', 'โหลดข้อมูลไม่สำเร็จ: ' + esc(e.message))}</div>`; return; }
  window.addEventListener('hashchange', route);
  route();
})();

function parseHash(){
  const h = location.hash.replace(/^#\/?/, '').split('/');
  if(h[0] === 't' && h[1]) return {page:'training', tid:decodeURIComponent(h[1]), mid: h[2] === 'm' ? decodeURIComponent(h[3]||'') : ''};
  return {page:'home'};
}
function route(){ S.route = parseHash(); S.q = ''; S.tab = 'content'; S.taskFilter = 'all'; render(); window.scrollTo({top:0}); }
function goT(tid, mid){ location.hash = `#/t/${encodeURIComponent(tid)}` + (mid ? `/m/${encodeURIComponent(mid)}` : ''); }

function render(){
  if(!DB) return;
  renderTopbar('home', render);
  document.title = DB.settings.appTitle || APP_CONFIG.APP_NAME;
  if(S.route.page === 'training'){
    const t = D.training(S.route.tid);
    if(!t){ $('#app').innerHTML = `<div class="page">${emptyBox('lock', 'ไม่พบการอบรมนี้ หรือยังไม่เผยแพร่ กรุณาเข้าสู่ระบบ', '<a class="btn btn-primary" href="#/">กลับหน้าหลัก</a>')}</div>`; return; }
    renderTraining(t);
  } else renderHome();
  $('#fab').classList.toggle('show', !!DB.admin);
  if(!DB.admin) $('#fabMenu').classList.remove('show');
  bindTips();
}

async function write(action, payload){
  loading(true);
  try {
    const r = await API.call(action, payload);
    if(r && r.trainings) DB = r; else if(r && r.all) DB = r.all;
    render(); return r;
  } catch(e){
    toast(e.message || 'เกิดข้อผิดพลาด', true);
    if(e.auth){ await loadAll(); render(); openLogin(); }
    throw e;
  } finally { loading(false); }
}
function hl(t){ const e = esc(t); if(!S.q) return e; const q = S.q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); return e.replace(new RegExp(`(${q})`,'gi'),'<span class="mark">$1</span>'); }
function stat(icon, num, lab, g){ return `<div class="stat" style="background:linear-gradient(135deg,${g[0]},${g[1]})"><span class="ms">${icon}</span><div class="num">${num}</div><div class="lab">${lab}</div></div>`; }
function ring(p, color){
  const r = 52, c = 2*Math.PI*r, off = c*(1-p/100);
  return `<div class="ring"><svg width="120" height="120"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color[0]}"/><stop offset="1" stop-color="${color[1]}"/></linearGradient></defs>
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="#f1effd" stroke-width="14"/>
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="url(#rg)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" style="transition:stroke-dashoffset .8s"/></svg>
    <div class="val"><div>${p}%<small>สำเร็จ</small></div></div></div>`;
}

/* ================= หน้ารายการการอบรม ================= */
function renderHome(){
  const s = DB.settings, all = DB.trainings;
  const hours = all.reduce((a,t) => a + (parseFloat(t.hours) || 0), 0);
  const tasks = DB.tasks, done = tasks.filter(t => t.status === 'เสร็จแล้ว').length, ev = tasks.filter(D.hasEvidence).length;
  const years = [...new Set(all.map(t => beYear(t.dateStart)).filter(Boolean))].sort((a,b) => b-a);
  const cats = [...new Set(all.map(t => t.category).filter(Boolean))];
  const q = S.homeQ.toLowerCase();
  const list = all.filter(t => (!S.year || String(beYear(t.dateStart)) === S.year) && (!S.cat || t.category === S.cat)
    && (!q || [t.name, t.nameEn, t.organizer, t.venue, t.category].join(' ').toLowerCase().includes(q)));
  $('#app').innerHTML = `
  <header class="hero sm"><div class="hero-inner">
    <div class="profile">
      <div class="avatar">${s.ownerPhoto ? `<img src="${esc(imgSrc(s.ownerPhoto, 300))}" alt="">` : esc(initialOf(s.ownerName))}</div>
      <div><h1>${esc(s.ownerName || '')}</h1>
        <div style="opacity:.95">${esc(s.ownerPosition || '')} ${esc(s.ownerOrg || '')}</div>
        <div class="meta"><span class="chip"><span class="ms">auto_stories</span>${esc(s.appTitle || APP_CONFIG.APP_NAME)}</span>
          ${DB.admin ? `<span class="admin-badge"><span class="ms" style="font-size:16px">shield_person</span>โหมดผู้ดูแล</span>` : ''}</div></div>
    </div>
    ${DB.admin ? `<div class="hero-actions"><button class="btn btn-glass" onclick="openSettings()"><span class="ms">tune</span>ตั้งค่า</button>
      ${DB.folderUrl ? `<a class="btn btn-glass" style="text-decoration:none" target="_blank" href="${esc(DB.folderUrl)}"><span class="ms">add_to_drive</span>โฟลเดอร์ไฟล์</a>` : ''}</div>` : ''}
  </div></header>
  <div class="page" style="margin-top:-56px;position:relative">
    <div class="grid g4">
      ${stat('school', all.length, 'การอบรมและการพัฒนา', COLORS.violet)}
      ${stat('schedule', hours ? hours.toLocaleString('th-TH') : '0', 'ชั่วโมงการพัฒนารวม', COLORS.blue)}
      ${stat('task_alt', `${done}/${tasks.length}`, 'งานที่เสร็จแล้ว', COLORS.green)}
      ${stat('attach_file', ev, 'งานที่แนบหลักฐาน', COLORS.amber)}
    </div>
    <div class="section-title"><h2><span class="ms" style="color:#db2777">collections_bookmark</span>การอบรมทั้งหมด</h2></div>
    <div class="tool-row">
      <div class="search"><span class="ms" style="color:var(--muted)">search</span><input id="hq" placeholder="ค้นหาชื่อการอบรม หน่วยงาน สถานที่" value="${esc(S.homeQ)}"></div>
      <select class="sel" id="fy"><option value="">ทุกปี พ.ศ.</option>${years.map(y => `<option ${String(y)===S.year?'selected':''}>${y}</option>`).join('')}</select>
      <select class="sel" id="fc"><option value="">ทุกประเภท</option>${cats.map(c => `<option ${c===S.cat?'selected':''}>${esc(c)}</option>`).join('')}</select>
      ${DB.admin ? `<button class="btn btn-primary" onclick="openTrainingForm()"><span class="ms">add</span>เพิ่มการอบรม</button>` : ''}
    </div>
    <div class="grid g3">
      ${list.map(trainingCard).join('')}
      ${DB.admin ? `<button class="add-card" onclick="openTrainingForm()"><div><span class="ms">add_circle</span>เพิ่มการอบรมใหม่</div></button>` : ''}
    </div>
    ${!list.length && !DB.admin ? emptyBox('search_off', all.length ? 'ไม่พบการอบรมตามเงื่อนไข' : 'ยังไม่มีการอบรมที่เผยแพร่') : ''}
  </div>
  <div class="foot-credit">พัฒนาโดย ${esc(s.ownerName||'')} ${esc(s.ownerPosition||'')} ${esc(s.ownerOrg||'')}</div>`;
  let tm; $('#hq').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => { S.homeQ = e.target.value; renderHome(); const i = $('#hq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); });
  $('#fy').onchange = e => { S.year = e.target.value; renderHome(); };
  $('#fc').onchange = e => { S.cat = e.target.value; renderHome(); };
}

function trainingCard(t){
  const ts = D.tasks(t.id), p = D.pct(ts);
  const bg = t.cover ? `background-image:linear-gradient(135deg,${col1(t.color)}cc,#0000),url('${esc(imgSrc(t.cover, 800))}')` : `background:${grad(t.color)}`;
  return `<button class="tcard" onclick="goT('${esc(t.id)}')">
    <div class="cover" style="${bg}">
      <div style="display:flex;gap:6px;flex-wrap:wrap">${t.category ? `<span class="badge">${esc(t.category)}</span>` : ''}${t.level ? `<span class="badge">${esc(t.level)}</span>` : ''}</div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end"><span class="ms big">${esc(t.icon || 'school')}</span>
        ${DB.admin ? `<span class="badge ${isTrue(t.published)?'pub':'draft'}">${isTrue(t.published)?'เผยแพร่':'ฉบับร่าง'}</span>` : ''}</div>
    </div>
    <div class="tb">
      <h3>${esc(t.name)}</h3>
      ${t.nameEn ? `<div class="en">${esc(t.nameEn)}</div>` : ''}
      <div class="meta">
        <span><span class="ms">calendar_month</span>${esc(dateText(t))}</span>
        ${t.venue ? `<span><span class="ms">location_on</span>${esc(t.venue)}</span>` : ''}
        ${t.hours ? `<span><span class="ms">schedule</span>${esc(t.hours)} ชั่วโมง</span>` : ''}
      </div>
      <div class="prog"><div class="bar"><i style="width:${p}%;background:${grad(t.color)}"></i></div>
        <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--muted);margin-top:4px"><span>${D.contents(t.id).length} เนื้อหา · ${ts.length} งาน</span><span>${ts.length ? p+'%' : ''}</span></div></div>
    </div></button>`;
}

/* ================= หน้าการอบรม ================= */
function renderTraining(t){
  const menus = D.menus(t.id), mid = S.route.mid;
  $('#app').innerHTML = `
  <header class="hero sm" style="background:${grad(t.color)}${t.cover ? `;background-image:linear-gradient(120deg,${col1(t.color)}ee,${(COLORS[t.color]||COLORS.violet)[1]}aa),url('${esc(imgSrc(t.cover,1600))}');background-size:cover;background-position:center` : ''}">
    <div class="hero-inner"><div style="flex:1;min-width:260px">
      <div class="crumb"><a href="#/"><span class="ms" style="font-size:16px">home</span> หน้าหลัก</a><span class="ms" style="font-size:18px">chevron_right</span><span>${esc(t.category || 'การอบรม')}</span>
        ${DB.admin ? `<span class="badge ${isTrue(t.published)?'pub':'draft'}">${isTrue(t.published)?'เผยแพร่':'ฉบับร่าง'}</span>` : ''}</div>
      <h1>${esc(t.name)}</h1>
      ${t.nameEn ? `<div class="en">${esc(t.nameEn)}</div>` : ''}
      <div class="meta">
        <span class="chip"><span class="ms">calendar_month</span>${esc(dateText(t))}</span>
        ${t.venue ? `<span class="chip"><span class="ms">location_on</span>${esc(t.venue)}</span>` : ''}
        ${t.hours ? `<span class="chip"><span class="ms">schedule</span>${esc(t.hours)} ชั่วโมง</span>` : ''}
      </div></div>
      <div class="hero-actions" style="flex-wrap:wrap">
        <a class="btn btn-glass" style="text-decoration:none" href="public.html?t=${encodeURIComponent(t.id)}" target="_blank"><span class="ms">public</span>หน้าเผยแพร่</a>
        <a class="btn btn-glass" style="text-decoration:none" href="report.html?t=${encodeURIComponent(t.id)}" target="_blank"><span class="ms">picture_as_pdf</span>รายงาน PDF</a>
        ${DB.admin ? `<button class="btn btn-glass" onclick="openTrainingForm('${esc(t.id)}')"><span class="ms">edit</span>แก้ไข</button>
          <button class="btn btn-glass" onclick="trainingMore('${esc(t.id)}')"><span class="ms">more_horiz</span></button>` : ''}
      </div></div>
  </header>
  <div class="wrap">
    <aside class="side">
      <div class="search"><span class="ms" style="color:var(--muted)">search</span><input id="q" placeholder="ค้นหาในการอบรมนี้" autocomplete="off" value="${esc(S.q)}"></div>
      <div class="side-title">เมนูผลงาน</div>
      <nav class="nav">
        <button class="nav-item ${!mid && !S.q ? 'active' : ''}" onclick="goT('${esc(t.id)}')">
          <span class="ico" style="background:linear-gradient(135deg,#1f1b3a,#7c3aed)"><span class="ms">space_dashboard</span></span><span class="lbl">ภาพรวม</span></button>
        ${menus.map(m => { const n = D.contents(t.id, m.id).length + D.tasks(t.id, m.id).length, off = String(m.active).toUpperCase() === 'FALSE';
          return `<button class="nav-item ${mid===m.id && !S.q ? 'active' : ''}" style="${off?'opacity:.5':''}" onclick="goT('${esc(t.id)}','${esc(m.id)}')">
            <span class="ico" style="background:${grad(m.color)}"><span class="ms">${esc(m.icon||'folder')}</span></span><span class="lbl">${esc(m.name)}</span><span class="count">${n}</span></button>`; }).join('')}
      </nav>
      <div class="side-foot">${DB.admin ? `<button class="btn btn-light btn-sm" onclick="openMenuManager()"><span class="ms">reorder</span>จัดการเมนู</button>
        <button class="btn btn-light btn-sm" onclick="openMenuForm()"><span class="ms">playlist_add</span>เพิ่มเมนู</button>` : ''}</div>
    </aside>
    <main class="main" id="main"></main>
  </div>`;
  if(S.q) renderSearch(t); else if(mid) renderMenu(t, mid); else renderOverview(t);
  let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { S.q = e.target.value.trim(); renderTraining(t); const i = $('#q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); bindTips(); }, 300); });
}

function renderOverview(t){
  const menus = D.menus(t.id), tasks = D.tasks(t.id), cs = D.contents(t.id);
  const done = tasks.filter(x => x.status === 'เสร็จแล้ว').length, doing = tasks.filter(x => x.status === 'กำลังดำเนินการ').length;
  const ev = tasks.filter(D.hasEvidence).length;
  const upcoming = tasks.filter(x => x.status !== 'เสร็จแล้ว').sort((a,b) => (a.dueDate||'9999').localeCompare(b.dueDate||'9999')).slice(0, 5);
  const ph = phase(t);
  const kv = [['หน่วยงานผู้จัด', t.organizer], ['ระยะเวลา', dateText(t)], ['สถานที่', t.venue], ['จำนวนชั่วโมง', t.hours ? t.hours + ' ชั่วโมง' : ''],
    ['ระดับ', t.level], ['บทบาท', t.role], ['คำสั่ง/หนังสืออ้างอิง', t.orderRef]].filter(x => x[1]);
  $('#main').innerHTML = `
  <div class="grid g4">
    ${stat('menu_book', menus.length, 'เมนูผลงาน', COLORS.violet)}
    ${stat('article', cs.length, 'เนื้อหาที่บันทึก', COLORS.blue)}
    ${stat('task_alt', `${done}/${tasks.length}`, 'งานที่เสร็จแล้ว', COLORS.green)}
    ${stat('attach_file', ev, 'งานที่แนบหลักฐาน', COLORS.amber)}
  </div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card status-banner">${ring(D.pct(tasks), COLORS[t.color] || COLORS.violet)}
      <div style="flex:1;min-width:180px"><div style="font-weight:600;font-size:17px">ความก้าวหน้าการเก็บผลงาน</div>
        <div style="color:var(--muted);font-size:14px;margin:4px 0 10px">เสร็จแล้ว ${done} งาน กำลังดำเนินการ ${doing} งาน ยังไม่เริ่ม ${tasks.length-done-doing} งาน</div>
        ${ph ? `<span class="pill due"><span class="ms" style="font-size:16px">${ph.icon}</span>${esc(ph.txt)}</span>` : ''}</div></div>
    <div class="card"><div class="chart-title"><span class="ms" style="color:#7c3aed">info</span>ข้อมูลการอบรม</div>
      <dl class="kv">${kv.map(([k,v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${t.summary ? `<p style="margin:12px 0 0;color:#47426b;white-space:pre-line">${esc(t.summary)}</p>` : ''}</div>
  </div>
  <div class="section-title"><h2><span class="ms" style="color:#db2777">dashboard_customize</span>เมนูผลงาน</h2>
    ${DB.admin ? `<button class="btn btn-light btn-sm" onclick="openMenuForm()"><span class="ms">add</span>เพิ่มเมนู</button>` : ''}</div>
  <div class="grid g3">${menus.map(m => { const ts = D.tasks(t.id, m.id), pp = D.pct(ts); return `
    <button class="tile" onclick="goT('${esc(t.id)}','${esc(m.id)}')"><span class="band" style="background:${grad(m.color)}"></span>
      <div class="head"><span class="ico" style="background:${grad(m.color)}"><span class="ms">${esc(m.icon||'folder')}</span></span><h3>${esc(m.name)}</h3></div>
      <p>${esc(m.description||'')}</p><div class="bar"><i style="width:${pp}%;background:${grad(m.color)}"></i></div>
      <div class="foot"><span>${D.contents(t.id, m.id).length} เนื้อหา · ${ts.length} งาน</span><span>${ts.length ? pp+'%' : 'ไม่มีงาน'}</span></div></button>`; }).join('')
    || `<div class="card empty wide"><span class="ms">folder_off</span><div>ยังไม่มีเมนู</div></div>`}</div>
  <div class="section-title"><h2><span class="ms" style="color:#f59e0b">alarm</span>งานที่ต้องติดตาม</h2></div>
  <div class="card up-list">${upcoming.length ? upcoming.map(x => taskHtml(x, true)).join('') : `<div class="empty"><span class="ms">celebration</span><div>เก็บงานครบทุกรายการแล้ว</div></div>`}</div>`;
}
function phase(t){
  const a = pDate(t.dateStart), b = pDate(t.dateEnd) || a, n = today(), day = 86400000;
  if(!a) return null;
  if(n < a) return {txt:`อีก ${Math.round((a-n)/day)} วันจะเริ่มการอบรม`, icon:'hourglass_top'};
  if(n <= b) return {txt:`ระหว่างการอบรม วันที่ ${Math.round((n-a)/day)+1} จาก ${Math.round((b-a)/day)+1} วัน`, icon:'local_fire_department'};
  return {txt:`การอบรมสิ้นสุดแล้ว ผ่านมา ${Math.round((n-b)/day)} วัน`, icon:'celebration'};
}

function renderMenu(t, mid){
  const m = D.menu(mid);
  if(!m || m.trainingId !== t.id){ return renderOverview(t); }
  const cs = D.contents(t.id, mid), ts = D.tasks(t.id, mid), p = D.pct(ts);
  const list = S.taskFilter === 'all' ? ts : ts.filter(x => (x.status || 'ยังไม่เริ่ม') === S.taskFilter);
  $('#main').innerHTML = `
  <div class="page-head" style="background:${grad(m.color)}">
    <div class="big"><span class="ms">${esc(m.icon||'folder')}</span></div>
    <div style="position:relative;z-index:1;min-width:0"><h2>${esc(m.name)}</h2><p>${esc(m.description||'')}</p>
      ${ts.length ? `<div style="margin-top:8px;display:flex;align-items:center;gap:10px"><div class="bar" style="width:180px;background:rgba(255,255,255,.3)"><i style="width:${p}%;background:#fff"></i></div><b>${p}%</b></div>` : ''}</div>
    ${DB.admin ? `<div class="actions">
      <button class="btn btn-glass btn-sm" onclick="openContentForm(null,'${esc(mid)}')"><span class="ms">note_add</span>เนื้อหา</button>
      <button class="btn btn-glass btn-sm" onclick="openTaskForm(null,'${esc(mid)}')"><span class="ms">add_task</span>งาน</button>
      <button class="btn btn-glass btn-sm" onclick="openMenuForm('${esc(mid)}')"><span class="ms">edit</span>แก้ไขเมนู</button></div>` : ''}
  </div>
  <div style="margin:18px 0 14px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
    <div class="tabs">
      <button class="tab ${S.tab==='content'?'active':''}" onclick="S.tab='content';render()"><span class="ms">article</span>เนื้อหา (${cs.length})</button>
      <button class="tab ${S.tab==='tasks'?'active':''}" onclick="S.tab='tasks';render()"><span class="ms">checklist</span>งาน (${ts.length})</button>
    </div>
    ${S.tab==='tasks' ? `<div class="filter">${['all','ยังไม่เริ่ม','กำลังดำเนินการ','เสร็จแล้ว'].map(f => `<button class="${S.taskFilter===f?'on':''}" onclick="S.taskFilter='${f}';render()">${f==='all'?'ทั้งหมด':f}</button>`).join('')}</div>` : ''}
  </div>
  ${S.tab==='content'
    ? (cs.length ? `<div class="grid g2">${cs.map(c => contentCard(c, m)).join('')}</div>` : emptyBox('note_stack','ยังไม่มีเนื้อหาในเมนูนี้', DB.admin ? `<button class="btn btn-primary" onclick="openContentForm(null,'${esc(mid)}')"><span class="ms">add</span>เพิ่มเนื้อหา</button>` : ''))
    : (list.length ? list.map(x => taskHtml(x)).join('') : emptyBox('task','ยังไม่มีงานในหมวดนี้', DB.admin ? `<button class="btn btn-primary" onclick="openTaskForm(null,'${esc(mid)}')"><span class="ms">add</span>เพิ่มงาน</button>` : ''))}`;
}

function renderSearch(t){
  const q = S.q.toLowerCase(), has = (...f) => f.some(x => String(x||'').toLowerCase().includes(q));
  const cs = D.contents(t.id).filter(c => has(c.title, c.body)), ts = D.tasks(t.id).filter(x => has(x.title, x.detail, x.note));
  $('#main').innerHTML = `<div class="section-title" style="margin-top:0"><h2><span class="ms" style="color:#7c3aed">manage_search</span>ผลการค้นหา "${esc(S.q)}"</h2><span class="pill todo">พบ ${cs.length + ts.length} รายการ</span></div>
    ${cs.length ? `<div class="grid g2">${cs.map(c => contentCard(c, D.menu(c.menuId))).join('')}</div>` : ''}
    ${ts.length ? `<div class="section-title"><h2><span class="ms" style="color:#16a34a">checklist</span>งาน</h2></div>${ts.map(x => taskHtml(x)).join('')}` : ''}
    ${!cs.length && !ts.length ? emptyBox('search_off','ไม่พบข้อมูลที่ค้นหา') : ''}`;
}

/* ---------- การ์ดเนื้อหาและงาน ---------- */
function contentCard(c, m){
  const t = TYPES[c.type] || TYPES.text;
  let media = '';
  if(c.type === 'image' && c.url) media = `<div class="media"><img src="${esc(imgSrc(c.url))}" alt="${esc(c.title)}" loading="lazy" onerror="this.style.opacity=.15"></div>`;
  else if((c.type === 'video' || c.type === 'file') && c.url) media = `<div class="media"><iframe src="${esc(embedSrc(c.url))}" loading="lazy" allowfullscreen></iframe></div>`;
  let body = c.type === 'timeline' ? timelineHtml(c.body) : (c.body ? `<div class="txt">${hl(c.body)}</div>` : '');
  body += attGallery(parseAtt(c.attachments), 'c_' + c.id);
  return `<div class="ccard ${c.type==='timeline'?'wide':''}" style="border-top-color:${col1(m ? m.color : 'violet')}">${media}
    <div class="body"><span class="type" style="background:${t.bg};color:${t.fg}"><span class="ms" style="font-size:15px">${t.icon}</span>${t.label}</span>
      <h3>${hl(c.title)}</h3>${body}
      <div class="row"><div style="display:flex;gap:6px;flex-wrap:wrap">
          ${c.type!=='timeline' ? `<button class="btn btn-light btn-sm" onclick="viewContent('${esc(c.id)}')"><span class="ms">open_in_full</span>เปิดดู</button>` : ''}
          ${c.url ? `<a class="btn btn-light btn-sm" style="text-decoration:none" href="${esc(c.url)}" target="_blank" rel="noopener"><span class="ms">open_in_new</span>ลิงก์</a>` : ''}</div>
        ${DB.admin ? `<div style="display:flex;gap:4px"><button class="icon-btn" data-tip="แก้ไข" onclick="openContentForm('${esc(c.id)}')"><span class="ms">edit</span></button>
          <button class="icon-btn del" data-tip="ลบ" onclick="delRecord('Contents','${esc(c.id)}','${esc(c.title)}')"><span class="ms">delete</span></button></div>` : ''}</div>
    </div></div>`;
}
function timelineHtml(body){
  const rows = String(body||'').split('\n').map(l => l.trim()).filter(Boolean);
  return `<div class="tl">${rows.map(r => { const [a,b,c] = r.split('|').map(x => (x||'').trim());
    return `<div class="tl-item">${b!==undefined ? `<div class="tl-time">${hl(a)}</div><div class="tl-act">${hl(b)}</div>${c?`<div class="tl-who"><span class="ms" style="font-size:15px">person</span> ${hl(c)}</div>`:''}` : `<div class="tl-act">${hl(a)}</div>`}</div>`; }).join('')}</div>`;
}
function taskHtml(t, compact){
  const st = t.status || 'ยังไม่เริ่ม', cls = STATUS_CLASS[st] || 'todo', m = D.menu(t.menuId), atts = parseAtt(t.attachments);
  let due = '';
  if(t.dueDate){ const late = st !== 'เสร็จแล้ว' && pDate(t.dueDate) < today();
    due = `<span class="pill ${late?'late':'due'}"><span class="ms" style="font-size:15px">${late?'warning':'event'}</span>${late?'เลยกำหนด ':'กำหนด '}${thDate(t.dueDate)}</span>`; }
  return `<div class="task ${cls}">
    <button class="check" ${DB.admin ? `onclick="toggleDone('${esc(t.id)}')"` : 'disabled style="cursor:default"'} data-tip="สลับสถานะเสร็จ"><span class="ms" style="font-size:20px">check</span></button>
    <div style="flex:1;min-width:0"><div class="t-title">${hl(t.title)}</div>
      ${t.detail ? `<div class="t-detail">${hl(t.detail)}</div>` : ''}
      <div class="t-meta">
        <span class="pill ${cls} ${DB.admin?'click':''}" ${DB.admin ? `onclick="cycleStatus('${esc(t.id)}')" data-tip="คลิกเพื่อเปลี่ยนสถานะ"` : ''}>${esc(st)}</span>${due}
        ${t.evidenceUrl ? `<a class="pill link" href="${esc(t.evidenceUrl)}" target="_blank" rel="noopener"><span class="ms" style="font-size:15px">link</span>ลิงก์หลักฐาน</a>` : ''}
        ${atts.length ? `<span class="pill" style="background:#f0fdf4;color:#15803d"><span class="ms" style="font-size:15px">attach_file</span>แนบ ${atts.length} ไฟล์</span>` : ''}
        ${compact && m ? `<span class="pill" style="background:#f4f2fe;color:${col1(m.color)}">${esc(m.name)}</span>` : ''}</div>
      ${t.note && !compact ? `<div class="t-detail" style="margin-top:6px"><span class="ms" style="font-size:16px">sticky_note_2</span> ${linkify(t.note)}</div>` : ''}
      ${attGallery(atts, 't_' + t.id, compact)}</div>
    ${DB.admin && !compact ? `<div class="t-act">
      <button class="icon-btn" data-tip="แนบรูปภาพ" onclick="uploadEvidence('${esc(t.id)}','image/*')"><span class="ms">add_photo_alternate</span></button>
      <button class="icon-btn" data-tip="แนบไฟล์" onclick="uploadEvidence('${esc(t.id)}')"><span class="ms">upload_file</span></button>
      <button class="icon-btn" data-tip="แก้ไข" onclick="openTaskForm('${esc(t.id)}')"><span class="ms">edit</span></button>
      <button class="icon-btn del" data-tip="ลบ" onclick="delRecord('Tasks','${esc(t.id)}','${esc(t.title)}')"><span class="ms">delete</span></button></div>` : ''}
  </div>`;
}

/* ---------- งาน ---------- */
async function setStatus(id, status){ await write('setStatus', {id, status}); if(status === 'เสร็จแล้ว'){ party(); toast('บันทึกงานเสร็จแล้ว'); } }
function toggleDone(id){ const t = DB.tasks.find(x => x.id === id); setStatus(id, t.status === 'เสร็จแล้ว' ? 'ยังไม่เริ่ม' : 'เสร็จแล้ว'); }
function cycleStatus(id){ const t = DB.tasks.find(x => x.id === id), L = DB.statuses, i = L.indexOf(t.status || L[0]); setStatus(id, L[(i+1) % L.length]); }
async function uploadEvidence(id, accept){
  const t = DB.tasks.find(x => x.id === id);
  const up = await uploadMany(await pickFiles(accept), t.trainingId);
  if(!up.length) return;
  await write('save', {sheet:'Tasks', record:{id, attachments: parseAtt(t.attachments).concat(up), status: t.status === 'ยังไม่เริ่ม' ? 'กำลังดำเนินการ' : t.status}});
}

/* ---------- ตัวแก้ไขไฟล์แนบ ---------- */
let FORM_ATT = [];
function attEditor(list){
  FORM_ATT = parseAtt(list).slice();
  return `<div class="att-edit" id="attEdit"><div class="tools">
      <button type="button" class="btn btn-light btn-sm" onclick="addAtt('image/*')"><span class="ms">add_photo_alternate</span>แนบรูปภาพ</button>
      <button type="button" class="btn btn-light btn-sm" onclick="addAtt('')"><span class="ms">upload_file</span>แนบไฟล์เอกสาร</button>
      <span style="font-size:12.5px;color:var(--muted);align-self:center">เลือกได้หลายไฟล์ หรือลากไฟล์มาวางในกรอบนี้</span></div>
    <div class="items" id="attItems"></div></div>`;
}
function renderAttEditor(){
  const el = $('#attItems'); if(!el) return;
  el.innerHTML = FORM_ATT.map((a,i) => { const [ic,co] = fileIcon(a);
    return `<div class="att-item" title="${esc(a.name||'')}"><button type="button" class="x" onclick="FORM_ATT.splice(${i},1);renderAttEditor()"><span class="ms" style="font-size:18px">close</span></button>
      ${isImg(a) ? `<img src="${esc(attSrc(a,300))}">` : `<span class="ms" style="font-size:38px;color:${co}">${ic}</span><div class="fn">${esc(a.name||'ไฟล์')}</div>`}</div>`; }).join('');
  const box = $('#attEdit');
  if(box && !box._dnd){ box._dnd = true;
    box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('drag'); });
    box.addEventListener('dragleave', () => box.classList.remove('drag'));
    box.addEventListener('drop', async e => { e.preventDefault(); box.classList.remove('drag'); FORM_ATT.push(...await uploadMany(Array.from(e.dataTransfer.files||[]), S.route.tid)); renderAttEditor(); });
  }
}
async function addAtt(accept){ FORM_ATT.push(...await uploadMany(await pickFiles(accept), S.route.tid)); renderAttEditor(); }

/* ---------- ฟอร์มการอบรม ---------- */
function openTrainingForm(id){
  const t = id ? D.training(id) : {color:'violet', icon:'school', published:false, category:CATEGORIES[0]};
  openModal(head(id?'edit':'add_circle', id?'แก้ไขข้อมูลการอบรม':'เพิ่มการอบรมใหม่') + `<div class="modal-b">
    <datalist id="dlCat">${CATEGORIES.map(c => `<option>${c}</option>`).join('')}</datalist>
    <datalist id="dlLv">${LEVELS.map(c => `<option>${c}</option>`).join('')}</datalist>
    ${fld('ชื่อการอบรม', `<input class="inp" id="tName" value="${esc(t.name||'')}">`)}
    ${fld('ชื่อภาษาอังกฤษหรือชื่อโครงการ', `<input class="inp" id="tEn" value="${esc(t.nameEn||'')}">`)}
    <div class="grid g2" style="gap:0 12px">
      ${fld('ประเภท', `<input class="inp" id="tCat" list="dlCat" value="${esc(t.category||'')}">`)}
      ${fld('ระดับ / หน่วยงานต้นสังกัดผู้จัด', `<input class="inp" id="tLv" list="dlLv" value="${esc(t.level||'')}">`)}
      ${fld('วันเริ่ม', `<input class="inp" type="date" id="tDs" value="${esc(t.dateStart||'')}">`)}
      ${fld('วันสิ้นสุด', `<input class="inp" type="date" id="tDe" value="${esc(t.dateEnd||'')}">`)}
      ${fld('สถานที่', `<input class="inp" id="tVenue" value="${esc(t.venue||'')}">`)}
      ${fld('จำนวนชั่วโมง', `<input class="inp" type="number" min="0" step="0.5" id="tHours" value="${esc(t.hours||'')}">`)}
    </div>
    ${fld('ข้อความวันที่ที่แสดง', `<input class="inp" id="tDt" value="${esc(t.dateText||'')}">`, 'เว้นว่างเพื่อสร้างจากวันเริ่มและวันสิ้นสุดอัตโนมัติ')}
    ${fld('หน่วยงานผู้จัด', `<input class="inp" id="tOrg" value="${esc(t.organizer||'')}">`)}
    ${fld('บทบาทของเรา', `<input class="inp" id="tRole" value="${esc(t.role||'')}" placeholder="เช่น ผู้เข้ารับการอบรม วิทยากร คณะทำงาน">`)}
    ${fld('คำสั่งหรือหนังสืออ้างอิง', `<input class="inp" id="tRef" value="${esc(t.orderRef||'')}">`)}
    ${fld('สรุปสาระสำคัญโดยย่อ', `<textarea class="inp" id="tSum" style="min-height:90px">${esc(t.summary||'')}</textarea>`)}
    ${fld('ภาพปก', `<div class="inline"><input class="inp" id="tCover" value="${esc(t.cover||'')}" placeholder="ลิงก์รูปภาพ"><button type="button" class="btn btn-light" onclick="uploadCover('${esc(id||'')}')"><span class="ms">add_photo_alternate</span>อัปโหลด</button></div>`)}
    ${fld('สีธีม', `<div class="swatches" id="tColors">${Object.keys(COLORS).map(k => `<button type="button" class="sw ${t.color===k?'sel':''}" data-v="${k}" style="background:${grad(k)}"></button>`).join('')}</div>`)}
    ${fld('ไอคอน', `<div class="icons" id="tIcons">${ICONS.map(k => `<button type="button" class="${t.icon===k?'sel':''}" data-v="${k}"><span class="ms">${k}</span></button>`).join('')}</div>`)}
    <label style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><input type="checkbox" id="tPub" ${isTrue(t.published)?'checked':''}> เผยแพร่ให้บุคคลทั่วไปเห็น</label>
    ${!id ? `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="tTpl" checked> สร้างเมนูและงานมาตรฐานให้อัตโนมัติ (7 เมนู)</label>` : ''}
  </div><div class="modal-f"><button class="btn btn-light" onclick="closeModal()">ยกเลิก</button>
    <button class="btn btn-primary" onclick="saveTraining('${esc(id||'')}')"><span class="ms">save</span>บันทึก</button></div>`, true);
  pickGroup('#tColors'); pickGroup('#tIcons');
}
function pickGroup(sel, cb){ document.querySelectorAll(sel + ' button').forEach(b => b.onclick = () => { document.querySelectorAll(sel + ' button').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); cb && cb(b.dataset.v); }); }
async function uploadCover(tid){ const up = await uploadMany(await pickFiles('image/*', true), tid); if(up[0]) $('#tCover').value = up[0].url; }
async function saveTraining(id){
  const sel = s => { const b = document.querySelector(s + ' .sel'); return b ? b.dataset.v : ''; };
  const rec = { name:$('#tName').value.trim(), nameEn:$('#tEn').value.trim(), category:$('#tCat').value.trim(), level:$('#tLv').value.trim(),
    dateStart:$('#tDs').value, dateEnd:$('#tDe').value || $('#tDs').value, dateText:$('#tDt').value.trim(), venue:$('#tVenue').value.trim(), hours:$('#tHours').value,
    organizer:$('#tOrg').value.trim(), role:$('#tRole').value.trim(), orderRef:$('#tRef').value.trim(), summary:$('#tSum').value, cover:$('#tCover').value.trim(),
    color:sel('#tColors') || 'violet', icon:sel('#tIcons') || 'school', published:$('#tPub').checked };
  if(!rec.name) return toast('กรุณากรอกชื่อการอบรม', true);
  if(!rec.dateStart) return toast('กรุณาระบุวันเริ่มการอบรม', true);
  if(id){ rec.id = id; await write('save', {sheet:'Trainings', record:rec}); closeModal(); toast('บันทึกข้อมูลการอบรมแล้ว'); }
  else { const r = await write('createTraining', {record:rec, template:$('#tTpl').checked}); closeModal(); toast('เพิ่มการอบรมแล้ว'); goT(r.id); }
}
function trainingMore(id){
  const t = D.training(id);
  openModal(head('more_horiz', 'จัดการการอบรม') + `<div class="modal-b" style="display:flex;flex-direction:column;gap:8px">
    <button class="btn btn-light" onclick="togglePublish('${esc(id)}')"><span class="ms">${isTrue(t.published)?'visibility_off':'public'}</span>${isTrue(t.published)?'เปลี่ยนเป็นฉบับร่าง (ซ่อนจากบุคคลทั่วไป)':'เผยแพร่การอบรมนี้'}</button>
    <button class="btn btn-light" onclick="dupTraining('${esc(id)}')"><span class="ms">content_copy</span>สร้างสำเนาเป็นแม่แบบการอบรมใหม่</button>
    <button class="btn btn-light" onclick="openShare('${esc(id)}')"><span class="ms">qr_code_2</span>ลิงก์และ QR Code หน้าเผยแพร่</button>
    <button class="btn btn-danger" onclick="delRecord('Trainings','${esc(id)}','${esc(t.name)}')"><span class="ms">delete</span>ลบการอบรมนี้ทั้งหมด</button></div>`);
}
async function togglePublish(id){ const t = D.training(id); await write('save', {sheet:'Trainings', record:{id, published:!isTrue(t.published)}}); closeModal(); toast(isTrue(D.training(id).published) ? 'เผยแพร่แล้ว' : 'ซ่อนจากบุคคลทั่วไปแล้ว'); }
async function dupTraining(id){ const r = await write('duplicateTraining', {id}); closeModal(); toast('สร้างสำเนาแล้ว'); goT(r.id); }
function openShare(id){
  const t = D.training(id), url = pageUrl('public.html', {t:id});
  openModal(head('qr_code_2', 'แชร์หน้าเผยแพร่') + `<div class="modal-b">
    ${!isTrue(t.published) ? `<div class="pill late" style="margin-bottom:12px"><span class="ms" style="font-size:16px">warning</span>การอบรมนี้ยังเป็นฉบับร่าง บุคคลทั่วไปจะเปิดไม่ได้จนกว่าจะเผยแพร่</div>` : ''}
    <div class="share-box"><img class="qr" src="${esc(qrSrc(url))}" alt="QR Code">
      <div style="flex:1;min-width:220px"><div class="inline"><input class="inp" id="shareUrl" value="${esc(url)}" readonly>
        <button class="btn btn-primary" onclick="navigator.clipboard.writeText($('#shareUrl').value).then(()=>toast('คัดลอกลิงก์แล้ว'))"><span class="ms">content_copy</span>คัดลอก</button></div>
        <div class="hint" style="margin-top:8px;font-size:12.5px;color:var(--muted)">กำหนด URL หลักของ GitHub Pages ได้ที่ ตั้งค่า เพื่อให้ลิงก์และ QR ถูกต้องเสมอ</div></div></div></div>`);
}

/* ---------- ฟอร์มเนื้อหา ---------- */
function menuOptions(sel){ return D.menus(S.route.tid).map(m => `<option value="${esc(m.id)}" ${String(m.id)===String(sel)?'selected':''}>${esc(m.name)}</option>`).join(''); }
function urlInput(id, val){ return `<div class="inline"><span class="ms" style="color:#be185d;align-self:center">link</span><input class="inp" id="${id}" value="${esc(val||'')}" placeholder="https:// ลิงก์ Google Drive, YouTube, Canva หรือเว็บไซต์"></div>`; }
function needTraining(){ if(S.route.page !== 'training'){ toast('กรุณาเปิดการอบรมก่อน', true); return false; } if(!D.menus(S.route.tid).length){ toast('กรุณาเพิ่มเมนูก่อน', true); openMenuForm(); return false; } return true; }
function openContentForm(id, menuId){
  if(!id && !needTraining()) return;
  const c = id ? DB.contents.find(x => x.id === id) : {menuId: menuId || S.route.mid || (D.menus(S.route.tid)[0]||{}).id, type:'text'};
  openModal(head(id?'edit_note':'note_add', id?'แก้ไขเนื้อหา':'เพิ่มเนื้อหา') + `<div class="modal-b">
    ${fld('เมนู', `<select class="inp" id="cMenu">${menuOptions(c.menuId)}</select>`)}
    ${fld('ชื่อเรื่อง', `<input class="inp" id="cTitle" value="${esc(c.title||'')}">`)}
    ${fld('ประเภทเนื้อหา', `<select class="inp" id="cType" onchange="typeHint()">${Object.entries(TYPES).map(([k,v]) => `<option value="${k}" ${c.type===k?'selected':''}>${v.label}</option>`).join('')}</select>`, '<span id="typeHint"></span>')}
    ${fld('ลิงก์ (ถ้ามี)', urlInput('cUrl', c.url), 'ประเภทวิดีโอ ไฟล์เอกสาร และรูปภาพจะแสดงตัวอย่างจากลิงก์นี้')}
    ${fld('รายละเอียด', `<textarea class="inp" id="cBody">${esc(c.body||'')}</textarea>`)}
    ${fld('รูปภาพและไฟล์แนบ', attEditor(c.attachments), 'ไฟล์จะเก็บในโฟลเดอร์ของการอบรมนี้บน Google Drive')}
    ${fld('ลำดับ', `<input class="inp" type="number" id="cOrder" value="${esc(c.order||'')}" style="max-width:140px">`, 'เว้นว่างเพื่อเรียงต่อท้าย')}
  </div><div class="modal-f"><button class="btn btn-light" onclick="closeModal()">ยกเลิก</button>
    <button class="btn btn-primary" onclick="saveContent('${id||''}')"><span class="ms">save</span>บันทึก</button></div>`);
  typeHint(); renderAttEditor();
}
function typeHint(){
  const h = {text:'พิมพ์ข้อความได้หลายบรรทัด', timeline:'หนึ่งบรรทัดต่อหนึ่งกิจกรรม รูปแบบ เวลา | กิจกรรม | วิทยากร', image:'ใส่ลิงก์ภาพ รองรับลิงก์ Google Drive หรือแนบรูปในช่องไฟล์แนบ',
    video:'ลิงก์ YouTube หรือวิดีโอใน Google Drive', file:'ลิงก์ไฟล์ PDF, Docs, Slides ใน Google Drive จะแสดงตัวอย่างในหน้า', link:'ลิงก์เว็บไซต์ภายนอก'};
  const el = $('#typeHint'); if(el) el.textContent = h[$('#cType').value] || '';
}
async function saveContent(id){
  const rec = { trainingId:S.route.tid, menuId:$('#cMenu').value, title:$('#cTitle').value.trim(), type:$('#cType').value, url:$('#cUrl').value.trim(), body:$('#cBody').value, order:$('#cOrder').value, attachments:FORM_ATT };
  if(id) rec.id = id;
  if(!rec.title) return toast('กรุณากรอกชื่อเรื่อง', true);
  await write('save', {sheet:'Contents', record:rec}); closeModal(); toast('บันทึกเนื้อหาแล้ว');
  if(!S.q && S.route.mid !== rec.menuId) goT(S.route.tid, rec.menuId);
}
function viewContent(id){
  const c = DB.contents.find(x => x.id === id), t = TYPES[c.type] || TYPES.text;
  let media = '';
  if(c.type === 'image' && c.url) media = `<div class="viewer-media"><img src="${esc(imgSrc(c.url))}"></div>`;
  else if((c.type === 'video' || c.type === 'file') && c.url) media = `<div class="viewer-media"><iframe src="${esc(embedSrc(c.url))}" allowfullscreen></iframe></div>`;
  const gal = attGallery(parseAtt(c.attachments), 'c_' + c.id);
  openModal(head(t.icon, c.title, t.fg) + `<div class="modal-b">${media}<div class="viewer-body">${linkify(c.body||'')}</div>
    ${gal ? `<div style="margin-top:14px;font-weight:600">รูปภาพและไฟล์แนบ</div>${gal}` : ''}
    ${c.url ? `<div style="margin-top:14px"><a class="btn btn-primary" style="text-decoration:none" href="${esc(c.url)}" target="_blank"><span class="ms">open_in_new</span>เปิดลิงก์ต้นฉบับ</a></div>` : ''}
    <div style="color:var(--muted);font-size:12.5px;margin-top:12px">${c.updatedAt ? 'ปรับปรุงล่าสุด ' + esc(c.updatedAt) : ''}</div></div>`, true);
}

/* ---------- ฟอร์มงาน ---------- */
function openTaskForm(id, menuId){
  if(!id && !needTraining()) return;
  const t = id ? DB.tasks.find(x => x.id === id) : {menuId: menuId || S.route.mid || (D.menus(S.route.tid)[0]||{}).id, status:'ยังไม่เริ่ม'};
  openModal(head(id?'edit':'add_task', id?'แก้ไขงาน':'เพิ่มงาน', '#16a34a') + `<div class="modal-b">
    ${fld('เมนู', `<select class="inp" id="tkMenu">${menuOptions(t.menuId)}</select>`)}
    ${fld('ชื่องาน', `<input class="inp" id="tkTitle" value="${esc(t.title||'')}">`)}
    ${fld('รายละเอียด', `<textarea class="inp" id="tkDetail" style="min-height:80px">${esc(t.detail||'')}</textarea>`)}
    <div class="grid g2" style="gap:12px">
      ${fld('กำหนดส่ง', `<input class="inp" type="date" id="tkDue" value="${esc(t.dueDate||'')}">`)}
      ${fld('สถานะ', `<select class="inp" id="tkStatus">${DB.statuses.map(s => `<option ${t.status===s?'selected':''}>${s}</option>`).join('')}</select>`)}</div>
    ${fld('ลิงก์หลักฐาน (ถ้ามี)', urlInput('tkEv', t.evidenceUrl), 'เช่น ลิงก์โฟลเดอร์ Drive ลิงก์ Canva หรือลิงก์โพสต์เผยแพร่')}
    ${fld('รูปภาพและไฟล์แนบ', attEditor(t.attachments))}
    ${fld('บันทึกเพิ่มเติม', `<textarea class="inp" id="tkNote" style="min-height:70px">${esc(t.note||'')}</textarea>`)}
  </div><div class="modal-f"><button class="btn btn-light" onclick="closeModal()">ยกเลิก</button>
    <button class="btn btn-primary" onclick="saveTask('${id||''}')"><span class="ms">save</span>บันทึก</button></div>`);
  renderAttEditor();
}
async function saveTask(id){
  const old = id ? DB.tasks.find(x => x.id === id) : null;
  const rec = { trainingId:S.route.tid, menuId:$('#tkMenu').value, title:$('#tkTitle').value.trim(), detail:$('#tkDetail').value, dueDate:$('#tkDue').value,
    status:$('#tkStatus').value, evidenceUrl:$('#tkEv').value.trim(), note:$('#tkNote').value, attachments:FORM_ATT };
  if(id) rec.id = id;
  if(!rec.title) return toast('กรุณากรอกชื่องาน', true);
  await write('save', {sheet:'Tasks', record:rec}); closeModal();
  if(rec.status === 'เสร็จแล้ว' && (!old || old.status !== 'เสร็จแล้ว')) party();
  toast('บันทึกงานแล้ว'); S.tab = 'tasks';
  if(!S.q && S.route.mid !== rec.menuId) goT(S.route.tid, rec.menuId); else render();
}

/* ---------- เมนู ---------- */
function openMenuForm(id){
  if(S.route.page !== 'training') return toast('กรุณาเปิดการอบรมก่อน', true);
  const m = id ? D.menu(id) : {color:'violet', icon:'folder', active:true};
  const active = String(m.active).toUpperCase() !== 'FALSE';
  openModal(head(id?'edit':'playlist_add', id?'แก้ไขเมนู':'เพิ่มเมนู', '#db2777') + `<div class="modal-b">
    ${fld('ชื่อเมนู', `<input class="inp" id="mName" value="${esc(m.name||'')}">`)}
    ${fld('คำอธิบาย', `<input class="inp" id="mDesc" value="${esc(m.description||'')}">`)}
    ${fld('สีของเมนู', `<div class="swatches" id="mColors">${Object.keys(COLORS).map(k => `<button type="button" class="sw ${m.color===k?'sel':''}" data-v="${k}" style="background:${grad(k)}"></button>`).join('')}</div>`)}
    ${fld('ไอคอน', `<div class="icons" id="mIcons">${ICONS.map(k => `<button type="button" class="${m.icon===k?'sel':''}" data-v="${k}"><span class="ms">${k}</span></button>`).join('')}</div>`,
      'หรือพิมพ์ชื่อไอคอนจาก Google Material Symbols <input class="inp" id="mIconTxt" value="' + esc(m.icon||'') + '" style="margin-top:6px;max-width:240px">')}
    ${fld('การแสดงผล', `<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="mActive" ${active?'checked':''}> แสดงเมนูนี้ต่อผู้เข้าชม</label>`)}
  </div><div class="modal-f">
    ${id ? `<button class="btn btn-danger" style="margin-right:auto" onclick="delRecord('Menus','${esc(id)}','${esc(m.name)}')"><span class="ms">delete</span>ลบเมนู</button>` : ''}
    <button class="btn btn-light" onclick="closeModal()">ยกเลิก</button>
    <button class="btn btn-primary" onclick="saveMenu('${id||''}')"><span class="ms">save</span>บันทึก</button></div>`);
  pickGroup('#mColors'); pickGroup('#mIcons', v => $('#mIconTxt').value = v);
}
async function saveMenu(id){
  const c = document.querySelector('#mColors .sel');
  const rec = { trainingId:S.route.tid, name:$('#mName').value.trim(), description:$('#mDesc').value.trim(), color:c ? c.dataset.v : 'violet', icon:$('#mIconTxt').value.trim() || 'folder', active:$('#mActive').checked };
  if(id) rec.id = id;
  if(!rec.name) return toast('กรุณากรอกชื่อเมนู', true);
  await write('save', {sheet:'Menus', record:rec}); closeModal(); toast('บันทึกเมนูแล้ว');
  if(!id){ const ms = D.menus(S.route.tid); const nm = ms[ms.length-1]; if(nm) goT(S.route.tid, nm.id); }
}
function openMenuManager(){
  const ms = D.menus(S.route.tid);
  openModal(head('reorder','จัดการเมนู','#db2777') + `<div class="modal-b">${ms.map((m,i) => `<div class="menu-row ${String(m.active).toUpperCase()==='FALSE'?'off':''}">
    <span class="ico" style="background:${grad(m.color)}"><span class="ms">${esc(m.icon)}</span></span><span class="nm">${esc(m.name)}</span>
    <button class="icon-btn" ${i===0?'disabled':''} onclick="moveMenu(${i},-1)"><span class="ms">arrow_upward</span></button>
    <button class="icon-btn" ${i===ms.length-1?'disabled':''} onclick="moveMenu(${i},1)"><span class="ms">arrow_downward</span></button>
    <button class="icon-btn" onclick="openMenuForm('${esc(m.id)}')"><span class="ms">edit</span></button></div>`).join('') || 'ยังไม่มีเมนู'}</div>
    <div class="modal-f"><button class="btn btn-light" onclick="openMenuForm()"><span class="ms">add</span>เพิ่มเมนู</button><button class="btn btn-primary" onclick="closeModal()">เสร็จสิ้น</button></div>`);
}
async function moveMenu(i, dir){ const ids = D.menus(S.route.tid).map(m => m.id), j = i + dir; [ids[i], ids[j]] = [ids[j], ids[i]]; await write('reorder', {sheet:'Menus', ids}); openMenuManager(); }

/* ---------- ลบ ---------- */
function delRecord(sheet, id, name){
  const extra = sheet === 'Menus' ? 'เนื้อหาและงานทั้งหมดในเมนูนี้จะถูกลบด้วย' : sheet === 'Trainings' ? 'เมนู เนื้อหา และงานทั้งหมดของการอบรมนี้จะถูกลบด้วย (ไฟล์ใน Drive ยังอยู่)' : '';
  openModal(head('delete','ยืนยันการลบ','#dc2626') + `<div class="modal-b">ต้องการลบ "<b>${esc(name)}</b>" ใช่หรือไม่ การลบไม่สามารถย้อนกลับได้${extra ? `<div style="color:#b91c1c;margin-top:6px">${extra}</div>` : ''}</div>
    <div class="modal-f"><button class="btn btn-light" onclick="closeModal()">ยกเลิก</button><button class="btn btn-danger" onclick="confirmDel('${sheet}','${esc(id)}')"><span class="ms">delete</span>ลบ</button></div>`);
}
async function confirmDel(sheet, id){
  await write('remove', {sheet, id}); closeModal(); toast('ลบข้อมูลแล้ว');
  if(sheet === 'Trainings') location.hash = '#/'; else if(sheet === 'Menus') goT(S.route.tid);
}

/* ---------- ตั้งค่า ---------- */
const SETTING_FIELDS = [['appTitle','ชื่อระบบ'],['ownerName','ชื่อเจ้าของผลงาน'],['ownerPosition','ตำแหน่ง'],['ownerOrg','สังกัด'],
  ['ownerPhoto','ลิงก์รูปโปรไฟล์'],['reportTo','เรียน (ผู้รับรายงานในเอกสาร PDF)'],['publicUrl','URL หลักของเว็บไซต์ (GitHub Pages)']];
function openSettings(){
  const s = DB.settings;
  openModal(head('tune','ตั้งค่าระบบ') + `<div class="modal-b"><div class="grid g2" style="gap:0 14px">
    ${SETTING_FIELDS.map(([k,l]) => `<div class="${['ownerOrg','reportTo','publicUrl'].includes(k)?'wide':''}">${fld(l, `<input class="inp" data-k="${k}" value="${esc(s[k]||'')}">`,
      k === 'publicUrl' ? 'เช่น https://wudsuper.github.io/super1/ ใช้สร้างลิงก์และ QR Code' : '')}</div>`).join('')}
    <div class="wide">${fld('เปลี่ยนรหัสผ่านผู้ดูแล', `<input class="inp" type="password" data-k="adminPassword" placeholder="เว้นว่างหากไม่เปลี่ยน">`)}</div>
  </div></div><div class="modal-f"><button class="btn btn-light" onclick="closeModal()">ยกเลิก</button><button class="btn btn-primary" onclick="saveSettings()"><span class="ms">save</span>บันทึก</button></div>`, true);
}
async function saveSettings(){
  const o = {}; document.querySelectorAll('#modal [data-k]').forEach(i => o[i.dataset.k] = i.value.trim());
  await write('saveSettings', {settings:o}); closeModal(); toast('บันทึกการตั้งค่าแล้ว');
}

/* ---------- ปุ่มลัด ---------- */
document.addEventListener('DOMContentLoaded', () => {
  $('#fab').onclick = () => {
    if(S.route.page !== 'training') return openTrainingForm();
    $('#fabMenu').classList.toggle('show');
  };
  $('#fabMenu').addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; $('#fabMenu').classList.remove('show');
    ({content:() => openContentForm(), task:() => openTaskForm(), menu:() => openMenuForm()})[b.dataset.act](); });
});
