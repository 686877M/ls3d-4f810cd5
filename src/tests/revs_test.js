// Site revisions, change list and clash report: node pw/revs_test.js file://.../site/index.test.html  (data/site_revA.js next to the page)
const pw=require('playwright-core');const CH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
(async()=>{const b=await pw.chromium.launch({executablePath:CH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files']});const c=await b.newContext({viewport:{width:1400,height:850},acceptDownloads:true});
 await c.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-hub','1');localStorage.setItem('xto-test','1');}catch(e){}});
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(process.argv[2],{timeout:180000});await p.waitForTimeout(9000);
 const ev=s=>p.evaluate(x=>window.__lsv.ev(x),s);
 let ok=0,bad=0;const t=(c,n)=>{c?ok++:bad++;console.log((c?'  ok   ':'  FAIL ')+n);};
 // default revision B, badge in the pane and the status bar, Rev A not loaded yet
 const s0=JSON.parse(await ev(`JSON.stringify({cur:SRV.cur,badge:(document.querySelector('#p-site .rvbadge')||{}).textContent,st:(document.querySelector('#xSt .rvb')||{}).textContent,a:!!window.TOX_REV_A,scripts:[...document.scripts].filter(s=>/site_revA/.test(s.src)).length,diff:rvDiff().length,sps:SPS.length,storm:NETS.storm.pipes.length})`));
 console.log(JSON.stringify(s0));
 t(s0.cur==='B'&&/Rev B/.test(s0.badge)&&/Rev B/.test(s0.st),'Rev B is open by default, badge in the site pane and the status bar');
 t(!s0.a&&s0.scripts===0,'Rev A data is not loaded until it is picked');
 // change list
 const d=JSON.parse(await ev(`(()=>{ const box=document.querySelector('#p-site .rvdiff'); box.open=true; box.dispatchEvent(new Event('toggle')); const R=rvDiff(), cats=[...new Set(R.map(r=>r[0]))]; return JSON.stringify({n:R.length,rows:box.querySelectorAll('tbody tr').length,cats,tank:R.some(r=>r[0]==='Tanks'&&/-6.4/.test(r[3])),culv:R.filter(r=>r[0]==='Culverts').length,csv:srvCsv(RVH,R).split('\\r\\n').length}); })()`));
 console.log(JSON.stringify(d));
 t(d.n>0&&d.rows===d.n&&d.csv===d.n+1,'change list: table and CSV carry every row ('+d.n+')');
 t(['Buildings','Tanks','Storm pipes','Storm nodes','Culverts','Base map layers'].every(c=>d.cats.includes(c))&&d.tank&&d.culv===13,'change list covers buildings, tanks (level -6.4), networks, 13 culverts and layers');
 // clash report
 const k=JSON.parse(await ev(`(()=>{ const box=document.querySelector('#p-site .clx'); box.open=true; box.dispatchEvent(new Event('toggle')); const R=CLX.rows, by={}; R.forEach(r=>{ by[r[1]+' / '+r[7]]=(by[r[1]+' / '+r[7]]||0)+1; });
   const bad=R.filter(r=>r.length!==11||!/^[A-Z]+-\\d+$/.test(r[6])||!r[10]).length; const r0=R.find(r=>/crossing/.test(r[1])&&r[7]!=='Level missing')||R[0]; clxFrame(r0);
   return JSON.stringify({n:R.length,by,bad,rows:box.querySelectorAll('tbody tr').length,items:[...new Set(R.map(r=>r[1]))],pre:/PRELIMINARY|مبدئي/.test((box.querySelector('.clxpre')||{}).textContent),csv0:clxCsv(R).split('\\r\\n')[0],sbc:R.filter(r=>/SBC 701|SBC 801/.test(r[9])).length,data:R.filter(r=>r[1]==='Data issue').length,tgt:controls.target.toArray().map(v=>+v.toFixed(1)),at:[r0[4],r0[5]],mk:CLX.mk&&CLX.mk.visible}); })()`));
 console.log(JSON.stringify(k));
 t(k.n>0&&k.rows===k.n&&k.bad===0,'clash table: every row has 11 columns, a plan code and a fix ('+k.n+')');
 t(k.items.some(i=>/^MEP x MEP/.test(i))&&k.items.some(i=>/^MEP x architecture/.test(i))&&k.items.some(i=>/^MEP x structure/.test(i))&&k.data>0,'checks cover MEP x MEP, MEP x architecture, MEP x structure and network data issues');
 t(k.pre&&/PRELIMINARY/.test(k.csv0)&&k.sbc>0,'report marked preliminary (table and CSV); required values cite SBC clauses ('+k.sbc+' rows)');
 t(Math.abs(k.tgt[0]-k.at[0])<.1&&Math.abs(k.tgt[2]-k.at[1])<.1&&k.mk,'clicking a clash frames it in 3D with a marker');
 // a crossing computed by hand: two pipes 0.10 m apart vertically must be a clearance clash
 const u=await ev(`(()=>{ const sv=NETS.sew, st=NETS.storm; const a=[ 'TA','x','y',200,1150,1150,20,[0,-5000,20,-5000],'C',200,0], b2=['TB','x','y',300,1150.30,1150.30,20,[10,-5010,10,-4990],'C',300,0]; sv.pipes.push(a); st.pipes.push(b2); const R=clxRun(); sv.pipes.pop(); st.pipes.pop(); const r=R.find(r=>/crossing/.test(r[1])&&(r[2].endsWith('TA')||r[3].endsWith('TA'))); return r?r[7]+' '+r[8]:'none'; })()`);
 console.log(u); t(/Clearance 0\.10 m/.test(u),'vertical clearance from inverts and diameters (0.10 m < 0.30 m)');
 // switch to Rev A and back
 const a=JSON.parse(await ev(`(async()=>{ await rvSet('A'); const r={cur:SRV.cur,badge:document.querySelector('#p-site .rvbadge').textContent,st:document.querySelector('#xSt .rvb').textContent,storm:NETS.storm.pipes.length,datum:NETS.datum,rev:!!MSITE.rev,culv:SPS.filter(s=>s[11]==='culv').length,built:SP.built,mly:!!document.querySelector('#p-site details')};
   const box=document.querySelector('#p-site .clx'); r.clx=CLX.rows?CLX.rows.length:-1; await rvSet('B'); r.back={cur:SRV.cur,storm:NETS.storm.pipes.length,culv:SPS.filter(s=>s[11]==='culv').length,rev:MSITE.rev.rev}; return JSON.stringify(r); })()`));
 console.log(JSON.stringify(a));
 t(a.cur==='A'&&/Rev A/.test(a.badge)&&/Rev A/.test(a.st)&&a.storm===219&&!a.rev&&a.culv===0&&a.built,'Rev A opens: its own storm network (219 pipes), no culverts, badge says Rev A');
 t(Math.abs(a.datum-1164.71)<.01,'Rev A levels are on the real datum (+1059.76)');
 t(a.clx>=0,'clash report recomputed for Rev A');
 t(a.back.cur==='B'&&a.back.storm===177&&a.back.culv===13&&a.back.rev==='B','back to Rev B: 177 storm pipes and 13 culverts again');
 t(errs.length===0,'no page errors '+errs.slice(0,2).join(' | '));
 console.log('\nrevs: '+ok+' passed, '+bad+' failed');await b.close();})();
