// AI desk: graph built from existing stores; baseline; quantity change -> proposal with diff; validators; approve -> letter + audit with provenance.
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2]}); const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(async()=>{ DATA.pg=null; const G=pgGraph(); pgFreeze(); const none=pgRun();
 const it=getItems().find(x=>+x.qty>0); DC.tender=DC.tender||{rates:{}}; DC.tender.rates=DC.tender.rates||{}; DC.tender.rates[it.code]=100; DC.ipc=DC.ipc||{cur:{},prev:{}}; DC.ipc.cur[it.code]=40;
 pgD().base.qty[it.code]=+it.qty-2; const p=pgRun(), again=pgRun(); const v0=pgValidate(p);
 const bad=pgPropose({kind:'x',title:'bad',diff:[{path:'DATA.items',from:1,to:2}]}); const rb=pgDecide(bad.id,true);
 const n0=DC.docs.length, a0=CDEA.log.length; const res=pgDecide(p.id,true); await CDEA.q; const doc=DC.docs.find(d=>d.ref===res.doc); const last=CDEA.log[CDEA.log.length-1];
 bpOpen('ai'); const txt=BP.box.textContent; const after=pgImpact().length;
 DC.ipc.prev=DC.ipc.prev||{}; DC.ipc.prev[it.code]=10; const q=+it.qty; const pp=pgProgress(it.code,q/2,'flight 2026-11-30 WebODM'), nosrc=pgProgress(it.code,q/4,''); const vns=pgValidate(nosrc); const pa=pgDecide(pp.id,true); const ipcNow=DC.ipc.cur[it.code];
 return JSON.stringify({counts:G.count,edges:G.edges.length,none:none===null,rows:p.rows,same:again&&again.id===p.id,v0,rb,res,prov:doc&&doc.prov,letter:/quantity|كميات/.test(doc&&doc.body||''),audit:CDEA.log.length-a0,last:last&&last.to,ver:await cdeVerify(),after,tab:/AI desk|مكتب الـ AI/.test(txt),cmd:!!XC.ai_desk,pp:pp.diff,vns,pa,ipcNow}); })()`));
const row=(r.rows||[])[0]||{};
const ok=r.ipcNow===50&&r.pa.ok&&r.vns.some(x=>/source/.test(x))&&r.pp[0].from===40&&r.counts.item>0&&r.counts.element>0&&r.edges>0&&r.none&&Math.abs(row.dq-2)<1e-9&&Math.abs(row.damt-200)<1e-6&&row.ipcPct===40&&r.same&&r.v0.length===0&&!!r.rb.err&&r.res.ok&&r.prov&&r.prov.src==='rule'&&r.letter&&r.audit>=1&&/rule\/TOX-impact/.test(r.last)&&r.ver&&r.after===0&&r.tab&&r.cmd;
console.log(JSON.stringify(r).slice(0,900),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
