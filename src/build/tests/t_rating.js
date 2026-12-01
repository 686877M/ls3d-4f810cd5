// Sustainability tab: credit tracker evidence state, pump energy math, embodied carbon library totals, my-data export.
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2]}); const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(()=>{ const R=rtD(); const d=dcAdd({type:'SUB',subject:'Energy report'}); R.credits=[{id:'E1',t:'Energy',pts:'5',ref:d.ref,st:'ready'}];
 const e0=rtEvidence(R.credits[0]); cdeStep(d,'sent'); cdeStep(d,'recv'); cdeStep(d,'review'); cdeStep(d,'appr','A'); const e1=rtEvidence(R.credits[0]);
 const p=rtPump({q:100,h:20,ep:75,em:90,hrs:10,days:365,gf:0.5,tar:1});
 const it=getItems().find(x=>x.mat&&x.mat[0]&&(+x.qty>0)); R.lib=[{mat:String(it.mat[0]).slice(0,6),unit:it.unit,f:'100',src:'test',date:'2026-11-30'}]; const c=rtCarbon();
 let got=null; const o0=out; out=(n,s)=>{ got=[n,s]; }; const n=rtExportMine(); out=o0; bpOpen('sus'); const txt=BP.box.textContent;
 return JSON.stringify({e0,e1,p,c:{n:c.rows.length,tot:c.tot,first:c.rows[0]},exp:[n,got&&got[0],got&&/xto-/.test(got[1])],tab:/Rating credits|متتبع نقاط/.test(txt)&&/My data|بياناتي/.test(txt),cmd:!!(XC.cert_tracker&&XC.my_data)}); })()`));
const kW=1000*9.81*0.1*20/(0.75*0.9)/1000;
const ok=!/✓/.test(r.e0)&&/✓/.test(r.e1)&&Math.abs(r.p.kW-kW)<1e-6&&Math.abs(r.p.kWh-kW*3650)<1e-3&&Math.abs(r.p.tCO2-kW*3650*0.5/1000)<1e-6&&r.c.n>0&&Math.abs(r.c.first.kg-r.c.first.qty*100)<1e-6&&r.exp[0]>0&&/TOX_my_data/.test(r.exp[1])&&r.exp[2]&&r.tab&&r.cmd;
console.log(JSON.stringify(r).slice(0,700),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
