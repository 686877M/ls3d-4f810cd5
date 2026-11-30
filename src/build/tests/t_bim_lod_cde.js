// Computed LOD (BIM health) and CDE suitability / C-revision on publish.
// Usage: node tests/t_bim_lod_cde.js <chrome-headless-shell path>   (page: /tmp/ls_index.html = site/index.test.html)
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2],args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:{width:1500,height:860}}); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto('file:///tmp/ls_index.html',{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(()=>{ const x=getItems()[0], o=DATA.items[x.code]=DATA.items[x.code]||{}; const keep=JSON.stringify(o);
 o.cls=''; const noCls=bimLod(getItems()[0]); o.cls='Ss_50_30_04'; const withCls=bimLod(getItems()[0]); o.asb=true; const withAsb=bimLod(getItems()[0]);
 const fmt=[bimClsOk('Ss_50_30_04'),bimClsOk('23-13 11 00'),!bimClsOk('hello')]; DATA.items[x.code]=JSON.parse(keep); bimPanel();
 const d=dcAdd({type:'SUB',subject:'test',date:dcToday()}); const s0=[d.suit,d.rev]; cdeStep(d,'sent'); const s1=[d.suit,d.rev]; cdeStep(d,'recv'); cdeStep(d,'review'); cdeStep(d,'appr','A'); const s2=[d.suit,d.rev];
 return JSON.stringify({noCls,withCls,withAsb,fmt,s0,s1,s2,panel:!!($("p-bim")||{textContent:""}).textContent.match(/declared vs computed|المعلن مقابل المحسوب/)}); })()`));
const ok=r.noCls==='—'&&r.withCls!=='—'&&r.fmt.every(Boolean)&&r.s0.join()==='S0,P01'&&r.s1.join()==='S1,P01'&&r.s2.join()==='A1,C01'&&r.panel;
console.log(JSON.stringify(r),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
