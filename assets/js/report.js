/* ===== รายงานผลการอบรม ขนาด A4 สำหรับพิมพ์หรือบันทึกเป็น PDF ===== */
const R = { tid: new URLSearchParams(location.search).get('t') || '',
  sec: { info:true, summary:true, schedule:true, knowledge:true, tasks:true, photos:true, sign:true, qr:true }, maxPhotos: 12 };
const SEC_LABEL = { info:'ข้อมูลทั่วไป', summary:'สาระสำคัญโดยย่อ', schedule:'กำหนดการ', knowledge:'องค์ความรู้และผลการเรียนรู้',
  tasks:'ผลการดำเนินงานและหลักฐาน', photos:'ภาพกิจกรรม', sign:'ส่วนลงนาม', qr:'QR Code แฟ้มผลงาน' };

(async function init(){
  ensureShell();
  try { await loadAll(); } catch(e){ $('#paper').innerHTML = `<p>โหลดข้อมูลไม่สำเร็จ: ${esc(e.message)}</p>`; return; }
  const t = D.training(R.tid);
  if(!t){
    $('#tools').innerHTML = `<a class="btn btn-light" href="index.html"><span class="ms">arrow_back</span>กลับ</a>`;
    $('#paper').innerHTML = `<div class="sheet"><h2>เลือกการอบรมที่ต้องการออกรายงาน</h2><ol>${DB.trainings.map(x => `<li><a href="report.html?t=${encodeURIComponent(x.id)}">${esc(x.name)}</a></li>`).join('')}</ol>
      ${!DB.trainings.length ? '<p>ไม่พบการอบรม หรือยังไม่ได้เข้าสู่ระบบ</p>' : ''}</div>`;
    return;
  }
  drawTools(t); draw(t);
})();

function drawTools(t){
  $('#tools').innerHTML = `<a class="btn btn-light" href="index.html#/t/${encodeURIComponent(t.id)}"><span class="ms">arrow_back</span>กลับ</a>
    <button class="btn btn-primary" onclick="window.print()"><span class="ms">print</span>พิมพ์ / บันทึกเป็น PDF</button>
    <div class="opts">${Object.keys(SEC_LABEL).map(k => `<label><input type="checkbox" data-s="${k}" ${R.sec[k]?'checked':''}> ${SEC_LABEL[k]}</label>`).join('')}
      <label>จำนวนภาพ <select id="mp">${[4,6,8,12,16,24].map(n => `<option ${n===R.maxPhotos?'selected':''}>${n}</option>`).join('')}</select></label></div>
    <div class="tip-print">ในหน้าต่างพิมพ์ เลือกปลายทาง "บันทึกเป็น PDF" ขนาด A4 และปิด "ส่วนหัวและส่วนท้าย"</div>`;
  document.querySelectorAll('#tools [data-s]').forEach(c => c.onchange = () => { R.sec[c.dataset.s] = c.checked; draw(t); });
  $('#mp').onchange = e => { R.maxPhotos = +e.target.value; draw(t); };
}

function draw(t){
  const s = DB.settings, menus = D.menus(t.id), tasks = D.tasks(t.id), contents = D.contents(t.id);
  const url = pageUrl('public.html', {t:t.id});
  document.title = 'รายงานผลการอบรม ' + t.name;
  const timelines = contents.filter(c => c.type === 'timeline');
  const knowledge = contents.filter(c => c.type !== 'timeline' && String(c.body||'').trim());
  const photos = [];
  contents.forEach(c => { if(c.type === 'image' && c.url) photos.push({name:c.title, url:c.url}); parseAtt(c.attachments).filter(isImg).forEach(a => photos.push(a)); });
  tasks.forEach(x => parseAtt(x.attachments).filter(isImg).forEach(a => photos.push(a)));
  let n = 0; const H = txt => `<h3>${++n}. ${txt}</h3>`;
  const kv = [['ชื่อการอบรม', t.name + (t.nameEn ? ` (${t.nameEn})` : '')], ['ประเภท', [t.category, t.level].filter(Boolean).join(' ระดับ ')], ['หน่วยงานผู้จัด', t.organizer],
    ['ระยะเวลา', dateText(t)], ['สถานที่', t.venue], ['จำนวนชั่วโมง', t.hours ? t.hours + ' ชั่วโมง' : ''], ['บทบาทของผู้รายงาน', t.role], ['หนังสือหรือคำสั่งอ้างอิง', t.orderRef]].filter(x => x[1]);
  const menuName = id => (D.menu(id) || {}).name || '';
  const today = new Date().toISOString().slice(0,10);

  $('#paper').innerHTML = `<div class="sheet">
    <div class="doc-head">
      <div><div class="doc-title">รายงานผลการเข้ารับการอบรม/พัฒนา</div>
        <div class="doc-sub">${esc(t.name)}</div></div>
      ${R.sec.qr ? `<div class="qr-box"><img src="${esc(qrSrc(url, 200))}" alt=""><div>สแกนดูแฟ้มผลงาน</div></div>` : ''}
    </div>
    <p class="line"><b>ผู้รายงาน</b> ${esc(s.ownerName||'')} <b>ตำแหน่ง</b> ${esc(s.ownerPosition||'')}<br><b>สังกัด</b> ${esc(s.ownerOrg||'')}</p>
    ${s.reportTo ? `<p class="line"><b>เรียน</b> ${esc(s.reportTo)}</p>` : ''}
    <p class="indent">ตามที่ข้าพเจ้าได้รับอนุมัติให้เข้าร่วม${esc(t.name)} ${t.dateText || t.dateStart ? `ระหว่าง ${esc(dateText(t))}` : ''} ${t.venue ? `ณ ${esc(t.venue)}` : ''} บัดนี้การดำเนินการดังกล่าวเสร็จสิ้นแล้ว จึงขอรายงานผล ดังนี้</p>

    ${R.sec.info ? `${H('ข้อมูลทั่วไป')}<table class="t tkv">${kv.map(([k,v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
    ${R.sec.summary && t.summary ? `${H('สาระสำคัญโดยย่อ')}<p class="indent pre">${esc(t.summary)}</p>` : ''}
    ${R.sec.schedule && timelines.length ? `${H('กำหนดการ')}${timelines.map(c => `<div class="sub">${esc(c.title)}</div>
      <table class="t"><thead><tr><th style="width:26%">เวลา</th><th>กิจกรรม</th><th style="width:30%">วิทยากร/ผู้รับผิดชอบ</th></tr></thead><tbody>
      ${String(c.body||'').split('\n').filter(x => x.trim()).map(r => { const [a,b,w] = r.split('|').map(x => (x||'').trim()); return b === undefined ? `<tr><td colspan="3">${esc(a)}</td></tr>` : `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(w||'')}</td></tr>`; }).join('')}
      </tbody></table>`).join('')}` : ''}
    ${R.sec.knowledge && knowledge.length ? `${H('องค์ความรู้และผลการเรียนรู้')}${menus.map(m => { const list = knowledge.filter(c => c.menuId === m.id); if(!list.length) return '';
      return `<div class="sub">${esc(m.name)}</div>${list.map(c => `<div class="item"><b>${esc(c.title)}</b><div class="pre">${esc(c.body)}</div>${c.url ? `<div class="small">ลิงก์: ${esc(c.url)}</div>` : ''}</div>`).join('')}`; }).join('')}` : ''}
    ${R.sec.tasks && tasks.length ? `${H('ผลการดำเนินงานและหลักฐาน')}
      <p class="indent">ดำเนินการแล้วเสร็จ ${tasks.filter(x => x.status === 'เสร็จแล้ว').length} รายการ จากทั้งหมด ${tasks.length} รายการ คิดเป็นร้อยละ ${D.pct(tasks)}</p>
      <table class="t"><thead><tr><th style="width:7%">ที่</th><th>รายการ</th><th style="width:18%">หมวด</th><th style="width:15%">สถานะ</th><th style="width:16%">หลักฐาน</th></tr></thead><tbody>
      ${tasks.map((x,i) => { const a = parseAtt(x.attachments), ev = [a.length ? `ไฟล์ ${a.length} รายการ` : '', x.evidenceUrl ? 'ลิงก์' : ''].filter(Boolean).join(', ');
        return `<tr><td class="c">${i+1}</td><td>${esc(x.title)}${x.detail ? `<div class="small pre">${esc(x.detail)}</div>` : ''}</td><td>${esc(menuName(x.menuId))}</td><td>${esc(x.status||'ยังไม่เริ่ม')}</td><td>${ev || '-'}</td></tr>`; }).join('')}
      </tbody></table>` : ''}
    ${R.sec.photos && photos.length ? `<div class="avoid">${H('ภาพกิจกรรม')}<div class="photos">${photos.slice(0, R.maxPhotos).map(a => `<figure><img src="${esc(attSrc(a, 800))}" alt=""><figcaption>${esc(a.name||'')}</figcaption></figure>`).join('')}</div>
      ${photos.length > R.maxPhotos ? `<p class="small">ภาพทั้งหมด ${photos.length} ภาพ ดูเพิ่มเติมได้จาก QR Code แฟ้มผลงาน</p>` : ''}</div>` : ''}
    <p class="indent" style="margin-top:14px">จึงเรียนมาเพื่อโปรดทราบ</p>
    ${R.sec.sign ? `<div class="sign avoid">
      <div class="sig"><div>ลงชื่อ ......................................................</div><div>(${esc(s.ownerName||'')})</div><div>${esc(s.ownerPosition||'')}</div><div>ผู้รายงาน</div><div class="small">${esc(thDate(today, true))}</div></div>
      <div class="comment"><b>ความเห็นของผู้บังคับบัญชา</b><div class="dots"></div><div class="dots"></div>
        <div class="sig"><div>ลงชื่อ ......................................................</div><div>(......................................................)</div><div>ตำแหน่ง ......................................................</div></div></div></div>` : ''}
  </div>`;
}
