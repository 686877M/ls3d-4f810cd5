// Stable IFC GlobalIds: two exports of the same project give the same ids, all ids are unique and well-formed,
// and a different project gets different ids. Usage: node tests/t_ifc_guid.js <chrome-headless-shell path> (page: /tmp/ls_index.html)
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2],args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:{width:1500,height:860}}); await ctx.addInitScript(()=>{try{localStorage.removeItem('xto-rv');localStorage.removeItem('xto-tabs');sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto('file:///tmp/ls_index.html',{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
await E("wtNew('model')"); await pg.waitForTimeout(1500);
const r=JSON.parse(await E(`(()=>{ RV.els.push({id:rvId(),k:'wall',a:[20,0],b:[28,0],h:3,t:.2,lv:0}); rvChanged();
 const ids=s=>[...s.matchAll(/=IFC[A-Z0-9]+\\('([^']{22})'/g)].map(m=>m[1]);
 const a=ids(ifc()), b2=ids(ifc()); const keep=DATA.proj;
 DATA.proj={name:'Project A'}; const p1=ids(ifc()); const uid=DATA.proj.uid; DATA.proj.name='Project A renamed'; const p2=ids(ifc());
 DATA.proj={name:'Project B'}; const c=ids(ifc()); if(keep===undefined)delete DATA.proj; else DATA.proj=keep;
 return JSON.stringify({n:a.length,same:JSON.stringify(a)===JSON.stringify(b2),uniq:new Set(a).size===a.length,
  fmt:a.every(g=>/^[0-3][0-9A-Za-z_$]{21}$/.test(g)),uidSet:!!uid,renameKeeps:JSON.stringify(p1)===JSON.stringify(p2),other:p1.every(g=>!c.includes(g))}); })()`));
const ok=r.n>13&&r.same&&r.uniq&&r.fmt&&r.uidSet&&r.renameKeeps&&r.other; console.log(JSON.stringify(r),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL');
await b.close(); process.exit(ok&&!er.length?0:1);})();
