// Sync client end-to-end against a THROWAWAY PocketBase (server/test_data_sync, deleted after): two browser devices,
// field record A -> B, CDE status change accepted, concurrent change from stale base comes back as a proposal.
// Usage: node tests/t_sync.js <chrome-headless-shell path>   (needs ../server with bin/pocketbase and npm ci done)
const {chromium}=require('playwright-core'), {spawn,execFileSync}=require('child_process'), fs=require('fs'), path=require('path'), crypto=require('crypto');
const SRV=path.resolve(__dirname,'../../server'), DIR=path.join(SRV,'test_data_sync'), PORT=8098, URL='http://127.0.0.1:'+PORT, PB=path.join(SRV,'bin','pocketbase'), pw=()=>crypto.randomBytes(12).toString('hex');
const api=async(m,u,t,b)=>{ const r=await fetch(URL+u,{method:m,headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:t}:{}),body:b===undefined?undefined:JSON.stringify(b)}); return r.json().catch(()=>null); };
(async()=>{ fs.rmSync(DIR,{recursive:true,force:true}); const su={e:'su@sync.localhost',p:pw()}; execFileSync(PB,['superuser','upsert',su.e,su.p,'--dir='+DIR],{stdio:'ignore'});
 const srv=spawn(PB,['serve','--http=127.0.0.1:'+PORT,'--dir='+DIR,'--hooksDir='+path.join(SRV,'pb_hooks'),'--migrationsDir='+path.join(SRV,'pb_migrations'),'--automigrate=false','--hooksWatch=false'],{stdio:'ignore'});
 let ok=false, out={};
 try{ for(let i=0;i<100;i++){ try{ if((await fetch(URL+'/api/health')).ok)break; }catch(e){} await new Promise(r=>setTimeout(r,150)); }
  const st=(await api('POST','/api/collections/_superusers/auth-with-password',null,{identity:su.e,password:su.p})).token, U={};
  for(const n of ['a','b']){ const e=n+'@sync.localhost', p=pw(); const c=await api('POST','/api/collections/users/records',st,{email:e,password:p,passwordConfirm:p}); U[n]={e,p,id:c.id}; await api('POST','/api/collections/members/records',st,{user:c.id,proj:'p1',role:'appointed_party'}); }
  const b=await chromium.launch({executablePath:process.argv[2]}), er=[]; const dev=async n=>{ const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}}); const pg=await ctx.newPage(); pg.on('pageerror',x=>er.push(n+': '+x.message)); await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000); return s=>pg.evaluate(s=>__lsv.ev(s),s); };
  const A=await dev('A'), B=await dev('B'), J=async(E,s)=>JSON.parse(await E(s));
  const init=n=>`(async()=>{ localStorage.removeItem('xto-sync'); SY.st=null; CDEA.log=[]; CDEA.prev='0'; CDEA.base='0'; DATA.field={obs:[]}; DC.docs=[]; await syLogin('${URL}','${U[n].e}','${U[n].p}','p1'); await syRegister(); const d=dcAdd({type:'SUB',subject:'Shop drawing pumps'}); await CDEA.q; return JSON.stringify({dev:syS().dev,ref:d.ref}); })()`;
  out.a0=await J(A,init('a')); out.b0=await J(B,init('b'));
  out.a1=await J(A,`(async()=>{ fdAdd({kind:'IR',note:'Formwork check',pos:{lat:30,lon:31,acc:5}}); const d=DC.docs[0]; cdeStep(d,'sent'); await CDEA.q; const r=await sySync(); return JSON.stringify(r); })()`);
  out.b1=await J(B,`(async()=>{ const d=DC.docs[0]; cdeStep(d,'sent'); await CDEA.q; const r=await sySync(); return JSON.stringify({r,obs:DATA.field.obs.map(o=>o.note),props:syS().props.map(p=>p.type+' '+p.reason),status:d.status}); })()`);
  out.a2=await J(A,`(async()=>{ const r=await sySync(); return JSON.stringify({r,obs:DATA.field.obs.length,props:syS().props.length,seq:syS().seq}); })()`);
  await b.close(); out.er=er;
  ok=out.a1.p.proposals===0&&out.a1.p.accepted===out.a1.p.sent&&out.a1.p.sent>=2&&out.b1.obs.includes('Formwork check')&&out.b1.r.p.proposals>=1&&out.b1.props.some(x=>/cde\.status/.test(x)&&/stale/.test(x))&&out.a2.props>=1&&out.a2.seq>=2&&!er.length;
 }catch(e){ out.err=String(e.stack||e); } finally{ srv.kill(); await new Promise(r=>setTimeout(r,500)); fs.rmSync(DIR,{recursive:true,force:true}); }
 console.log(JSON.stringify(out).slice(0,1500)); console.log(ok?'PASS':'FAIL'); process.exit(ok?0:1); })();
