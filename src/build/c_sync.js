/* ===== Sync client P1 (event schema v1, PocketBase server in 00_Source/server) (2026-12-01) =====
   Login with the company server account (password never stored), one ES256 key per device (private key non-extractable in IndexedDB),
   push: field records (note.add / photo.add, observations) and CDE status changes (cde.status, state transition with base = subject head),
   pull by gseq cursor: apply other devices' field records and accepted CDE states; stale transitions come back as proposals (listed, never auto-merged).
   Not yet: photo / voice blobs (att), all other programs, background sync, key rotation. */
const SY={st:null,err:'',busy:false,log:[]};
function syS(){ if(!SY.st){ try{ SY.st=JSON.parse(localStorage.getItem('xto-sync')||'null'); }catch(e){} if(!SY.st)SY.st={url:'',email:'',proj:'',token:'',uid:'',dev:'',seq:0,h:'',cursor:0,auditIdx:0,heads:{},props:[]}; } return SY.st; }
const sySave=()=>{ try{ localStorage.setItem('xto-sync',JSON.stringify(syS())); }catch(e){} };
const syHex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const syEnc=s=>new TextEncoder().encode(s);
function syIdb(mode,fn){ return new Promise((res,rej)=>{ const r=indexedDB.open('xto-sync-key',1); r.onupgradeneeded=()=>r.result.createObjectStore('k'); r.onerror=()=>rej(r.error); r.onsuccess=()=>{ const tx=r.result.transaction('k',mode), q=fn(tx.objectStore('k')); tx.oncomplete=()=>res(q&&q.result); tx.onerror=()=>rej(tx.error); }; }); }
const syKeyGet=()=>syIdb('readonly',s=>s.get('dev'));
const syKeyPut=k=>syIdb('readwrite',s=>s.put(k,'dev'));
async function syApi(method,path,body,auth){ const S=syS(), r=await fetch(S.url.replace(/\/+$/,'')+path,{method,headers:Object.assign({'Content-Type':'application/json'},auth!==false&&S.token?{Authorization:S.token}:{}),body:body===undefined?undefined:JSON.stringify(body)}); let j=null; try{ j=await r.json(); }catch(e){} if(!r.ok)throw new Error((j&&(j.message||j.reason||j.error))||('HTTP '+r.status)); return j; }
async function syLogin(url,email,password,proj){ const S=syS(); if(!/^https:\/\/|^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(url))throw new Error(b2('Server must be https (or localhost for tests)','السيرفر لازم يكون https (أو localhost للتجربة)')); S.url=url; S.email=email; if(proj)S.proj=proj;
 const j=await syApi('POST','/api/collections/users/auth-with-password',{identity:email,password},false); S.token=j.token; S.uid=j.record.id; sySave(); return S.uid; }
async function syRegister(){ const S=syS(); const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']); const jwk=await crypto.subtle.exportKey('jwk',kp.publicKey);
 const r=await syApi('POST','/api/collections/devices/records',{owner:S.uid,pubkey:{kty:jwk.kty,crv:jwk.crv,x:jwk.x,y:jwk.y},alg:'ES256',label:(navigator.platform||'device')+' T.O X'}); await syKeyPut(kp.privateKey); S.dev=r.id; S.seq=0; S.h=''; sySave(); return r.id; }
function syUuid(){ return crypto.randomUUID?crypto.randomUUID():'u'+Date.now().toString(36)+Math.random().toString(36).slice(2); }
async function syPush1(fields){ const S=syS(), key=await syKeyGet(); if(!key||!S.dev)throw new Error(b2('Register this device first','سجّل الجهاز ده الأول'));
 const env=Object.assign({v:1,id:syUuid(),proj:S.proj,dev:S.dev,seq:S.seq+1,prev:S.h,t:new Date().toISOString(),actor:{uid:S.uid,role:(typeof cdeRole==='function'?cdeRole():'appointed_party')},prov:{src:'human',pack:'tox-app'}},fields), b=JSON.stringify(env);
 const sig=syHex(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,syEnc(b))); const r=await syApi('POST','/api/tox/push',{b,sig,alg:'ES256',kid:S.dev}); if(r&&r.ok){ S.seq=env.seq; S.h=r.h; sySave(); } return r; }
/* outbox: what this device has that the server has not seen */
function syOutbox(){ const S=syS(), out2=[]; ((DATA.field&&DATA.field.obs)||[]).slice().reverse().forEach(ob=>{ if(ob.synced||ob.fromDev)return; out2.push({ob,f:{type:ob.type||(ob.photo?'photo.add':'note.add'),subj:{kind:'field',id:ob.id},data:{kind:ob.kind,note:ob.note||'',pos:ob.pos||null,qr:ob.qr||'',hasPhoto:!!ob.photo,hasVoice:!!ob.audio,at:ob.at,by:ob.by}}}); });
 (CDEA.log||[]).slice(S.auditIdx).forEach((e,k)=>{ if(e.fromDev)return; const isProp=/^PROP-/.test(e.doc||''); out2.push({ai:S.auditIdx+k+1,f:{type:isProp?'approval.decide':'cde.status',subj:isProp?{kind:'proposal',id:e.doc}:{kind:'cde_doc',id:e.doc,rev:e.rev},base:S.heads[(isProp?'proposal:':'cde_doc:')+e.doc]||'',data:{act:e.act,from:e.from,to:e.to,role:e.role,t:e.t,h:e.h}}}); });
 return out2; }
async function syPush(){ const S=syS(), O=syOutbox(); let ok=0, prop=0; for(const o of O){ if(o.f.base!==undefined)o.f.base=S.heads[o.f.subj.kind+':'+o.f.subj.id]||''; /* base = head right before this push, so a device's own consecutive changes chain */ const r=await syPush1(o.f); if(o.ob){ o.ob.synced=true; } if(o.ai)S.auditIdx=Math.max(S.auditIdx,o.ai); if(r.status==='proposal')prop++; else ok++; if(o.f.subj&&o.f.base!==undefined&&r.status==='accepted')S.heads[o.f.subj.kind+':'+o.f.subj.id]=r.h; }
 try{ persist(); }catch(e){} sySave(); return {sent:O.length,accepted:ok,proposals:prop}; }
async function syPull(){ const S=syS(); let n=0, applied=0; for(;;){ const q=new URLSearchParams({filter:"(proj='"+S.proj.replace(/'/g,'')+"' && gseq>"+(+S.cursor||0)+")",sort:'gseq',perPage:'500',skipTotal:'1'}); const j=await syApi('GET','/api/collections/events/records?'+q); const items=(j&&j.items)||[]; if(!items.length)break;
  items.forEach(it=>{ n++; S.cursor=Math.max(+S.cursor||0,+it.gseq); let env=null; try{ env=JSON.parse(it.b); }catch(e){ return; } const key=env.subj?env.subj.kind+':'+env.subj.id:'';
   if(it.status==='accepted'&&env.base!==undefined&&key)S.heads[key]=it.h;
   if(it.status==='proposal'){ if(!S.props.some(p=>p.eid===it.eid))S.props.push({eid:it.eid,type:env.type,subj:key,from:env.dev,reason:it.reason,data:env.data,at:env.t}); return; }
   if(env.dev===S.dev||it.status!=='accepted')return;
   if(/^(note|photo)\.add$/.test(env.type)&&env.subj&&env.subj.kind==='field'){ const F=(DATA.field=DATA.field||{obs:[]}); if(!F.obs.some(o=>o.id===env.subj.id)){ F.obs.push(Object.assign({id:env.subj.id,type:env.type,fromDev:env.dev,synced:true},env.data||{})); applied++; } }
   if(env.type==='cde.status'&&env.subj&&env.subj.kind==='cde_doc'){ const d=(DC.docs||[]).find(x=>x.ref===env.subj.id); if(d&&env.data&&env.data.to&&d.status!==env.data.to){ d.status=env.data.to; (d.log=d.log||[]).push([env.t,'status '+env.data.to+' (sync from '+env.dev+')']); applied++; } }
  }); if(items.length<500)break; }
 try{ dcSave(); }catch(e){} try{ persist(); }catch(e){} sySave(); return {pulled:n,applied}; }
async function sySync(){ if(SY.busy)return; SY.busy=true; SY.err=''; try{ const p=await syPush(), q=await syPull(); SY.log.unshift(new Date().toISOString().slice(11,19)+' '+b2('sent ','اتبعت ')+p.sent+' ('+p.proposals+b2(' proposals',' اقتراح')+') · '+b2('received ','وصل ')+q.pulled+' · '+b2('applied ','اتطبّق ')+q.applied); return {p,q}; }catch(e){ SY.err=String(e.message||e); throw e; }finally{ SY.busy=false; try{ if(BP.tab==='sync')BP.render(); }catch(e){} } }
function syPanel(b){ const S=syS(), F={url:S.url||'',email:S.email||'',pw:'',proj:S.proj||''};
 b.append(el('h3',{text:b2('Company server sync','المزامنة مع سيرفر الشركة')}),el('p',{class:'small',text:b2('Signed, append-only sync (event schema v1). Field records and CDE status changes go up; other devices\' changes come down. A status change made on old information comes back as a proposal, never overwritten. Photos and voice stay on the device for now.','مزامنة موقّعة ومتراكمة (event schema v1). تسجيلات الموقع وتغييرات حالة الـ CDE بتطلع؛ وتغييرات الأجهزة التانية بتنزل. تغيير حالة اتعمل على معلومة قديمة بيرجع كاقتراح، ومفيش حاجة بتتكتب فوق حاجة. الصور والصوت بيفضلوا على الجهاز دلوقتي.')}));
 const I=(k,ph,t,w)=>el('input',{type:t||'text',value:F[k],placeholder:ph,style:'width:'+(w||200)+'px;margin:2px',oninput:e=>{ F[k]=e.target.value.trim(); }});
 b.append(el('div',{},I('url','https://server.company.com'),I('proj',b2('project id','كود المشروع'),'text',120)),el('div',{},I('email','e-mail','email'),I('pw',b2('password','كلمة السر'),'password',140),
  el('button',{text:b2('Sign in','دخول'),onclick:async()=>{ try{ await syLogin(F.url,F.email,F.pw,F.proj); F.pw=''; SY.err=''; }catch(e){ SY.err=String(e.message||e); } BP.render(); }}),
  el('button',{text:b2('Register this device','سجّل الجهاز ده'),disabled:S.token?null:'',onclick:async()=>{ try{ await syRegister(); SY.err=''; }catch(e){ SY.err=String(e.message||e); } BP.render(); }}),
  el('button',{text:b2('Sync now','زامن دلوقتي'),disabled:S.dev?null:'',onclick:()=>sySync().catch(()=>{})})),
  el('p',{class:'small',text:(S.uid?b2('Signed in ','داخل ')+S.email:b2('Not signed in','مش داخل'))+(S.dev?' · '+b2('device ','الجهاز ')+S.dev+' · seq '+S.seq:'')+' · '+b2('outbox ','المنتظر ')+syOutbox().length+' · '+b2('cursor ','المؤشر ')+S.cursor}),
  el('p',{style:'color:#c33',text:SY.err}),el('pre',{class:'small',style:'white-space:pre-wrap',text:SY.log.slice(0,8).join('\n')}));
 if(S.props.length){ b.append(el('h4',{text:b2('Conflicts returned as proposals','تعارضات رجعت كاقتراحات')})); S.props.slice(-20).reverse().forEach(p=>b.appendChild(el('div',{class:'small',style:'border-bottom:1px solid #555;padding:3px'},p.at.slice(0,16)+' · '+p.type+' · '+p.subj+' · '+(p.reason||'')+' · '+JSON.stringify(p.data||{}).slice(0,80)))); }
}
BP_TABS.push(['sync','Sync','المزامنة',syPanel]);
XCMD('sync_now','share','Sync with the company server','زامن مع سيرفر الشركة',()=>bpOpen('sync'));
