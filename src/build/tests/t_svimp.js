// Total-station readers (Leica GSI, Sokkia SDR, Trimble JobXML) + CDE audit chain after trim.
// Usage: node tests/t_svimp.js <chrome-headless-shell path>   (page: /tmp/ls_index.html = site/index.test.html)
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2]});
const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(async()=>{
 const gsi='*110001+0000000000000P01 81..00+0000000000500123 82..00+0000000003200456 83..00+0000000000012345 71....+00000000000000MH\\n*110002+0000000000000P02 81..06+0000000005001234 82..06+0000000032004567 83..06-0000000000001000\\n*110003+0000000000000P03 21.324+0000000009000000 31..00+0000000000012345\\n';
 const g=rcGsi(gsi);
 const sdr='00NMSDR33 V04-04.02\\n08KI   1  1000.000  2000.000    10.500MH1\\n08KI   2  1010.250  2005.750          \\n09F1   1   2    12.345   90.0000   45.0000\\n';
 const s=rcSdr(sdr);
 const jx='<?xml version="1.0"?><JOBFile><FieldBook><PointRecord><Name>A1</Name><Code>CP</Code><Grid><North>3200.5</North><East>500.25</East><Elevation>12.75</Elevation></Grid></PointRecord><PointRecord><Name>A2</Name><Deleted>true</Deleted><Grid><North>1</North><East>2</East><Elevation>3</Elevation></Grid></PointRecord><PointRecord><Name>A3</Name><ComputedGrid><North>3210</North><East>510</East><Elevation></Elevation></ComputedGrid></PointRecord></FieldBook></JOBFile>';
 const j=rcJobXml(jx);
 const before=RC.data.pts.length; const imp=rcImportText('job.jxl',jx); const added=RC.data.pts.length-before;
 /* audit: simulate trim then verify */
 CDEA.log=[]; CDEA.prev='0'; CDEA.base='0'; const d={ref:'T-1',rev:'P01'}; for(let i=0;i<5;i++)cdeAudit(d,'x'+i,'a','b'); await CDEA.q;
 const v0=await cdeVerify(); CDEA.base=CDEA.log.shift().h; const v1=await cdeVerify(); CDEA.base='0'; const v2=await cdeVerify();
 return JSON.stringify({g:g.pts,graw:g.raw,s:s.pts,sraw:s.raw,j:j.pts,jdel:j.deleted,impKind:imp.kind,added,v0,v1,v2});})()`));
const near=(a,b)=>Math.abs(a-b)<1e-6;
const ok= r.g.length===2 && r.g[0].id==='P01' && near(r.g[0].e,500.123) && near(r.g[0].n,3200.456) && near(r.g[0].z,12.345) && r.g[0].d==='MH'
 && near(r.g[1].e,500.1234) && near(r.g[1].z,-0.1) && r.graw===1
 && r.s.length===2 && r.s[0].id==='1' && near(r.s[0].n,1000) && near(r.s[0].e,2000) && near(r.s[0].z,10.5) && r.s[1].z===null && r.sraw===1
 && r.j.length===2 && r.j[0].id==='A1' && near(r.j[0].n,3200.5) && r.j[0].d==='CP' && r.j[1].z===null && r.jdel===1
 && r.impKind==='Trimble JobXML' && r.added===2 && r.v0===true && r.v1===true && r.v2===false;
console.log(JSON.stringify(r),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
