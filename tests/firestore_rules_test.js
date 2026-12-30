// Firestore rules test. Run: npm i firebase-tools@13 @firebase/rules-unit-testing@3 firebase@10 --legacy-peer-deps
// then: npx firebase emulators:exec --only firestore --project tox-6868 "node tests/firestore_rules_test.js" (rules path: firestore.rules)
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const fs=require('fs'); const {doc,setDoc,getDoc,getDocs,collection,query,where,updateDoc,serverTimestamp,increment,arrayUnion,deleteDoc}=require('firebase/firestore');
const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c)process.exitCode=1; };
(async()=>{ const env=await initializeTestEnvironment({projectId:'tox-6868',firestore:{rules:fs.readFileSync(require('path').join(__dirname,'..','firestore.rules'),'utf8'),host:'127.0.0.1',port:8085}});
 const as=(uid,email)=>env.authenticatedContext(uid,{email,email_verified:true}).firestore();
 const A=as('admin','saudmoto6868@gmail.com'), U=as('u1','site@x.com'), V=as('u2','other@x.com'), anon=env.unauthenticatedContext().firestore();
 const e=(db,uid,email,o)=>Object.assign({v:1,project:'garden_gate',uid,email,date:'2026-12-29',building:'30-L',element:'L-CO-0012',stage:'rebar',note:'',source:'field',at:serverTimestamp()},o||{});
 const t=async(p,m)=>{ try{ await p; ok(true,m); }catch(x){ ok(false,m+' :: '+x.message); } }, f=async(p,m)=>{ try{ await p; ok(false,m+' (was allowed)'); }catch(x){ ok(true,m); } };
 // sign-in log as index.html writes it
 await t(setDoc(doc(U,'users/u1'),{email:'site@x.com',name:'S',lastSeen:serverTimestamp(),count:increment(1),ua:'x',lastApp:'tox',sites:arrayUnion('tox'),firstSeen:serverTimestamp()},{merge:true}),'first visit writes own users doc');
 await t(setDoc(doc(U,'users/u1'),{email:'site@x.com',name:'S',lastSeen:serverTimestamp(),count:increment(1),ua:'x',lastApp:'tox',sites:arrayUnion('tox')},{merge:true}),'next visit updates own users doc');
 await f(setDoc(doc(U,'users/u1'),{blocked:false},{merge:true}),'user cannot touch blocked');
 await t(getDoc(doc(U,'users/u1')),'user reads own users doc'); await f(getDoc(doc(V,'users/u1')),'user cannot read someone else');
 const lg=doc(U,'logins/v1'); await t(setDoc(lg,{uid:'u1',email:'site@x.com',at:serverTimestamp(),end:serverTimestamp(),app:'tox'}),'visit log create');
 await t(updateDoc(lg,{end:serverTimestamp(),project:'GG'}),'visit heartbeat'); await f(updateDoc(lg,{email:'x'}),'visit cannot change email'); await f(getDocs(collection(U,'logins')),'user cannot list visits');
 await t(getDocs(collection(A,'logins')),'admin lists visits'); await t(updateDoc(doc(A,'users/u1'),{blocked:true}),'admin blocks'); await t(updateDoc(doc(A,'users/u1'),{blocked:false}),'admin unblocks');
 // field entries
 await t(setDoc(doc(U,'field_status/a1'),e(U,'u1','site@x.com')),'signed-in phone writes its entry');
 await t(setDoc(doc(U,'field_status/a1'),e(U,'u1','site@x.com',{stage:'poured'})),'owner re-sends (update) the same entry');
 await f(setDoc(doc(V,'field_status/a1'),e(V,'u2','other@x.com')),'another person cannot overwrite it');
 await f(setDoc(doc(U,'field_status/a2'),e(U,'u2','site@x.com')),'cannot write in someone else\'s name');
 await f(setDoc(doc(U,'field_status/a3'),e(U,'u1','site@x.com',{stage:'banana'})),'unknown stage refused');
 await f(setDoc(doc(U,'field_status/a4'),e(U,'u1','site@x.com',{date:'29/12/2026'})),'bad date refused');
 await f(setDoc(doc(U,'field_status/a5'),e(U,'u1','site@x.com',{extra:1})),'extra field refused');
 await f(setDoc(doc(U,'field_status/a6'),e(U,'u1','site@x.com',{at:'yesterday'})),'client time refused');
 await f(setDoc(doc(anon,'field_status/a7'),e(anon,'x','')),'not signed in refused');
 await t(getDocs(query(collection(U,'field_status'),where('project','==','garden_gate'),where('uid','==','u1'))),'owner lists own entries');
 await f(getDocs(query(collection(V,'field_status'),where('project','==','garden_gate'))),'others cannot list everyone');
 await t(getDocs(query(collection(A,'field_status'),where('project','==','garden_gate'))),'admin lists everyone');
 await t(updateDoc(doc(A,'users/u1'),{blocked:true}),'admin blocks u1'); await f(setDoc(doc(U,'field_status/b1'),e(U,'u1','site@x.com')),'blocked person cannot write entries');
 await f(getDoc(doc(U,'other/x')),'other collections closed'); await t(getDoc(doc(A,'other/x')),'admin reads other collections');
 await env.cleanup(); process.exit(process.exitCode||0); })().catch(x=>{ console.log('FAIL',x.message); process.exit(1); });
