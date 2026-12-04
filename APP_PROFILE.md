# APP_PROFILE — Daily Report (บันทึกควบคุมงานประจำวัน)

อัปเดตล่าสุด: 1 ธ.ค. 2569 · เวอร์ชัน 1.6.0 (Bedtime project)

## ไฟล์และการ build
- ไฟล์หลัก: `src/daily-report.html` (HTML ไฟล์เดียว)
- สร้าง www: `node scripts/build-www.mjs` → `www/` (APK/EXE) และ `dist/daily-report.html` (เว็บ)
- Android: `npx cap add android` → `node scripts/patch-android.mjs` (สิทธิ์ ความปลอดภัย เลขเวอร์ชัน และวิดเจ็ต Rain Check จาก `android-src/`) → `gradlew assembleRelease`
- Windows: Electron ใน `desktop/` (electron-builder)
- Workflow: `.github/workflows/build-apk.yml` (push ที่ main/master หรือกด Run workflow)
- ทดสอบ: `node scripts/weather-widget-check.mjs file://…/src/daily-report.html /tmp/qa` และ `node scripts/v14-check.mjs file://…/src/daily-report.html /tmp/qa` (ต้องมี playwright-core + Chrome ในเครื่อง)
- หน้าเว็บลบบัญชี: `src/delete-account.html` → build เป็น `dist/delete-account.html` (ฝังค่า Firebase ชุดเดียวกัน) ใช้เป็นลิงก์ “ขอลบข้อมูล” ใน Play

## ที่เก็บข้อมูล
- IndexedDB `daily-report` → store `kv` → key `app`
- `app` = `{profile, projects, reports, weather, disasters, wxAuto, rainLog, trash, cur}`
  - `weather["วันที่|ตำบล|หมู่"]` สภาพอากาศส่วนกลาง (ไม่มีเลขหมู่ = `"วันที่|ตำบล"`)
  - `wxAuto["วันที่|ตำบล|หมู่"]` ข้อมูลอัตโนมัติ (Open-Meteo รายชั่วโมง + TMD) — v1.3
  - `rainLog[id]` คำตอบ Rain Check `{t,v,d,a,pid,dev,src,lat,lon,acc,noXp}` — v1.3
  - `reports[id].wxAuto = 'web' | 'field'` แหล่งสภาพอากาศอัตโนมัติของรายงาน (ใช้แหล่งเดียว ไม่ผสม · ค่าเก่า `true` = web) — v1.3.5
  - `trash[id]` ถังขยะ `{id,rid,r,at,why:'deleted'|'replaced'|'conflict',who}` เก็บ 30 วันแล้วลบเองตอนเปิดแอป — v1.4
  - `reports[id].lock = {t,by}` รายงานที่ล็อกหลังลงนาม+ส่งออก PDF (ห้ามระบบอัตโนมัติแก้ · `wxKey` คืน '' ) · `reports[id].hist[]` ประวัติ `{t,act:'pdf'|'lock'|'unlock'|'restore'|'conflict',note,by}` สูงสุด 60 รายการ — v1.4
  - `profile.widget` สกิน ขนาดการ์ด ระบบเกม · `src` แหล่งเริ่มต้น · `from`/`to` ช่วงเวลารายงาน (ชม.) · `sumAt` เวลาสรุป Rain Check (ค่าเริ่มต้น 6/18/17) — v1.3.5 · `gps` เก็บพิกัดตอนตอบ · `notify` แจ้งเตือนเวลาสรุป (Android) — v1.4
- localStorage: `dr-dev` (รหัสเครื่อง), `dr-tmd` (uid/ukey กรมอุตุฯ เก็บในเครื่องเท่านั้น), `dr-upd-*`, `dr-login-asked`
- ซิงค์ Firestore: `users/{uid}/recs` key `pf`, `p_`, `r_`, `w_`, `d_`, `a_` (wxAuto), `k_` (rainLog), `x_` (trash) · ภาพ `users/{uid}/imgs`
- ไฟล์สำรอง `.json` = ทั้ง `app` (ไฟล์เก่าไม่มี wxAuto/rainLog/trash ก็นำเข้าได้ · นำเข้าทับรายงานเดิม → ฉบับเดิมเข้าถังขยะ)
- ซิงค์ชนกัน (รายงานเดียวกันแก้สองเครื่อง): ฉบับที่แพ้เก็บเป็น `trash` why=conflict แล้วแจ้งเตือน — v1.4
- Android SharedPreferences `rain_check_widget` (คิวคำตอบจากวิดเจ็ต + state)

## แพลตฟอร์ม
- HTML (Chrome) · APK (Capacitor 6, appId `th.ac.nstru.dailyreport`) · EXE (Electron)
- targetSdk: ตามค่าเริ่มต้นของ Capacitor 6 (ตรวจอีกครั้งก่อนขึ้น Play)
- วิดเจ็ต Rain Check มีเฉพาะ APK · ฟอนต์ IBM Plex Sans Thai (คัดลอกจาก `fonts-src/` เป็น `res/font/rc_plex_*.ttf`) · **ห้ามใส่ android:fontFamily ใน layout วิดเจ็ต (ขึ้น Can't load widget)** ข้อความวาดเป็นภาพใน `RainCheckText.java` แล้ววางใน ImageView ให้ย่อพอดีช่อง · ปิดได้ด้วย env `DISABLE_RC_WIDGET=1` ในขั้น Patch Android

## เวอร์ชัน
- `version.json` → `version` (เช่น 1.3) + `notes`
- versionCode = เลขรอบ build ของ GitHub Actions

## ฟอนต์ / PDF
- IBM Plex Sans Thai (หน้าจอ) · Sarabun (ราชการ) ฝังในแอป
- PDF แบบการ์ด (A4 แนวตั้ง) · PDF แบบตาราง “เวอร์ชั่นคลาสสิค” (แนวนอน)
- v1.4.1: `profile.autoLock` (ค่าเริ่มต้นล็อก) · `profile.lockSeen` (อธิบายการล็อกแล้ว) · ตั้งค่า “วิธีสร้าง PDF” ซ่อนเมื่อ APP_PLATFORM=android
- v1.4: ทุกครั้งเปิด `pdfPreview()` (ตัวอย่างทุกหน้า + `pdfChecks()` ตรวจความครบ + ล็อกหลังบันทึก) ก่อน `savePages` · Android ใช้ jsPDF เสมอ (ไม่ใช้ window.print) · JPEG 0.88
- PDF แบบภาพค้นหาข้อความไม่ได้ · ต้องการข้อความ: ตั้งค่า › วิธีสร้าง PDF › พิมพ์ผ่านเบราว์เซอร์ (PC เท่านั้น)

## เครือข่ายภายนอก (CSP connect-src)
- Firebase Auth/Firestore, api.github.com (อัปเดต), api.open-meteo.com, data.tmd.go.th (v1.3)

## สถานะ Play
- ยังไม่ขึ้น (อยู่ระหว่างศึกษา) — มีแล้ว: ลบบัญชีในแอป + หน้าเว็บลบบัญชี, หน้าความเป็นส่วนตัวในแอป · ยังต้องทำ: นโยบายความเป็นส่วนตัวบนเว็บ (URL), Data safety, จำกัด API key/App Check/งบเตือน ใน Firebase Console
- Open-Meteo ฟรีเฉพาะใช้งานไม่เชิงพาณิชย์ ถ้าขายบน Play ต้องปิดหรือซื้อแพ็กเกจ

## ข้อจำกัดที่รู้
- วิดเจ็ตรีเฟรชด้วย AlarmManager.setWindow (RTC, หน้าต่าง 60 วิ) ตอนขึ้นรอบใหม่ — ไม่ใช้ exact alarm จึงไม่ต้องขอสิทธิ์ · เครื่องหลับ = อัปเดตตอนเปิดจอ · บางยี่ห้อที่ฆ่าแอปเบื้องหลังอาจเลื่อน (แตะวิดเจ็ตเพื่อรีเฟรชได้)
- อ่านข้อมูล TMD WeatherToday แบบไม่ยึดชื่อฟิลด์ — ต้องทดสอบกับ key จริง
- ยังไม่ใช้ TMD NWP (ต้องมี token)
- แจ้งเตือน 17:00 (`RainCheckNotify`) ใช้ setWindow RTC_WAKEUP หน้าต่าง 5 นาที · Android 13+ ต้องอนุญาตการแจ้งเตือน (ขอเมื่อเปิดสวิตช์) · สรุปจริงเกิดตอนเปิดแอป
- ล็อกรายงาน: ใช้ `inert` ที่ `#form` — ปุ่มลัดนอกฟอร์ม (ถ้ามี) ยังแก้ข้อมูลได้ ต้องเพิ่มการตรวจถ้าพบ
- Electron ปิดสิทธิ์ตำแหน่ง → Rain Check บน PC ไม่นับ XP (ใช้หมู่ของโครงการที่เปิดอยู่)

## หลักการออกแบบหน้าจอ (ผู้ใช้กำหนด)
- คงหน้าตาเดิม: ทุกปุ่ม/หัวข้อมีไอคอนกำกับ ไม่เพิ่มหน้าใหม่ ไม่ย้ายเมนู · แก้ให้ง่ายขึ้นด้วยการรวม/ตัดของซ้ำในที่เดิม (ผู้ใช้ปฏิเสธแบบที่แยกหน้า/พับหัวข้อ/จัดตั้งค่าใหม่ ใน v1.4.1)
- สภาพอากาศในรายงาน: ปุ่มเดียว 3 แบบ `#wxaSrc` data-v '' | field | web = `r.wxAuto` (ไม่มี / 'field' / 'web')

## Motion (v1.5)
- CSS ท้ายไฟล์ “v1.5 Motion”: `--m-fast` .1s (กดยุบ scale .96) · `--m-base` .24s (หน้าต่าง/จาง) · ทุกอย่าง ≤0.3s ยกเว้นไฮไลต์ 1.2s ครั้งเดียว
- ตัวช่วย: `motionOn()` · `applyMotion()` (html.nomotion) · `mFlash(el)` · `mOut(el,cb,ms)` · `closeModal` ปิดแบบหน่วง 180ms ใช้ `mTok` กันเปิดใหม่ทันทีแล้วหาย
- ปิดได้: `profile.motion=false` (ตั้งค่า › การเคลื่อนไหว) และ `prefers-reduced-motion` · หน้าตัวอย่าง PDF ที่กำลังปิดจะลบ id ภายในทันที (กันซ้ำกับอันใหม่)
- วิดเจ็ตหน้าจอ Android ไม่มีแอนิเมชัน (RemoteViews จำกัด)
- v1.5.1: ระหว่าง `pdfPreview` ตั้ง host หน้ากระดาษเป็น `position:fixed` (ไม่ให้หน้ากว้าง 794/1123px ดันความกว้างจอ WebView) แล้วคืนค่าก่อนสร้าง PDF · ทดสอบด้วย isMobile ใน v14-check
- เวลาอัปโหลดขึ้น GitHub: เข้าโฟลเดอร์ปลายทางก่อนกด Upload (เคยอัปโหลด build-www.mjs ผิดไปไว้ชั้นนอก)
- v1.5.1: `RainCheckNotify` (BOOT_COMPLETED / MY_PACKAGE_REPLACED) เรียก `RainCheckWidget.updateAll` + `scheduleNext` ด้วย · พบว่า RainCheckWidget.java ของ v1.3.6 ไม่เคยถูก commit จนถึง v1.5.0 — ก่อนออกเวอร์ชันให้ clone repo แล้ว cmp ทุกไฟล์กับชุดที่ส่ง

## v1.6 ฟอนต์ + motion
- ฟอนต์: `--font-h` = Anuphan (หัวเรื่อง h1–h4, #mt, .hero-h, .hs-num, .tile b ฯลฯ) — ยกเว้นในหน้ากระดาษ PDF (.sheets/.pg/.cpg/.pvpg) · ไฟล์ fonts-src/Anuphan-{Regular,Medium,SemiBold,Bold}.ttf (OFL) · build-www คัดลอกเป็น www/fonts/anuphan-*.ttf
- motion: `--m-ease` cubic-bezier(.22,1,.36,1) · `--m-spring` (.34,1.56,.64,1) สำหรับปล่อยปุ่ม · หน้าต่าง .38s + เนื้อหาทยอย (class `m-enter` 700ms) · การ์ดหน้าแรกทยอย (#home.m-enter)
- ผู้ใช้ทดลองแล้ว **ไม่เอา** โทน Pantone Classic Blue/Ice Water และธีมสว่างพื้นครีม (2026-12-04) — ชุดทดลองเก็บไว้ที่ /tmp เท่านั้น ไม่อยู่ใน repo
