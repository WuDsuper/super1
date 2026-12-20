/* ===== หน้าเผยแพร่แฟ้มผลงาน (อ่านอย่างเดียว) ===== */
const P = { tid: new URLSearchParams(location.search).get('t') || '' };

(async function init(){
  ensureShell();
  try { await loadAll(); } catch(e){ $('#app').innerHTML = `<div class="page">${emptyBox('cloud_off','โหลดข้อมูลไม่สำเร็จ: ' + esc(e.message))}</div>`; return; }
  render();
})();

function render(){
  renderTopbar('public', render);
  if(P.tid) renderOne(D.training(P.tid)); else renderList();
  bindTips();
}

function renderList(){
  const s = DB.settings, list = DB.trainings.filter(t => isTrue(t.published));
  document.title = 'แฟ้มผลงาน ' + (s.ownerName || '');
  $('#app').innerHTML = `
  <header class="hero sm"><div class="hero-inner"><div class="profile">
    <div class="avatar">${s.ownerPhoto ? `<img src="${esc(imgSrc(s.ownerPhoto,300))}" alt="">` : esc(initialOf(s.ownerName))}</div>
    <div><h1>แฟ้มผลงานการพัฒนาตนเอง</h1><div style="opacity:.95">${esc(s.ownerName||'')} ${esc(s.ownerPosition||'')} ${esc(s.ownerOrg||'')}</div></div></div></div></header>
  <div class="page" style="margin-top:-50px;position:relative">
    <div class="grid g3">${list.map(t => `<a class="tcard" style="text-decoration:none" href="public.html?t=${encodeURIComponent(t.id)}">
      <div class="cover" style="${t.cover ? `background-image:linear-gradient(135deg,${col1(t.color)}cc,#0000),url('${esc(imgSrc(t.cover,800))}')` : `background:${grad(t.color)}`}">
        <div>${t.category ? `<span class="badge">${esc(t.category)}</span>` : ''}</div><span class="ms big">${esc(t.icon||'school')}</span></div>
      <div class="tb"><h3>${esc(t.name)}</h3>${t.nameEn ? `<div class="en">${esc(t.nameEn)}</div>` : ''}
        <div class="meta"><span><span class="ms">calendar_month</span>${esc(dateText(t))}</span>${t.venue ? `<span><span class="ms">location_on</span>${esc(t.venue)}</span>` : ''}</div></div></a>`).join('')}</div>
    ${!list.length ? emptyBox('public_off','ยังไม่มีการอบรมที่เผยแพร่') : ''}
  </div>`;
}

function renderOne(t){
  if(!t){ $('#app').innerHTML = `<div class="page">${emptyBox('lock','ไม่พบการอบรมนี้ หรือยังไม่ได้เผยแพร่', '<a class="btn btn-primary" href="public.html">ดูการอบรมทั้งหมด</a>')}</div>`; return; }
  const s = DB.settings, url = pageUrl('public.html', {t:t.id});
  const menus = D.menus(t.id).filter(m => String(m.active).toUpperCase() !== 'FALSE');
  const tasks = D.tasks(t.id), allImgs = [];
  DB.contents.filter(c => c.trainingId === t.id).forEach(c => { parseAtt(c.attachments).filter(isImg).forEach(a => allImgs.push(a)); if(c.type === 'image' && c.url) allImgs.push({name:c.title, url:c.url}); });
  tasks.forEach(x => parseAtt(x.attachments).filter(isImg).forEach(a => allImgs.push(a)));
  document.title = t.name;
  const kv = [['หน่วยงานผู้จัด', t.organizer], ['ระยะเวลา', dateText(t)], ['สถานที่', t.venue], ['จำนวนชั่วโมง', t.hours ? t.hours + ' ชั่วโมง' : ''], ['บทบาท', t.role], ['อ้างอิง', t.orderRef]].filter(x => x[1]);
  $('#app').innerHTML = `
  <header class="hero" style="background:${grad(t.color)}${t.cover ? `;background-image:linear-gradient(120deg,${col1(t.color)}ee,${(COLORS[t.color]||COLORS.violet)[1]}99),url('${esc(imgSrc(t.cover,1600))}');background-size:cover;background-position:center` : ''}">
    <div class="hero-inner"><div style="flex:1;min-width:260px">
      <div class="crumb"><a href="public.html"><span class="ms" style="font-size:16px">collections_bookmark</span> แฟ้มผลงานทั้งหมด</a>${t.category ? `<span class="badge">${esc(t.category)}</span>` : ''}
        ${!isTrue(t.published) ? `<span class="badge draft">ฉบับร่าง เห็นเฉพาะผู้ดูแล</span>` : ''}</div>
      <h1>${esc(t.name)}</h1>${t.nameEn ? `<div class="en">${esc(t.nameEn)}</div>` : ''}
      <div class="meta"><span class="chip"><span class="ms">person</span>${esc(s.ownerName||'')}</span><span class="chip"><span class="ms">calendar_month</span>${esc(dateText(t))}</span>
        ${t.venue ? `<span class="chip"><span class="ms">location_on</span>${esc(t.venue)}</span>` : ''}</div></div>
      <div class="hero-actions"><a class="btn btn-glass" style="text-decoration:none" href="report.html?t=${encodeURIComponent(t.id)}" target="_blank"><span class="ms">picture_as_pdf</span>รายงาน PDF</a></div></div>
  </header>
  <div class="page" style="margin-top:-50px;position:relative">
    <div class="grid g2">
      <div class="card"><div class="chart-title"><span class="ms" style="color:${col1(t.color)}">info</span>ข้อมูลการอบรม</div>
        <dl class="kv">${kv.map(([k,v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        ${t.summary ? `<p style="margin:12px 0 0;white-space:pre-line;color:#47426b">${esc(t.summary)}</p>` : ''}</div>
      <div class="card"><div class="chart-title"><span class="ms" style="color:${col1(t.color)}">qr_code_2</span>แชร์แฟ้มผลงานนี้</div>
        <div class="share-box"><img class="qr" src="${esc(qrSrc(url))}" alt="QR Code">
          <div style="flex:1;min-width:200px"><div class="inline"><input class="inp" id="shareUrl" value="${esc(url)}" readonly>
            <button class="btn btn-primary" onclick="navigator.clipboard.writeText($('#shareUrl').value).then(()=>toast('คัดลอกลิงก์แล้ว'))"><span class="ms">content_copy</span></button></div>
            <div style="margin-top:12px;display:flex;gap:16px;flex-wrap:wrap;font-size:14px;color:var(--muted)">
              <span><b style="color:var(--ink);font-size:20px">${menus.length}</b> หมวดผลงาน</span>
              <span><b style="color:var(--ink);font-size:20px">${tasks.filter(x => x.status === 'เสร็จแล้ว').length}</b> ผลงานสำเร็จ</span>
              <span><b style="color:var(--ink);font-size:20px">${allImgs.length}</b> ภาพ</span></div></div></div></div>
    </div>
    ${menus.map(m => sectionHtml(t, m)).join('')}
    ${allImgs.length ? `<div class="section-title"><h2><span class="ms" style="color:#f97316">photo_library</span>ภาพกิจกรรมทั้งหมด</h2><span class="pill todo">${allImgs.length} ภาพ</span></div>
      <div class="card">${attGallery(allImgs, 'all_' + t.id).replace('class="att-gal "', 'class="att-gal" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))"')}</div>` : ''}
  </div>
  <div class="foot-credit">แฟ้มผลงานของ ${esc(s.ownerName||'')} ${esc(s.ownerPosition||'')} ${esc(s.ownerOrg||'')}</div>`;
}

function sectionHtml(t, m){
  const cs = D.contents(t.id, m.id), ts = D.tasks(t.id, m.id);
  if(!cs.length && !ts.length) return '';
  return `<div class="section-title"><h2><span class="ico" style="width:36px;height:36px;border-radius:11px;display:grid;place-items:center;color:#fff;background:${grad(m.color)}"><span class="ms" style="font-size:20px">${esc(m.icon||'folder')}</span></span>${esc(m.name)}</h2></div>
    ${m.description ? `<p style="margin:-6px 2px 12px;color:var(--muted)">${esc(m.description)}</p>` : ''}
    ${cs.length ? `<div class="grid g2">${cs.map(c => pubContent(c, m)).join('')}</div>` : ''}
    ${ts.length ? `<div class="card" style="margin-top:${cs.length?16:0}px"><div class="chart-title" style="margin-bottom:10px"><span class="ms" style="color:#16a34a">checklist</span>ผลงานและหลักฐาน</div>${ts.map(pubTask).join('')}</div>` : ''}`;
}
function pubContent(c, m){
  const t = TYPES[c.type] || TYPES.text;
  let media = '';
  if(c.type === 'image' && c.url) media = `<div class="media"><img src="${esc(imgSrc(c.url))}" loading="lazy" alt=""></div>`;
  else if((c.type === 'video' || c.type === 'file') && c.url) media = `<div class="media"><iframe src="${esc(embedSrc(c.url))}" loading="lazy" allowfullscreen></iframe></div>`;
  const body = c.type === 'timeline'
    ? `<div class="tl">${String(c.body||'').split('\n').filter(x => x.trim()).map(r => { const [a,b,w] = r.split('|').map(x => (x||'').trim());
        return `<div class="tl-item">${b !== undefined ? `<div class="tl-time">${esc(a)}</div><div class="tl-act">${esc(b)}</div>${w ? `<div class="tl-who">${esc(w)}</div>` : ''}` : `<div class="tl-act">${esc(a)}</div>`}</div>`; }).join('')}</div>`
    : (c.body ? `<div class="viewer-body" style="font-size:14px;color:#47426b">${linkify(c.body)}</div>` : '');
  return `<div class="ccard ${c.type==='timeline'?'wide':''}" style="border-top-color:${col1(m.color)}">${media}<div class="body">
    <span class="type" style="background:${t.bg};color:${t.fg}"><span class="ms" style="font-size:15px">${t.icon}</span>${t.label}</span>
    <h3>${esc(c.title)}</h3>${body}${attGallery(parseAtt(c.attachments), 'c_' + c.id)}
    ${c.url ? `<div class="row"><a class="btn btn-light btn-sm" style="text-decoration:none" href="${esc(c.url)}" target="_blank" rel="noopener"><span class="ms">open_in_new</span>เปิดลิงก์</a></div>` : ''}</div></div>`;
}
function pubTask(t){
  const st = t.status || 'ยังไม่เริ่ม', cls = STATUS_CLASS[st] || 'todo';
  return `<div class="task ${cls}" style="box-shadow:none;background:#faf9ff">
    <span class="check" style="cursor:default"><span class="ms" style="font-size:20px">check</span></span>
    <div style="flex:1;min-width:0"><div class="t-title">${esc(t.title)}</div>${t.detail ? `<div class="t-detail">${esc(t.detail)}</div>` : ''}
      <div class="t-meta"><span class="pill ${cls}">${esc(st)}</span>
        ${t.evidenceUrl ? `<a class="pill link" href="${esc(t.evidenceUrl)}" target="_blank" rel="noopener"><span class="ms" style="font-size:15px">link</span>ลิงก์หลักฐาน</a>` : ''}</div>
      ${attGallery(parseAtt(t.attachments), 't_' + t.id)}</div></div>`;
}
