// ทดสอบถดถอย v1.4: ตัวอย่างก่อนบันทึก PDF + ตรวจความครบ · ล็อกรายงาน · ถังขยะ · สำเนาที่แก้ชนกัน · แถบสำรองข้อมูล
// ใช้: node scripts/v14-check.mjs <url ของ daily-report.html> [โฟลเดอร์ภาพ]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let pw;
for (const p of ['playwright-core', '/opt/node-tools/node_modules/playwright-core', '/opt/npm-tools/node_modules/playwright-core']) { try { pw = require(p); break } catch (e) {} }
if (!pw) { console.log('::warning::ไม่พบ playwright-core — ข้ามการทดสอบ'); process.exit(0) }
const URL0 = process.argv[2], OUT = process.argv[3] || '/tmp/qa14';
const fs = await import('fs'); fs.mkdirSync(OUT, { recursive: true });
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
const browser = await pw.chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const res = []; let fail = 0;
const ok = (n, c, info = '') => { res.push((c ? 'ผ่าน ' : 'ไม่ผ่าน ') + n + (info ? ' · ' + info : '')); if (!c) fail++ };

for (const [w, h] of [[390, 844], [360, 640], [1366, 850]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await ctx.route(/(cdnjs|jsdelivr|googleapis|github|open-meteo|tmd\.go)\./, r => r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e)));
  page.on('dialog', d => d.accept());
  await page.goto(URL0, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof app !== 'undefined' && app && document.querySelector('#home'), null, { timeout: 15000 });

  // ---- แถบสำรองข้อมูล: 3 รายงาน ยังไม่เคยสำรอง ----
  await page.evaluate(() => { const r0 = R(); for (const d of ['2026-11-28', '2026-11-29']) { const n = makeReport(r0.projectId, d, null); app.reports[n.id] = n } PF().lastBackup = ''; save(); renderHome() });
  ok('แถบเตือนสำรองข้อมูลบนหน้าแรก ' + w + 'px', await page.$('#bkNow') !== null);

  // ---- ตัวอย่าง PDF + รายการที่ยังไม่ครบ ----
  await page.evaluate(() => { PF().pdfMode = 'print'; window.print = () => { window.__printed = (window.__printed || 0) + 1; setTimeout(() => window.dispatchEvent(new Event('afterprint')), 10) } });
  await page.evaluate(() => { showView('editor') });
  await page.evaluate(() => $('pdfbtn').click());
  await page.waitForSelector('.pvw:not(.m-out)', { timeout: 15000 }); await page.waitForTimeout(350);
  const pv = await page.evaluate(() => ({ pages: document.querySelectorAll('.pvpg').length, issues: document.querySelectorAll('.pvi [data-go]').length, sw: document.querySelector('.pvw').scrollWidth, iw: innerWidth, go: (() => { const b = document.querySelector('#pvGo').getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!(e && e.closest('#pvGo')) })() }));
  ok('ตัวอย่าง PDF แสดงหน้า ' + w + 'px', pv.pages >= 1, pv.pages + ' หน้า');
  ok('ตรวจพบข้อมูลไม่ครบ (รายงานว่าง) ' + w + 'px', pv.issues >= 3, pv.issues + ' จุด');
  ok('ตัวอย่าง PDF ไม่ล้นแนวนอน ' + w + 'px', pv.sw <= pv.iw, pv.sw + '/' + pv.iw);
  ok('ปุ่มบันทึก PDF กดได้จริง ' + w + 'px', pv.go);
  await page.screenshot({ path: `${OUT}/preview-${w}.png` });
  // กด "ไปแก้" → ปิดตัวอย่าง และเลื่อนไปหัวข้อ
  await page.click('.pvi [data-go]');
  await page.waitForTimeout(300);
  ok('กด “ไปแก้” ปิดตัวอย่าง ' + w + 'px', await page.$('.pvw') === null);
  ok('ยกเลิกแล้วไม่สั่งพิมพ์ ' + w + 'px', await page.evaluate(() => !window.__printed));

  // ---- กรอกให้ครบ + ลงนาม → ล็อกได้ ----
  await page.evaluate(() => {
    const p = PR(); p.name = 'อาคารทดสอบ'; p.contractNo = '12/2569'; p.contractor = 'หจก.ทดสอบ';
    const r = R(); r.weather = { sel: ['clear'], slots: ['m'], intensity: '', other: '', impact: '' }; r.work = [{ id: uid(), t: 'เทคอนกรีตฐานราก', area: '', pct: '' }];
    const PS = projSigners(p), I = sigImgs(r); const img = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    SG_ROLES.forEach(k => PS[k].forEach((x, i) => { x.name = 'นายทดสอบ'; I[k][i] = img }));
    save(); renderForm();
  });
  await page.evaluate(() => $('pdfbtn').click());
  await page.waitForSelector('.pvw:not(.m-out)', { timeout: 15000 }); await page.waitForTimeout(350);
  const full = await page.evaluate(() => ({ issues: document.querySelectorAll('.pvi [data-go]').length, okb: !!document.querySelector('.pvc b.ok'), lock: !!document.querySelector('#pvLock') }));
  ok('ข้อมูลครบ → ไม่มีรายการเตือน ' + w + 'px', full.issues === 0 && full.okb, JSON.stringify(full));
  ok('มีตัวเลือกล็อกหลังบันทึก ' + w + 'px', full.lock);
  if (w === 390) await page.screenshot({ path: `${OUT}/preview-ok-${w}.png` });
  await page.click('#pvGo');
  await page.waitForTimeout(450);
  const lk = await page.evaluate(() => ({ lock: !!R().lock, hist: (R().hist || []).length, inert: $('form').inert, printed: window.__printed || 0, bar: !!$('lkOpen') }));
  ok('บันทึกแล้ว → ล็อกรายงาน + ประวัติ ' + w + 'px', lk.lock && lk.hist >= 1 && lk.printed === 1, JSON.stringify(lk));
  ok('แก้ไขไม่ได้ขณะล็อก (inert) + แถบปลดล็อก ' + w + 'px', lk.inert === true && lk.bar);
  if (w === 390) { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `${OUT}/locked-${w}.png` }) }
  // ระบบอัตโนมัติไม่เขียนทับรายงานที่ล็อก
  const auto = await page.evaluate(() => { const r = R(); r.wxAuto = 'web'; const before = JSON.stringify(r.weather); const ch = wxaApply(r); const dz = dzApply(r); return { ch, dz, same: before === JSON.stringify(r.weather), key: wxKey(r) } });
  ok('รายงานที่ล็อก ไม่ถูกเติมอัตโนมัติ ' + w + 'px', !auto.ch && !auto.dz && auto.same && auto.key === '', JSON.stringify(auto));
  // ปลดล็อกต้องมีเหตุผล
  await page.click('#lkOpen');
  await page.click('#ulGo');
  ok('ปลดล็อกไม่ได้ถ้าไม่ใส่เหตุผล ' + w + 'px', await page.evaluate(() => !!R().lock));
  await page.fill('#ulWhy', 'แก้จำนวนคนงานตามผู้รับจ้างแจ้ง');
  await page.click('#ulGo');
  const ul = await page.evaluate(() => ({ lock: !!R().lock, last: (R().hist || []).slice(-1)[0], inert: $('form').inert }));
  ok('ปลดล็อกพร้อมเหตุผลลงประวัติ ' + w + 'px', !ul.lock && ul.last && ul.last.act === 'unlock' && ul.inert === false, ul.last && ul.last.note);

  // ---- ถังขยะ ----
  const tr = await page.evaluate(() => {
    const r = Object.values(app.reports).find(x => x.date === '2026-11-28'); const id = r.id;
    trashReport(r, 'deleted'); save();
    const inTrash = !!app.trash[id] && !app.reports[id];
    const rec = (() => { let has = false; try { has = [...Object.keys(app.trash)].length > 0 } catch (e) { } return has })();
    return { id, inTrash, rec };
  });
  ok('ลบรายงาน → ย้ายเข้าถังขยะ ' + w + 'px', tr.inTrash);
  await page.evaluate(() => openReports());
  await page.click('#rTrash');
  await page.waitForSelector('#tList .lrow');
  if (w === 390) await page.screenshot({ path: `${OUT}/trash-${w}.png` });
  await page.click('#tList [data-a=r]');
  ok('กู้คืนจากถังขยะ ' + w + 'px', await page.evaluate(id => !!app.reports[id] && !app.trash[id], tr.id));
  await page.evaluate(() => closeModal());
  // ลบถาวรเมื่อเกิน 30 วัน
  const pg = await page.evaluate(() => { app.trash.old = { id: 'old', rid: 'zz', r: { ...R(), id: 'zz' }, at: Date.now() - 31 * 864e5, why: 'deleted' }; const n = trashPurge(); return { n, gone: !app.trash.old } });
  ok('ถังขยะลบถาวรเมื่อเกิน 30 วัน ' + w + 'px', pg.n >= 1 && pg.gone);
  // สำเนาที่แก้ชนกัน
  const cf = await page.evaluate(() => { const r = R(); conflictKeep(r.id, { ...r, work: [{ t: 'ฉบับจากอีกเครื่อง' }] }, 'อีกเครื่อง', Date.now()); const c = Object.values(app.trash).find(x => x.why === 'conflict'); return !!c && c.rid === r.id });
  ok('เก็บสำเนาที่แก้ชนกันไว้ในถังขยะ ' + w + 'px', cf);
  // รายการซิงค์มี x_
  ok('ถังขยะอยู่ในข้อมูลสำรอง .json ' + w + 'px', await page.evaluate(() => JSON.stringify({ app }).includes('"trash"')));
  // ความเป็นส่วนตัว
  await page.evaluate(() => openPrivacy());
  ok('หน้าความเป็นส่วนตัวเปิดได้ ' + w + 'px', await page.$('.prv') !== null);
  await page.evaluate(() => closeModal());
  // ตั้งค่าวิดเจ็ต: GPS toggle + ปุ่มทดสอบ TMD
  await page.evaluate(() => openWidgetSettings());
  ok('ตั้งค่าวิดเจ็ตมีสวิตช์ GPS + ปุ่มทดสอบ TMD ' + w + 'px', await page.$('#rcGps') !== null && await page.$('#rcTmdT') !== null);
  await page.click('#rcTmdT');
  await page.waitForTimeout(200);
  ok('ทดสอบ TMD ไม่มี key → แจ้งให้ใส่ ' + w + 'px', (await page.textContent('#rcTmdSt')).includes('uid'));
  const sw = await page.evaluate(() => ({ s: document.querySelector('.modal .mb, .modal') ? document.documentElement.scrollWidth : 0, i: innerWidth }));
  ok('ตั้งค่าวิดเจ็ตไม่ล้นแนวนอน ' + w + 'px', sw.s <= sw.i, sw.s + '/' + sw.i);
  await page.evaluate(() => closeModal());
  // ---- v1.4.1 ----
  await page.evaluate(() => { const p = PR(); p.tambon = 'นาเคียน'; p.moo = '4'; save(); showView('editor'); renderForm() });
  const wx3 = await page.evaluate(() => [...document.querySelectorAll('#wxaSrc [data-v]')].map(b => b.dataset.v).join(',') + (document.getElementById('wxAutoChk') ? '|old' : ''));
  ok('สภาพอากาศเหลือปุ่มเลือกเดียว 3 แบบ ' + w + 'px', wx3 === ',field,web', wx3);
  await page.evaluate(() => document.querySelector('#wxaSrc [data-v=field]').click());
  ok('กด Rain Check → โหมดหน้างาน ' + w + 'px', await page.evaluate(() => R().wxAuto === 'field'));
  await page.evaluate(() => document.querySelector('#wxaSrc [data-v=""]').click());
  ok('กด เลือกเอง → ยกเลิกอัตโนมัติ ' + w + 'px', await page.evaluate(() => !R().wxAuto));
  await page.evaluate(() => openTrash());
  await page.click('[data-f=conflict]');
  const tf = await page.evaluate(() => document.querySelectorAll('#tList .lrow').length);
  ok('ตัวกรองถังขยะ: แก้ชนกัน ' + w + 'px', tf === 1, 'rows=' + tf);
  await page.evaluate(() => closeModal());
  await page.evaluate(() => openWidgetSettings());
  ok('ตัดตัวเลือกขนาดการ์ดออก ' + w + 'px', await page.$('#rcSize') === null);
  await page.evaluate(() => closeModal());
  // ---- v1.5 Motion ----
  await page.evaluate(() => openPrivacy());
  const an = await page.evaluate(() => getComputedStyle(document.querySelector('#modal .panel')).animationName);
  ok('หน้าต่างเลื่อนขึ้น (แอนิเมชัน) ' + w + 'px', an === 'm-up', an);
  await page.evaluate(() => closeModal()); await page.waitForTimeout(300);
  ok('ปิดหน้าต่างแล้วซ่อนจริงหลังเลื่อนลง ' + w + 'px', await page.evaluate(() => modal.hidden));
  await page.evaluate(() => { closeModal(); openPrivacy() }); await page.waitForTimeout(300);
  ok('ปิดแล้วเปิดใหม่ทันที ไม่หายเอง ' + w + 'px', await page.evaluate(() => !modal.hidden && !!document.querySelector('.prv')));
  await page.evaluate(() => closeModal()); await page.waitForTimeout(250);
  await page.evaluate(() => openSettings()); await page.waitForTimeout(250);
  await page.click('#segMotion [data-v=off]');
  const nm = await page.evaluate(() => [document.documentElement.classList.contains('nomotion'), getComputedStyle(document.querySelector('#modal .panel')).animationName]);
  ok('ปิดการเคลื่อนไหวในตั้งค่าได้ ' + w + 'px', nm[0] && nm[1] === 'none', JSON.stringify(nm));
  await page.click('#segMotion [data-v=on]');
  ok('เปิดการเคลื่อนไหวกลับได้ ' + w + 'px', await page.evaluate(() => !document.documentElement.classList.contains('nomotion') && PF().motion === true));
  await page.evaluate(() => closeModal()); await page.waitForTimeout(250);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => openPrivacy());
  ok('มือถือตั้ง “ลดการเคลื่อนไหว” → ไม่มีแอนิเมชัน ' + w + 'px', await page.evaluate(() => getComputedStyle(document.querySelector('#modal .panel')).animationName === 'none' && !motionOn()));
  await page.evaluate(() => closeModal()); await page.emulateMedia({ reducedMotion: 'no-preference' });
  ok('ไม่มี pageerror ' + w + 'px', !errs.length, errs.join(' | '));
  await ctx.close();
}
// ---- มือถือจริง (isMobile): หน้ากระดาษที่ซ่อนไว้ต้องไม่ดันความกว้างจอ ทั้งแบบการ์ดและแบบตาราง ----
for (const kind of ['card', 'classic']) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
  await ctx.route(/(cdnjs|jsdelivr|googleapis|github|open-meteo|tmd\.go)\./, r => r.abort());
  const page = await ctx.newPage(); page.on('dialog', d => d.accept());
  await page.goto(URL0); await page.waitForFunction(() => typeof app !== 'undefined' && app);
  await page.evaluate(k => { PF().pdfMode = 'print'; window.print = () => {}; if (k === 'card') { showView('editor'); $('pdfbtn').click() } else { openClassic(); setTimeout(() => $('cGo').click(), 300) } }, kind);
  await page.waitForSelector('.pvw:not(.m-out)', { timeout: 15000 }); await page.waitForTimeout(500);
  const m = await page.evaluate(() => { const f = document.querySelector('.pvpg'); return { iw: innerWidth, fw: f.getBoundingClientRect().width, go: document.querySelector('#pvGo').getBoundingClientRect().right } });
  ok('ตัวอย่าง PDF พอดีจอมือถือ (' + kind + ')', m.iw === 412 && m.fw <= 412 && m.go <= 412, JSON.stringify(m));
  await ctx.close();
}
await browser.close();
console.log(res.join('\n'));
console.log(fail ? 'ไม่ผ่าน ' + fail + ' ข้อ' : 'ผ่านทั้งหมด');
process.exit(fail ? 1 : 0);
