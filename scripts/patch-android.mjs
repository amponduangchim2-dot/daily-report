// ปรับแต่งโปรเจกต์ Android ที่ `npx cap add android` สร้างให้: ความปลอดภัย + สิทธิ์กล้อง + เลขเวอร์ชัน
// เวอร์ชันที่แสดงให้ผู้ใช้ = version.json · versionCode = เลขรอบการ build (เพิ่มขึ้นเรื่อย ๆ เพื่อให้ติดตั้งทับเวอร์ชันเก่าได้)
import fs from 'fs';
const mf='android/app/src/main/AndroidManifest.xml';
let m=fs.readFileSync(mf,'utf8');
if(/android:allowBackup="true"/.test(m)) m=m.replace('android:allowBackup="true"','android:allowBackup="false"');
else if(!/android:allowBackup=/.test(m)) m=m.replace('<application','<application android:allowBackup="false"');
if(!/usesCleartextTraffic/.test(m)) m=m.replace('<application','<application android:usesCleartextTraffic="false"');
if(!/permission.CAMERA/.test(m)) m=m.replace('</manifest>','    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>');
// v1.3: สิทธิ์ตำแหน่ง (Rain Check / ดึงสภาพอากาศตามพิกัดหน้างาน) — ขอเมื่อผู้ใช้กดใช้เท่านั้น
if(!/permission.ACCESS_FINE_LOCATION/.test(m)) m=m.replace('</manifest>','    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n</manifest>');
// v1.3: วิดเจ็ตหน้าจอหลัก Rain Check (2×4 / 2×2 / 1×4) — ปิดได้ด้วย DISABLE_RC_WIDGET=1 ถ้า build มีปัญหา
const RC_ON=process.env.DISABLE_RC_WIDGET!=='1';
if(RC_ON&&!/RainCheckWidget24/.test(m)){
  const rcv=(n,lab)=>'        <receiver android:name=".RainCheckWidget'+n+'" android:exported="false" android:label="'+lab+'">\n'+
    '            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>\n'+
    '            <meta-data android:name="android.appwidget.provider" android:resource="@xml/rc_widget_'+n+'_info" />\n        </receiver>\n';
  m=m.replace('</application>',rcv('24','Rain Check 2×4')+rcv('22','Rain Check 2×2')+rcv('14','Rain Check 1×4')+'    </application>');
}
// v1.4: แจ้งเตือนเวลาสรุป Rain Check (17:00) — ตั้งเวลาใหม่หลังเปิดเครื่อง/อัปเดตแอป
if(RC_ON&&!/RainCheckNotify/.test(m)){
  m=m.replace('</application>','        <receiver android:name=".RainCheckNotify" android:exported="false">\n            <intent-filter><action android:name="android.intent.action.BOOT_COMPLETED" /><action android:name="android.intent.action.MY_PACKAGE_REPLACED" /></intent-filter>\n        </receiver>\n    </application>');
  if(!/POST_NOTIFICATIONS/.test(m)) m=m.replace('</manifest>','    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n</manifest>');
  if(!/RECEIVE_BOOT_COMPLETED/.test(m)) m=m.replace('</manifest>','    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />\n</manifest>');
}
fs.writeFileSync(mf,m);
if(RC_ON){
  const appId=JSON.parse(fs.readFileSync('capacitor.config.json','utf8')).appId;
  const jdir='android/app/src/main/java/'+appId.split('.').join('/');
  fs.mkdirSync(jdir,{recursive:true});
  for(const f of fs.readdirSync('android-src/java')) fs.copyFileSync('android-src/java/'+f, jdir+'/'+f);
  const cp=(src,dst)=>{for(const e of fs.readdirSync(src,{withFileTypes:true})){const a=src+'/'+e.name,b=dst+'/'+e.name;if(e.isDirectory()){fs.mkdirSync(b,{recursive:true});cp(a,b)}else fs.copyFileSync(a,b)}};
  cp('android-src/res','android/app/src/main/res');
  // ฟอนต์ของวิดเจ็ต: IBM Plex Sans Thai (ชุดเดียวกับในแอป)
  fs.mkdirSync('android/app/src/main/res/font',{recursive:true});
  for(const [src,dst] of [['IBMPlexSansThai-Medium.ttf','rc_plex_medium.ttf'],['IBMPlexSansThai-SemiBold.ttf','rc_plex_semibold.ttf']]) fs.copyFileSync('fonts-src/'+src,'android/app/src/main/res/font/'+dst);
  console.log('เพิ่มวิดเจ็ต Rain Check + ปลั๊กอิน RainCheck แล้ว →',jdir);
}else console.log('::warning::ข้ามวิดเจ็ต Rain Check (DISABLE_RC_WIDGET=1)');
const gf='android/app/build.gradle';
let g=fs.readFileSync(gf,'utf8');
const run=process.env.GITHUB_RUN_NUMBER||'1';
let ver=process.env.APP_VERSION||'';
try{ver=ver||JSON.parse(fs.readFileSync('version.json','utf8')).version}catch(e){}
ver=ver||'1.0';
g=g.replace(/versionCode\s+\d+/,'versionCode '+run).replace(/versionName\s+"[^"]*"/,'versionName "'+ver+'"');
fs.writeFileSync(gf,g);
console.log('patched manifest · versionName', ver, '· versionCode', run);
