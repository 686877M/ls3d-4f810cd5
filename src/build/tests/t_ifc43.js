// IFC 4.3 site networks export: pipes + manholes per system, file header, stable GUIDs across two exports.
// Usage: node tests/t_ifc43.js <chrome-headless-shell path> [out.ifc]   then: python3 -c "import ifcopenshell.validate" on the file (see docs).
const {chromium}=require('playwright-core'), fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2]}); const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await pg.evaluate(s=>__lsv.ev(s),`(()=>{ const a=ifc43(), b2x=ifc43(), g=t=>(t.match(/IFCPIPESEGMENT\\('([^']+)'/)||[])[1]; return JSON.stringify({stats:a.stats,text:a.text,same:g(a.text)===g(b2x.text),cmd:!!XC.bim_ifc43}); })()`));
if(process.argv[3])fs.writeFileSync(process.argv[3],r.text);
const s=r.stats.sew||{}, ok=/FILE_SCHEMA\(\('IFC4X3_ADD2'\)\)/.test(r.text)&&s.pipes>0&&s.manholes>0&&/\.SEWAGE\./.test(r.text)&&r.same&&r.cmd;
console.log(JSON.stringify(r.stats),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
