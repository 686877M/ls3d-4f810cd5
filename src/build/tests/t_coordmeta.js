// Coordinate metadata stamped on imported points; setting-out gate blocks until frame is described; CSV export.
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2]}); const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(()=>{ RC.data.pts=[]; DATA.survey=null; RC.crs.mode='utm'; RC.crs.zone=36; RC.crs.north=true;
 rcImportText('a.gsi','*110001+0000000000000P01 81..00+0000000000500123 82..00+0000000003200456 83..00+0000000000012345\\n');
 const p=RC.data.pts[0], cm0=JSON.parse(JSON.stringify(p.cm)), g0=cmGate();
 Object.assign(cmD(),{vdatum:'EGM2008',geoid:'EGM2008 2.5',instr:'TS16 #123',cal:'CAL-2026-01',acc_h:'0.01',acc_v:'0.02',epoch:'2026.9'}); cmApplyAll(); const g1=cmGate(), csv=cmCsv();
 RC.crs.zone=0; cmApplyAll(); const g2=cmGate(); BP.tab='svy'; try{ bpOpen('svy'); }catch(e){} const txt=BP.box?BP.box.textContent:'';
 return JSON.stringify({cm:cm0,g0:{ok:g0.ok,miss:Object.keys(g0.miss)},g1:{ok:g1.ok,miss:Object.keys(g1.miss)},g2:{ok:g2.ok,miss:Object.keys(g2.miss)},csvHead:csv.split('\\n')[0],csvRow:csv.split('\\n')[1],tab:/BLOCKED|مقفولة|OPEN|مفتوحة/.test(txt),cmd:!!XC.svy_meta}); })()`));
const ok= r.cm.crs===32636 && r.cm.method==='TS' && r.cm.axes==='ENU' && !r.g0.ok && r.g0.miss.includes('instr') && r.g0.miss.includes('vdatum')
 && r.g1.ok && r.g1.miss.length===0 && /EGM2008/.test(r.csvRow) && /instr,cal,method/.test(r.csvHead) && !r.g2.ok && r.g2.miss.includes('crs') && r.tab && r.cmd;
console.log(JSON.stringify(r),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
