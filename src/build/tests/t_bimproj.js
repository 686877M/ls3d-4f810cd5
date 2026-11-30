// BIM Project mode: commands, wizard, MIDP delivery via a published CDE document, dashboard panels, freeze month, monthly report, start card and Missions entry.
// Usage: node tests/t_bimproj.js <chrome-headless-shell path> [screenshot dir]   (page: /tmp/ls_index.html = site/index.test.html)
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2],args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}), shots=process.argv[3]||'/tmp';
const ctx=await b.newContext({viewport:{width:1500,height:900}}); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto('file:///tmp/ls_index.html',{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(()=>{ const out0=out; let rep=null; out=(n,s)=>{ if(/^BIM_monthly_report/.test(n))rep=s; else return out0(n,s); };
 XC.bim_project.run(); const D=bpD(); D.f.app={ap:'Client A',lap:'Contractor B'}; D.stage='detail';
 const d=dcAdd({type:'SUB',subject:'Pump station shop drawings',date:dcToday(),due:dcToday()}); D.midp.push({d:'Shop drawings',team:'MEP',due:dcToday(),ms:'Detailed design',suit:'A1',ref:d.ref});
 D.midp.push({d:'Late item',team:'STR',due:'2000-01-01',ms:'Brief',suit:'A1',ref:'none'});
 const k0=bpKpis(BP.month).midp.v; cdeStep(d,'sent'); cdeStep(d,'recv'); cdeStep(d,'review'); cdeStep(d,'appr','A'); const k1=bpKpis(BP.month);
 BP.tab='dash'; BP.render(); const dashTxt=BP.box.textContent;
 return JSON.stringify({wizOpen:!!document.querySelector('.wx')||!!BP.box,k0,k1:k1.midp.v,cde:k1.cde&&k1.cde.v,lod:k1.lod&&k1.lod.v,rev:!!k1.rev,panels:(dashTxt.match(/not defined|مش متحدد/g)||[]).length,hasOffice:/BIM Office|مكتب الـ BIM/.test(dashTxt),miss:typeof HXM!=='undefined'&&HXM.some(m=>m[0]==='bim'),rep0:0}); })()`));
await pg.screenshot({path:shots+'/bimproj_dash.png'});
const r2=JSON.parse(await E(`(async()=>{ let rep=null; const o0=out; out=(n,s)=>{ if(/^BIM_monthly_report/.test(n))rep=s; else return o0(n,s); }; await bpFreeze(); bpReport(); out=o0; const D=bpD();
 BP.tab='wiz'; D.step=5; BP.render(); const wiz=BP.box.textContent; window.__pjForce=1; pjStart(); const card=!!document.querySelector('#pjStart [data-pj="bim"]'); const st=document.getElementById('pjStart'); if(st)st.remove();
 return JSON.stringify({frozen:!!D.snaps[BP.month],audit:(D.snaps[BP.month]||{}).audit,rep:!!rep&&/BIM monthly report|التقرير الشهري/.test(rep)&&/Shop drawings|Late item/.test(rep),wizLoin:/Target LOD per stage|الـ LOD المستهدف/.test(wiz),card}); })()`));
await pg.screenshot({path:shots+'/bimproj_wizard.png'});
const ok=r.k0==='0 / 2'&&r.k1==='1 / 2'&&r.cde&&r.lod&&r.rev&&r.hasOffice&&r.miss&&r2.frozen&&r2.rep&&r2.wizLoin&&r2.card;
console.log(JSON.stringify(r),JSON.stringify(r2),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
