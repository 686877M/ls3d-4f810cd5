// Rev B site update on the LOCAL build (real data): node pw/revb_test.js file://.../recover/local.test.html
// Checks the revision box, the storm network count, culverts in the parts tree, and the tank level from the calcs.
const pw=require('playwright-core');const CH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
(async()=>{const b=await pw.chromium.launch({executablePath:CH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const c=await b.newContext({viewport:{width:1400,height:850}});
 await c.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-hub','1');localStorage.setItem('xto-test','1');}catch(e){}});
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(process.argv[2],{timeout:180000});await p.waitForTimeout(9000);
 const ev=s=>p.evaluate(x=>window.__lsv.ev(x),s);
 const r=JSON.parse(await ev(`(()=>{ const rev=typeof MSITE!=='undefined'&&MSITE.rev; const box=[...document.querySelectorAll('#p-site b')].some(x=>/Revision B|المراجعة B/.test(x.textContent));
  const tank=SPS.find(s=>String(s[0]).indexOf('Potable & firefighting water tank')===0);
  const culv=SPS.filter(s=>s[11]==='culv').length, tree=(()=>{ try{ renderParts(); }catch(e){} return [...document.querySelectorAll('summary')].filter(x=>/^(Culverts|العبارات)/.test(x.textContent.trim())); })();
  let mesh=0; scene.traverse(o=>{ if(o.isMesh&&o.userData&&o.userData.spi!==undefined&&SPS[o.userData.spi]&&SPS[o.userData.spi][11]==='culv')mesh++; });
  return JSON.stringify({rev:rev&&rev.rev,box,storm:NETS.storm.pipes.length,culvData:(MSITE.culv||[]).length,culv,mesh,tree:tree?tree.length:0,yb:tank&&tank[6],h:tank&&tank[7],built:SP.built,fuel:(()=>{ const i=SPS.findIndex(s=>/^Fuel tank/.test(s[0])); let m=0; scene.traverse(o=>{ if(o.isMesh&&o.userData&&o.userData.spi===i)m++; }); return i<0?null:[SPS[i][2],SPS[i][5],SPS[i][11],m]; })(),pot:tank&&[tank[2],tank[3],tank[4],tank[5]],culvOn:SP.mnet.culv,chanOn:SP.mnet.chan}); })()`));
 console.log(JSON.stringify(r));let ok=0,bad=0;const t=(c,n)=>{c?ok++:bad++;console.log((c?'  ok   ':'  FAIL ')+n);};
 t(r.rev==='B'&&r.box,'revision B box shown in the site pane');
 t(r.storm===177,'storm network has 177 pipes ('+r.storm+')');
 t(r.culv===r.culvData&&r.culv>0&&r.mesh===r.culv,'every culvert is a facility with a 3D box ('+r.culv+')');
 t(r.tree>0,'Culverts group appears in the parts tree');
 t(r.yb===-6.4&&Math.abs(r.h-6.7)<1e-9,'tank level -6.40 and height 6.70 applied from the calcs');
 t(r.fuel&&r.fuel[0]===-18.94&&r.fuel[1]===25.4&&r.fuel[2]==='tank'&&r.fuel[3]===1,'fuel tank added as a new tank facility with a 3D box');
 t(r.pot&&r.pot.join()==='-14.39,47.12,27.8,73.32','potable tank moved to its drawn footprint');
 t(r.built&&r.culvOn===1&&r.chanOn===1,'culvert and channel layers have their own switches, on');
 t(errs.length===0,'no page errors '+errs.slice(0,2).join(' | '));
 console.log('\nrevb: '+ok+' passed, '+bad+' failed');await b.close();})();
