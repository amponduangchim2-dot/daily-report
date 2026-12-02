// ทดสอบถดถอย v1.3: บันทึกสภาพอากาศอัตโนมัติ + การ์ด Rain Check + ตั้งค่าวิดเจ็ต
// ใช้: node scripts/weather-widget-check.mjs <url ของ daily-report.html> [โฟลเดอร์ภาพ]
//  - จำลองข้อมูล Open-Meteo (ไม่ต้องต่ออินเทอร์เน็ต)
//  - ตรวจ 3 ขนาดจอ: ไม่มี pageerror · ไม่เลื่อนแนวนอน · ปุ่ม Rain Check กดได้จริง
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let pw;
for (const p of ['playwright-core', '/opt/node-tools/node_modules/playwright-core', '/opt/npm-tools/node_modules/playwright-core']) { try { pw = require(p); break } catch (e) {} }
if (!pw) { console.log('::warning::ไม่พบ playwright-core — ข้ามการทดสอบ'); process.exit(0) }
const URL0 = process.argv[2], OUT = process.argv[3] || '/tmp/qa';
const fs = await import('fs'); fs.mkdirSync(OUT, { recursive: true });
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
const browser = await pw.chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });

function omMock(u) {
  const q = new URL(u).searchParams; const time = [], prec = [], code = [], cc = [], ws = [];
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  for (let d = -2; d <= 0; d++) for (let h = 0; h < 24; h++) {
    const x = new Date(t0.getTime() + d * 86400000 + h * 3600000);
    const ds = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    time.push(ds + 'T' + String(h).padStart(2, '0') + ':00');
    const rain = (h >= 13 && h <= 15) ? 4.2 : 0; prec.push(rain); code.push(rain ? 63 : 2); cc.push(rain ? 90 : 40); ws.push(12);
  }
  const days = [...new Set(time.map(t => t.slice(0, 10)))];
  return { latitude: +q.get('latitude'), longitude: +q.get('longitude'), hourly: { time, precipitation: prec, weather_code: code, cloud_cover: cc, wind_speed_10m: ws }, daily: { time: days, temperature_2m_max: days.map(() => 33.4) } };
}
const res = []; let fail = 0;
const ok = (n, c, info = '') => { res.push((c ? 'ผ่าน ' : 'ไม่ผ่าน ') + n + (info ? ' · ' + info : '')); if (!c) fail++ };

for (const [w, h] of [[390, 844], [360, 640], [1366, 850]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, geolocation: { latitude: 8.4321, longitude: 99.9632, accuracy: 15 }, permissions: ['geolocation'], locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  await ctx.route(/open-meteo\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(omMock(r.request().url())), headers: { 'access-control-allow-origin': '*' } }));
  await ctx.route(/(cdnjs|jsdelivr|googleapis|github)\./, r => r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e)));
  await page.goto(URL0, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof app !== 'undefined' && app && document.querySelector('#rcHome'), null, { timeout: 15000 }).catch(e => { console.log('init errors:', errs.join(' | ')); throw e });
  // ตั้งโครงการ: หมู่ 3 ต.ท่าวัง (ยังไม่มีพิกัด)
  await page.evaluate(() => { const p = PR(); p.name = 'อาคารทดสอบ'; p.moo = '3'; p.tambon = 'ท่าวัง'; p.amphoe = 'เมืองนครศรีธรรมราช'; p.province = 'นครศรีธรรมราช'; if (PF().uiMode !== (innerWidth >= 980 ? 'desktop' : 'mobile')) { PF().uiMode = innerWidth >= 980 ? 'desktop' : 'mobile'; applyUiMode() } save(); renderHome() });
  await page.screenshot({ path: `${OUT}/home-${w}.png` });
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  ok(`หน้าแรก ${w}px ไม่เลื่อนแนวนอน`, sw[0] <= sw[1], sw.join('/'));
  const hit = await page.evaluate(() => { const b = document.querySelector('#rcHome [data-rc="drizzle"]'); if (!b) return 'no-btn'; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b.contains(e) ? 'ok' : (e && e.className) || 'covered' });
  ok(`ปุ่ม Rain Check กดได้จริง ${w}px`, hit === 'ok', hit);
  await page.click('#rcHome [data-rc="drizzle"]');
  await page.waitForFunction(() => Object.keys(app.rainLog || {}).length > 0, null, { timeout: 10000 });
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => { const e = Object.values(app.rainLog)[0], p = PR(); return { a: e.a, noXp: e.noXp, lat: p.lat, xp: rcStats().xp, done: !!document.querySelector('#rcHome .rcd') } });
  ok(`ตอบ Rain Check → บันทึกหมู่ ${w}px`, after.a === 'ท่าวัง|3', JSON.stringify(after));
  ok(`GPS ครั้งแรกตั้งพิกัดโครงการ ${w}px`, !!after.lat && after.noXp === false);
  ok(`ได้ XP รายงานแรกของวัน ${w}px`, after.xp === 20, 'xp=' + after.xp);
  await page.screenshot({ path: `${OUT}/home-answered-${w}.png` });
  // ดึงข้อมูลอัตโนมัติ + ช่องติ๊กในรายงาน
  await page.evaluate(() => WxAuto.run(true));
  await page.waitForFunction(() => Object.keys(app.wxAuto || {}).length > 0, null, { timeout: 10000 });
  await page.evaluate(() => { openToday() });
  await page.waitForSelector('#wxaSrc [data-v=web]', { timeout: 10000 });
  page.once('dialog', d => d.accept());
  await page.evaluate(() => { const c = document.querySelector('#wxaSrc [data-v=web]'); c.scrollIntoView({ block: 'center' }); c.click() });
  await page.waitForTimeout(400);
  const wx = await page.evaluate(() => ({ auto: !!R().wxAuto, w: R().weather, txt: (document.querySelector('.wxa small') || {}).textContent || '' }));
  ok(`กด “พยากรณ์” → เติมช่องสภาพอากาศ ${w}px`, wx.auto && wx.w.sel.includes('rain') && wx.w.slots.includes('p'), JSON.stringify(wx.w));
  // v1.3.5: แหล่ง Rain Check อย่างเดียว · ช่วงเวลา · สรุปตามเวลาที่ตั้ง (ไม่ผสมกับข้อมูลเว็บ)
  const fld = await page.evaluate(() => {
    const r = R(), ak = areaKey(PR()), base = new Date(todayS() + 'T00:00:00').getTime();
    app.rainLog = {}; app.rainLog.f1 = { id: 'f1', t: base + 10 * 3600000 + 900000, v: 'heavy', d: todayS(), a: ak, dev: 'A' };
    const cfg = wcfg(); cfg.from = 6; cfg.to = 18; cfg.sumAt = 23; r.wxAuto = 'field'; r.weather = { sel: [], slots: [], intensity: '', other: '', impact: '' };
    const pend = !wxaApply(r) && wxaPending(r) && new Date().getHours() < 23;
    cfg.sumAt = 0; wxaApply(r); const w1 = JSON.parse(JSON.stringify(r.weather));
    cfg.from = 12; wxaApplyAll(); const w2 = JSON.parse(JSON.stringify(r.weather));
    cfg.from = 6; cfg.sumAt = 17; r.wxAuto = 'web'; wxaApply(r); save(); rerender('weather');
    return { pend, w1, w2 };
  });
  ok(`Rain Check อย่างเดียว: ก่อนเวลาสรุปยังไม่ลงรายงาน ${w}px`, fld.pend);
  ok(`Rain Check อย่างเดียว: ไม่ผสมข้อมูลเว็บ ${w}px`, fld.w1.sel.includes('rain') && fld.w1.slots.join() === 'a' && fld.w1.intensity === 'ตกหนัก', JSON.stringify(fld.w1));
  ok(`ช่วงเวลารายงาน 12:00– ตัดคำตอบ 10:15 ออก ${w}px`, !fld.w2.sel.includes('rain') && fld.w2.slots.length === 0 && fld.w2.other === 'ไม่มีรายงานฝนจากหน้างาน', JSON.stringify(fld.w2));
  await page.evaluate(() => { const e = document.querySelector('#sec-weather'); if (e) e.scrollIntoView({ block: 'start' }) });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/weather-${w}.png` });
  const sw2 = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  ok(`หน้ารายงาน ${w}px ไม่เลื่อนแนวนอน`, sw2[0] <= sw2[1], sw2.join('/'));
  // ตั้งค่าวิดเจ็ต + เปลี่ยนสกิน
  await page.evaluate(() => openWidgetSettings());
  await page.click('[data-sk="day"]');
  await page.waitForTimeout(300);
  const sk = await page.evaluate(() => wcfg().skin);
  ok(`เปลี่ยนสกินเป็นกลางแดด ${w}px`, sk === 'day');
  await page.screenshot({ path: `${OUT}/widget-settings-${w}.png`, fullPage: false });
  const msw = await page.evaluate(() => { const m = document.querySelector('#mbody'); return [m.scrollWidth, m.clientWidth] });
  ok(`หน้าตั้งค่าวิดเจ็ต ${w}px ไม่ล้นแนวนอน`, msw[0] <= msw[1] + 1, msw.join('/'));
  for (const sz of ['22', '14']) {
    await page.evaluate(v => { wcfg().size = v; save(); closeModal(); showView('home') }, sz);
    await page.waitForTimeout(200);
    const c = await page.evaluate(() => { const r = document.querySelector('#rcHome .rcw').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] });
    ok(`การ์ดขนาด ${sz} แสดงได้ ${w}px`, c[0] > 100 && c[1] > 60, c.join('×'));
    await page.screenshot({ path: `${OUT}/home-${sz}-${w}.png` });
  }
  ok(`ไม่มี pageerror ${w}px`, errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
console.log(res.join('\n')); console.log(fail ? `ไม่ผ่าน ${fail} ข้อ` : 'ผ่านทั้งหมด');
process.exit(fail ? 1 : 0);
