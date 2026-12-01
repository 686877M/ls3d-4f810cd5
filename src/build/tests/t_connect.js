// Connectors: weather (Open-Meteo mocked: no network in tests), ERP CSV reconcile against the IPC.
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2]}); const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
await ctx.route('**/api.open-meteo.com/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({daily:{time:['2026-12-01'],temperature_2m_max:[24.1],temperature_2m_min:[12.3],precipitation_sum:[0.4],wind_speed_10m_max:[18]}})}));
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(async()=>{ GM.lat=30.05; GM.lon=31.25; const w=await cnWeather(new Date(Date.now()+864e5).toISOString().slice(0,10));
 const C=dcIpcCalc(); const it=getItems()[0]; DC.tender.rates[it.code]=100; DC.ipc.cur[it.code]=50; const C2=dcIpcCalc(), row=C2.rows.find(x=>x.code===it.code);
 const R=cnReconcile(cnCsv('code,amount\\n'+it.code+','+row.tq.toFixed(2)+'\\nZ99,10\\n')), R2=cnReconcile(cnCsv('code;amount\\n'+it.code+';'+(row.tq+500).toFixed(2)+'\\n'));
 bpOpen('conn'); const txt=BP.box.textContent; return JSON.stringify({w,tq:row.tq,r1:R.rows.map(x=>x.code+':'+x.flag),r2:R2.rows.map(x=>x.code+':'+x.flag),tab:/Weather|الطقس/.test(txt),cmd:!!XC.connectors}); })()`));
const ok=r.w.tmax===24.1&&/not measured on site/.test(r.w.note)&&r.tq>0&&r.r1.some(x=>/:ok$/.test(x))&&r.r1.includes('Z99:not in BOQ')&&r.r2.some(x=>/:differs$/.test(x))&&r.tab&&r.cmd;
console.log(JSON.stringify(r).slice(0,700),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
