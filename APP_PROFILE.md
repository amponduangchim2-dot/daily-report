# APP_PROFILE — Daily Report (บันทึกควบคุมงานประจำวัน)

อัปเดตล่าสุด: 1 ธ.ค. 2569 · เวอร์ชัน 1.3.5 (Bedtime project)

## ไฟล์และการ build
- ไฟล์หลัก: `src/daily-report.html` (HTML ไฟล์เดียว)
- สร้าง www: `node scripts/build-www.mjs` → `www/` (APK/EXE) และ `dist/daily-report.html` (เว็บ)
- Android: `npx cap add android` → `node scripts/patch-android.mjs` (สิทธิ์ ความปลอดภัย เลขเวอร์ชัน และวิดเจ็ต Rain Check จาก `android-src/`) → `gradlew assembleRelease`
- Windows: Electron ใน `desktop/` (electron-builder)
- Workflow: `.github/workflows/build-apk.yml` (push ที่ main/master หรือกด Run workflow)
- ทดสอบ: `node scripts/weather-widget-check.mjs file://…/src/daily-report.html /tmp/qa` (ต้องมี playwright-core + Chrome ในเครื่อง)

## ที่เก็บข้อมูล
- IndexedDB `daily-report` → store `kv` → key `app`
- `app` = `{profile, projects, reports, weather, disasters, wxAuto, rainLog, cur}`
  - `weather["วันที่|ตำบล|หมู่"]` สภาพอากาศส่วนกลาง (ไม่มีเลขหมู่ = `"วันที่|ตำบล"`)
  - `wxAuto["วันที่|ตำบล|หมู่"]` ข้อมูลอัตโนมัติ (Open-Meteo รายชั่วโมง + TMD) — v1.3
  - `rainLog[id]` คำตอบ Rain Check `{t,v,d,a,pid,dev,src,lat,lon,acc,noXp}` — v1.3
  - `reports[id].wxAuto = 'web' | 'field'` แหล่งสภาพอากาศอัตโนมัติของรายงาน (ใช้แหล่งเดียว ไม่ผสม · ค่าเก่า `true` = web) — v1.3.5
  - `profile.widget` สกิน ขนาดการ์ด ระบบเกม · `src` แหล่งเริ่มต้น · `from`/`to` ช่วงเวลารายงาน (ชม.) · `sumAt` เวลาสรุป Rain Check (ค่าเริ่มต้น 6/18/17) — v1.3.5
- localStorage: `dr-dev` (รหัสเครื่อง), `dr-tmd` (uid/ukey กรมอุตุฯ เก็บในเครื่องเท่านั้น), `dr-upd-*`, `dr-login-asked`
- ซิงค์ Firestore: `users/{uid}/recs` key `pf`, `p_`, `r_`, `w_`, `d_`, `a_` (wxAuto), `k_` (rainLog) · ภาพ `users/{uid}/imgs`
- ไฟล์สำรอง `.json` = ทั้ง `app` (ไฟล์เก่าไม่มี wxAuto/rainLog ก็นำเข้าได้)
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

## เครือข่ายภายนอก (CSP connect-src)
- Firebase Auth/Firestore, api.github.com (อัปเดต), api.open-meteo.com, data.tmd.go.th (v1.3)

## สถานะ Play
- ยังไม่ขึ้น (อยู่ระหว่างศึกษา) — Open-Meteo ฟรีเฉพาะใช้งานไม่เชิงพาณิชย์ ถ้าขายบน Play ต้องปิดหรือซื้อแพ็กเกจ

## ข้อจำกัดที่รู้
- อ่านข้อมูล TMD WeatherToday แบบไม่ยึดชื่อฟิลด์ — ต้องทดสอบกับ key จริง
- ยังไม่ใช้ TMD NWP (ต้องมี token)
- Electron ปิดสิทธิ์ตำแหน่ง → Rain Check บน PC ไม่นับ XP (ใช้หมู่ของโครงการที่เปิดอยู่)
