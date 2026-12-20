/* ===== แดชบอร์ดสถิติสำหรับผู้บริหาร ===== */
const F = { fy:'', cat:'' };
const SERIES = '#257de0';                 // สีหลักของกราฟชุดเดียว
const ST_COLOR = { 'เสร็จแล้ว':'#0aac23', 'กำลังดำเนินการ':'#fbb315', 'ยังไม่เริ่ม':'#d6d2e6' };

(async function init(){
  ensureShell();
  try { await loadAll(); } catch(e){ $('#app').innerHTML = `<div class="page">${emptyBox('cloud_off','โหลดข้อมูลไม่สำเร็จ: ' + esc(e.message))}</div>`; return; }
  render();
})();

function num(v){ return (Math.round(v * 10) / 10).toLocaleString('th-TH'); }
function groupCount(list, key, val){ const m = {}; list.forEach(x => { const k = key(x) || 'ไม่ระบุ'; m[k] = (m[k] || 0) + (val ? val(x) : 1); }); return Object.entries(m).sort((a,b) => b[1] - a[1]); }

function hbars(entries, unit){
  const max = Math.max(1, ...entries.map(e => e[1]));
  return `<div class="chart">${entries.map(([k,v]) => `<div class="hbar"><span class="lab" title="${esc(k)}">${esc(k)}</span>
    <div class="track"><div class="seg" style="width:${v/max*100}%;background:${SERIES}" data-tip="${esc(k)}: ${num(v)} ${unit}"></div></div><span class="val">${num(v)}</span></div>`).join('')}</div>`;
}
function vbars(entries, unit){
  const max = Math.max(1, ...entries.map(e => e[1]));
  return `<div class="vbars">${entries.map(([k,v]) => `<div class="vbar"><span class="v">${num(v)}</span>
    <div class="col" style="height:${Math.max(v/max*85, v ? 2 : 0)}%" data-tip="${esc(k)}: ${num(v)} ${unit}"></div></div>`).join('')}</div>
    <div class="vlabels">${entries.map(([k]) => `<span>${esc(k)}</span>`).join('')}</div>`;
}

function render(){
  renderTopbar('dash', render);
  const all = DB.trainings;
  const fys = [...new Set(all.map(t => fiscalYear(t.dateStart)).filter(Boolean))].sort((a,b) => b - a);
  const cats = [...new Set(all.map(t => t.category).filter(Boolean))];
  const list = all.filter(t => (!F.fy || String(fiscalYear(t.dateStart)) === F.fy) && (!F.cat || t.category === F.cat));
  const ids = new Set(list.map(t => t.id));
  const tasks = DB.tasks.filter(x => ids.has(x.trainingId));
  const contents = DB.contents.filter(x => ids.has(x.trainingId));
  const hours = list.reduce((a,t) => a + (parseFloat(t.hours) || 0), 0);
  const done = tasks.filter(x => x.status === 'เสร็จแล้ว').length;
  let nImg = 0, nFile = 0, nLink = 0;
  tasks.concat(contents).forEach(x => { parseAtt(x.attachments).forEach(a => isImg(a) ? nImg++ : nFile++); if(x.evidenceUrl) nLink++; });

  const byFy = groupCount(list, t => fiscalYear(t.dateStart) ? 'ปีงบ ' + fiscalYear(t.dateStart) : '', t => parseFloat(t.hours) || 0).sort((a,b) => a[0].localeCompare(b[0]));
  const byCat = groupCount(list, t => t.category);
  const byLv = groupCount(list, t => t.level);
  const s = DB.settings;

  $('#app').innerHTML = `
  <header class="hero sm" style="background:linear-gradient(120deg,#1e3a8a 0%,#7c3aed 55%,#db2777 100%)"><div class="hero-inner">
    <div><div class="chip" style="margin-bottom:10px"><span class="ms">monitoring</span>แดชบอร์ดสำหรับผู้บริหาร</div>
      <h1>สรุปผลการพัฒนาตนเอง ${esc(s.ownerName||'')}</h1>
      <div style="opacity:.95">${esc(s.ownerPosition||'')} ${esc(s.ownerOrg||'')}</div>
      ${!DB.admin ? `<div class="meta"><span class="chip"><span class="ms">visibility</span>แสดงเฉพาะการอบรมที่เผยแพร่</span></div>` : ''}</div>
  </div></header>
  <div class="page" style="margin-top:-56px;position:relative">
    <div class="tool-row" style="justify-content:flex-end">
      <select class="sel" id="ffy"><option value="">ทุกปีงบประมาณ</option>${fys.map(y => `<option value="${y}" ${String(y)===F.fy?'selected':''}>ปีงบประมาณ ${y}</option>`).join('')}</select>
      <select class="sel" id="fcat"><option value="">ทุกประเภท</option>${cats.map(c => `<option ${c===F.cat?'selected':''}>${esc(c)}</option>`).join('')}</select>
      <button class="btn btn-light" onclick="window.print()"><span class="ms">print</span>พิมพ์</button>
    </div>
    <div class="grid g4">
      ${tile('school', list.length, 'การอบรมและการพัฒนา', COLORS.violet)}
      ${tile('schedule', num(hours), 'ชั่วโมงการพัฒนารวม', COLORS.blue)}
      ${tile('task_alt', D.pct(tasks) + '%', `งานเสร็จ ${done} จาก ${tasks.length} รายการ`, COLORS.green)}
      ${tile('folder_special', nImg + nFile + nLink, `หลักฐาน: ภาพ ${nImg} ไฟล์ ${nFile} ลิงก์ ${nLink}`, COLORS.amber)}
    </div>
    ${!list.length ? `<div style="margin-top:16px">${emptyBox('monitoring','ไม่มีข้อมูลตามเงื่อนไขที่เลือก')}</div>` : `
    <div class="grid g2" style="margin-top:16px">
      <div class="card"><p class="chart-title"><span class="ms" style="color:${SERIES}">bar_chart</span>ชั่วโมงการพัฒนาตามปีงบประมาณ</p>
        <p class="chart-sub">รวมจากจำนวนชั่วโมงที่บันทึกในแต่ละการอบรม</p>${byFy.length ? vbars(byFy, 'ชั่วโมง') : '<p class="chart-sub">ยังไม่มีข้อมูลชั่วโมง</p>'}</div>
      <div class="card"><p class="chart-title"><span class="ms" style="color:${SERIES}">category</span>จำนวนการอบรมตามประเภท</p>
        <p class="chart-sub">หน่วย: ครั้ง</p>${hbars(byCat, 'ครั้ง')}
        <p class="chart-title" style="margin-top:20px"><span class="ms" style="color:${SERIES}">account_balance</span>จำนวนการอบรมตามระดับหน่วยงานผู้จัด</p>
        <p class="chart-sub">หน่วย: ครั้ง</p>${hbars(byLv, 'ครั้ง')}</div>
    </div>
    <div class="card" style="margin-top:16px"><p class="chart-title"><span class="ms" style="color:#0aac23">stacked_bar_chart</span>ความก้าวหน้าการเก็บผลงานรายการอบรม</p>
      <div class="legend">${Object.entries(ST_COLOR).map(([k,c]) => `<span><i style="background:${c}"></i>${k}</span>`).join('')}</div>
      <div class="chart">${list.map(t => { const ts = D.tasks(t.id), n = ts.length || 1;
        const segs = Object.keys(ST_COLOR).map(k => [k, ts.filter(x => (x.status || 'ยังไม่เริ่ม') === k).length]).filter(x => x[1]);
        return `<div class="hbar"><a class="lab" href="index.html#/t/${encodeURIComponent(t.id)}" style="text-decoration:none;color:var(--ink)" title="${esc(t.name)}">${esc(t.name)}</a>
          <div class="track" style="background:${ts.length ? 'transparent' : '#f4f2fe'}">${segs.map(([k,v]) => `<div class="seg" style="width:${v/n*100}%;background:${ST_COLOR[k]};border-radius:4px" data-tip="${esc(k)}: ${v} รายการ"></div>`).join('')}</div>
          <span class="val">${ts.length ? D.pct(ts) + '%' : '-'}</span></div>`; }).join('')}</div></div>
    <div class="card" style="margin-top:16px"><p class="chart-title"><span class="ms" style="color:#7c3aed">table_view</span>ตารางสรุปการอบรม</p>
      <div class="scroll-x"><table class="tbl"><thead><tr><th>การอบรม</th><th>วันที่</th><th>ประเภท</th><th class="num">ชั่วโมง</th><th class="num">งานเสร็จ</th><th class="num">หลักฐาน</th><th></th></tr></thead>
      <tbody>${list.map(t => { const ts = D.tasks(t.id); return `<tr>
        <td><a href="index.html#/t/${encodeURIComponent(t.id)}" style="color:var(--ink);font-weight:500;text-decoration:none">${esc(t.name)}</a>${DB.admin && !isTrue(t.published) ? ' <span class="badge draft">ฉบับร่าง</span>' : ''}<div style="font-size:12.5px;color:var(--muted)">${esc(t.organizer||'')}</div></td>
        <td style="white-space:nowrap">${esc(dateText(t))}</td><td>${esc(t.category||'')}</td><td class="num">${t.hours ? num(parseFloat(t.hours)) : '-'}</td>
        <td class="num">${ts.filter(x => x.status === 'เสร็จแล้ว').length}/${ts.length}</td><td class="num">${ts.filter(D.hasEvidence).length}</td>
        <td style="white-space:nowrap"><a class="icon-btn" data-tip="หน้าเผยแพร่" href="public.html?t=${encodeURIComponent(t.id)}" target="_blank"><span class="ms">public</span></a>
          <a class="icon-btn" data-tip="รายงาน PDF" href="report.html?t=${encodeURIComponent(t.id)}" target="_blank"><span class="ms">picture_as_pdf</span></a></td></tr>`; }).join('')}
      </tbody><tfoot><tr><td colspan="3" style="font-weight:600">รวม ${list.length} รายการ</td><td class="num" style="font-weight:600">${num(hours)}</td><td class="num" style="font-weight:600">${done}/${tasks.length}</td><td class="num" style="font-weight:600">${tasks.filter(D.hasEvidence).length}</td><td></td></tr></tfoot></table></div></div>`}
  </div>
  <div class="foot-credit">ข้อมูล ณ วันที่ ${esc(thDate(new Date().toISOString().slice(0,10), true))}</div>`;
  $('#ffy').onchange = e => { F.fy = e.target.value; render(); };
  $('#fcat').onchange = e => { F.cat = e.target.value; render(); };
  bindTips();
}
function tile(icon, n, lab, g){ return `<div class="stat" style="background:linear-gradient(135deg,${g[0]},${g[1]})"><span class="ms">${icon}</span><div class="num">${n}</div><div class="lab">${lab}</div></div>`; }
