// S.X Toolspace: point groups, surfaces from groups, cut/fill volumes. node pw/sxt_test.js <test build url>
const pw=require('playwright-core');const CH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
(async()=>{const b=await pw.chromium.launch({executablePath:CH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const c=await b.newContext({viewport:{width:1400,height:850}});
 await c.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-hub','1');localStorage.setItem('xto-test','1');}catch(e){} window.__Q=[]; window.prompt=(m,d)=>window.__Q.length?window.__Q.shift():d; window.confirm=()=>true;});
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{ if(/self-check failed/.test(m.text()))errs.push(m.text()); });
 await p.goto(process.argv[2]);await p.waitForTimeout(10000);
 let ok=0,bad=0;const t=(c,n)=>{c?ok++:bad++;console.log((c?'  ok   ':'  FAIL ')+n);};
 const ev=s=>p.evaluate(s=>window.__lsv.ev(s),s);
 const r=JSON.parse(await ev(`(()=>{ const P=[]; let k=1;
  for(let i=0;i<=10;i++)for(let j=0;j<=10;j++)P.push({id:String(k++),e:1000+i*5,n:2000+j*5,z:100+i*0.2+j*0.1,d:'EG'});   // existing ground: sloping, ids 1-121
  PCX.sv.setPts(P); const run=(id,q)=>{ window.__Q=q.slice(); XC[id].run(); };
  run('sx_pg_new',['EG d=EG']); run('sx_pg_import',['FG','PNEZD','yes','201,2000,1000,101;202,2000,1050,101;203,2050,1050,101;204,2050,1000,101']); svBuild(); const mainN=SV.res.P.length;
  let emptyErr=''; const st0=svParse().length; window.__Q=['BAD','PNEZD','yes','x;y']; XC.sx_pg_import.run(); emptyErr=document.getElementById('xSt')?document.getElementById('xSt').textContent:''; const noBad=!PCX.sv.X().pg.some(g=>g.n==='BAD')&&svParse().length===st0;
  run('sx_pg_new',['SOME ids=1-11']);
  run('sx_surf_new',['EG','EG']); run('sx_surf_new',['FG','FG']);
  run('sx_vol_new',['EG','FG','1, 1']);                 // design: flat platform at 101 over the same 50 x 50 area
  run('sx_vol_new',['EG','101.5','1.25, 1']);
  const x=PCX.sv.X(), v1=x.vol.find(v=>v.c==='FG'), v2=x.vol.find(v=>v.lvl===101.5);
  // reference: all-points survey surface against the same level (prism method, existing code)
  run('sx_pg_new',['ALL d=*']); run('sx_surf_new',['ALL','ALL']); const g=SXT.volume({b:'ALL',lvl:101.5}); const sv=(svBuild(),svVolume(101.5));
  const ribIds=Object.keys(RIBM).filter(id=>RIBM[id].type==='survey'&&['Toolspace','Volumes'].includes(RIBM[id].en)); const nv0=x.vol.length;
  ribIds.forEach(id=>{ window.__Q=['EG','100.7','1, 1']; XC[id].run(); }); const boxOn=SXT.box.isConnected, nv1=x.vol.length; const tree=SXT.box.textContent;
  PCX.sv.setPts(svParse().concat([{id:'999',e:1010,n:2010,z:90,d:'EG'}])); SXT.render(); const stale=/data changed|البيانات اتغيرت/.test(SXT.box.textContent); const fg=x.pg.find(q=>q.n==='FG'), some=svParse().filter(q=>PCX.sv.inGroup(x.pg.find(q2=>q2.n==='SOME'),q)).length;
  
  return JSON.stringify({v1:v1&&v1.res,v2:v2&&v2.res,g,sv:{cut:sv.cut,fill:sv.fill},tree,fgIds:fg&&fg.ids,some,ribIds:ribIds.length,boxOn,nv0,nv1,stale,mainN,noBad,nPts:svParse().length}); })()`));
 // EG z = 100 + 0.04 e' + 0.02 n' over 50 x 50 (e',n' 0..50) ; mean 101.5 ; vs 101: diff mean +0.5 -> net cut 1250 m3
 t(Math.abs(r.v1.net-1250)<1,'EG vs FG platform: net cut '+r.v1.net.toFixed(1)+' m3 (exact 1250), cut '+r.v1.cut.toFixed(1)+', fill '+r.v1.fill.toFixed(1));
 t(Math.abs(r.v1.area-2500)<1,'overlap area '+r.v1.area.toFixed(1)+' m2 (exact 2500)');
 t(Math.abs(r.v2.cut/1.25-r.v2.fill)<1&&r.v2.fill>0,'vs level 101.5: cut factor 1.25 applied (cut '+r.v2.cut.toFixed(1)+', fill '+r.v2.fill.toFixed(1)+')');
 t(Math.abs(r.g.cut-r.sv.cut)<r.sv.cut*0.02+1&&Math.abs(r.g.fill-r.sv.fill)<r.sv.fill*0.02+1,'grid method matches the existing prism volume: '+r.g.cut.toFixed(1)+'/'+r.g.fill.toFixed(1)+' vs '+r.sv.cut.toFixed(1)+'/'+r.sv.fill.toFixed(1));
 t(r.fgIds==='201,202,203,204'&&r.nPts===126,'imported points went into group FG ('+r.fgIds+')');
 t(r.some===11,'point-number range 1-11 selects 11 points');
 t(/Point Groups|مجموعات النقاط/.test(r.tree)&&/FG/.test(r.tree)&&/Volumes|الحجوم/.test(r.tree),'Prospector tree shows point groups, surfaces and volumes');
 t(r.ribIds>=2&&r.boxOn&&r.nv1>r.nv0,'ribbon Toolspace opens the window and Volumes adds a volume ('+r.nv0+' to '+r.nv1+')');
 t(r.mainN===121,'design group FG stays out of the existing-ground survey surface ('+r.mainN+' points)');
 t(r.noBad,'import with no valid rows makes no group and adds no point');
 t(r.stale,'a saved volume is flagged when the points change');
 t(errs.length===0,'no page errors '+errs.slice(0,2).join(' | '));
 console.log('\nsxt: '+ok+' passed, '+bad+' failed');await b.close();})();
