// Field capture: record saved offline, IR created with provenance; NMEA GGA/GST parse; stored GNSS point gets metadata (RTK method, 95% accuracy).
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2]}); const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(()=>{ DATA.field=null; const ob=fdAdd({kind:'IR',note:'Rebar check wall W1',pos:{lat:30.1,lon:31.2,acc:6},qr:'EL:C01'}); const ref=fdToDoc(ob), d=DC.docs.find(x=>x.ref===ref);
 const g=fdGga('$GNGGA,123519,3006.1234,N,03112.5678,E,4,18,0.7,1172.35,M,15.2,M,1.0,0000*4F'), s=fdGst('$GNGST,123519,0.8,0.010,0.008,45,0.012,0.009,0.020*5A');
 RC.crs.mode='utm'; RC.crs.zone=36; RC.crs.north=true; FD.gn.last=Object.assign({},g,s); const p=fdGnssStore('CP1');
 bpOpen('fld'); const txt=BP.box.textContent;
 return JSON.stringify({type:ob.type,ref,prov:d&&d.prov,body:d&&d.body,g,s,p:p&&{id:p.id,e:p.e,cm:p.cm},tab:/Field capture|تسجيل الموقع/.test(txt)&&/Web Serial/.test(txt),cmd:!!XC.field_capture}); })()`));
const ok=r.type==='note.add'&&/IR/.test(r.ref)&&r.prov&&r.prov.obs&&/not for setting-out/.test(r.body)&&/QR: EL:C01/.test(r.body)
 &&r.g.fix===4&&Math.abs(r.g.lat-(30+6.1234/60))<1e-9&&r.g.sats===18&&r.s.sLat===0.012&&r.p&&r.p.cm.method==='RTK'&&Math.abs(r.p.cm.acc_h-0.024)<1e-9&&r.p.cm.crs===32636&&isFinite(r.p.e)&&r.tab&&r.cmd;
console.log(JSON.stringify(r).slice(0,900),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
