// Login, syncing and photo storage for the map, using Firebase.
import cfg from './config.js';
const $=i=>document.getElementById(i),SDK=cfg.sdk||'https://www.gstatic.com/firebasejs/13.5.1/';
const DOMAIN='@paldea-map.example'; // usernames become this address behind the scenes; no mail is ever sent
const say=t=>$('lmsg').textContent=t,wipe=()=>['pm-remote','pm-pend','pm-uid'].forEach(k=>localStorage.removeItem(k));
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
async function main(){
 if(!cfg.apiKey)return say('This site is not connected to its login service yet.');
 const[A,U,F]=await Promise.all(['app','auth','firestore'].map(n=>import(SDK+'firebase-'+n+'.js')));
 const app=A.initializeApp({apiKey:cfg.apiKey,authDomain:cfg.authDomain,projectId:cfg.projectId,appId:cfg.appId}),auth=U.getAuth(app);
 let store;try{store=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})})}catch(e){store=F.getFirestore(app)}
 U.onAuthStateChanged(auth,async u=>{
  if(!u){$('login').hidden=false;$('lgo').disabled=false;return}
  const last=localStorage.getItem('pm-uid');if(last&&last!==u.uid){wipe();localStorage.setItem('pm-uid',u.uid);return location.reload()}
  localStorage.setItem('pm-uid',u.uid);$('login').hidden=true;$('lp').value='';$('who').textContent=u.email.split('@')[0];$('acct').hidden=false;
  cloudReady({user:{id:async()=>u.uid},db:db(F,store),assets:photos(F,store,u.uid)});bringIn(F,store,u.uid)});
 $('lform').onsubmit=async e=>{e.preventDefault();const n=$('lu').value.trim().toLowerCase();if(!/^[a-z0-9._-]+$/.test(n))return say('Usernames use only letters, numbers, dots, dashes and underscores.');
  $('lgo').disabled=true;say('Logging in…');
  try{await U.signInWithEmailAndPassword(auth,n+DOMAIN,$('lp').value);say('')}
  catch(x){$('lgo').disabled=false;const c=x.code||'';say(/invalid|not-found|wrong|missing-password/.test(c)?'That username or password is not right.':/too-many/.test(c)?'Too many tries. Wait a few minutes, then try again.':/network/.test(c)?'No connection. Check your internet and try again.':'Could not log in ('+(c||x.message)+').')}};
 $('lout').onclick=async()=>{const b=$('lout');if(!b.dataset.sure){b.disabled=true;b.textContent='Saving…';await window.appFlush?.();b.disabled=false;
   if(Object.keys(read('pm-pend')||{}).length){b.dataset.sure=1;b.textContent='Log out and lose unsaved changes';return}}
  await U.signOut(auth);wipe();location.reload()};
}
// the small set of database calls the map makes
function db(F,store){return{collection:path=>{const c=F.collection(store,path);return{
 doc:id=>{const r=F.doc(c,id);return{get:async()=>({exists:true}),set:v=>F.setDoc(r,v,{merge:true}),update:v=>F.setDoc(r,v,{merge:true})}},
 onSnapshot:(ok,no)=>F.onSnapshot(c,{includeMetadataChanges:true},ok,no)}}}}
// photos are shrunk to fit one database record each (1 MB limit)
function photos(F,store,uid){const at=id=>F.doc(store,'photos/'+uid+'/files/'+id),seen={};return{
 upload:async blob=>{const b=await createImageBitmap(blob);let side=1200,q=.8,data;do{const k=Math.min(1,side/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);data=c.toDataURL('image/jpeg',q);side*=.8;q=.7}while(data.length>7e5);
  const id=crypto.randomUUID().replace(/-/g,'');await F.setDoc(at(id),{data});seen[id]=data;return{id}},
 url:async id=>{if(!seen[id]){const d=(await F.getDoc(at(id))).data()?.data;if(!/^data:image\/jpeg;base64,/.test(d||''))throw Error('missing');seen[id]=d}return seen[id]},
 delete:id=>F.deleteDoc(at(id))}}
// a link ending in #import=… offers to add progress from the earlier map
function bringIn(F,store,uid){const m=location.hash.match(/^#import=([\w-]+)$/);if(!m)return;let d,n=0;try{d=JSON.parse(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')));for(const k in d){if(!/^[a-z]+$/.test(k)||!Array.isArray(d[k])||d[k].some(i=>!/^[\w-]+$/.test(i)))throw 0;n+=d[k].length}}catch(e){return}
 $('imp').hidden=false;$('impt').textContent='Add '+n+' spots found on your earlier map?';const done=()=>{$('imp').hidden=true;history.replaceState(null,'',location.pathname)};$('impn').onclick=done;
 $('impy').onclick=async()=>{$('impy').disabled=true;try{for(const k in d)await F.setDoc(F.doc(store,'data/users/'+uid+'/'+k),{m:Object.fromEntries(d[k].map(i=>[i,1]))},{merge:true});done()}catch(e){$('impy').disabled=false;$('impt').textContent='That did not save ('+(e.code||'error')+'). Try again.'}}}
main().catch(e=>say('Could not reach the login service. Check your internet and reload.'));
