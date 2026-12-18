'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id='Alpine-2', linked=!!CONFIG.store, legacyKey=scope+':alpine2', listKey='paulqc:'+CONFIG.id+':submissions';
const fields=['vote','note','overall','name'],empty={vote:'-',note:'',overall:'',name:''};
const nonce=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
const blank=()=>({base:null,draft:{...empty},dirty:[],writer:null,attempt:null,loaded:false});
const effective=d=>d.note.trim()&&d.vote!=='X'?'F':d.vote;
const active=s=>s.ids?.length===1&&s.ids[0]===id;
const unpack=s=>s?{vote:s.pick||s.answers[0]||'-',note:s.notes?.[id]||'',overall:s.overall||'',name:s.typedName??(s.name==='Anonymous'?'':s.name)}:{...empty};
const oldDraft=s=>({vote:s.answers?.[id]||'-',note:s.notes?.[id]||'',overall:s.overall||'',name:s.name||''});
const equal=(x,y)=>fields.every(f=>x[f]===y[f]);
let key,all,slot=blank(),durable=true,timer,busy=false,again=false,failures=0,conflict=null,ready=false;
function local(key){
 try{return JSON.parse(localStorage.getItem(key)||'null')}catch{durable=false;return null}
}
function latest(){
 if(durable){const fromDisk=local(key);if(fromDisk)slot=fromDisk}
 return slot;
}
function save(){
 try{localStorage.setItem(key,JSON.stringify(slot));durable=true}catch{durable=false}
}
function report(mode,text){
 const z=$('#syncState');z.dataset.mode=mode;z.textContent=text;
 $('#retry').hidden=mode!=='error';$('#resolve').hidden=mode!=='conflict';
}
function pending(){
 report('pending',durable?(linked?'Saved on device · syncing…':'Saving on this device…'):'Saving… Keep this tab open.');
}
function confirmed(hasRow){
 if(linked)report('ok',hasRow?'Saved online':'Changes save automatically');
 else report('local',hasRow?'Saved on this device only':'Device only · open the link in Apple Notes to sync');
}
function paint(){
 const d=slot.draft,v=effective(d),area=$('[data-note]');
 document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',String(v===b.dataset.v)));
 for(const f of ['note','overall','name']){
  const el=f==='note'?area:$('#'+f);
  if(el.value!==d[f])el.value=d[f];
 }
 area.rows=d.note?2:1;area.classList.toggle('has-note',!!d.note.trim());
 $('#copy-fallback').hidden=true;$('#copied').textContent='';
}
function change(field,value){
 latest();
 slot.draft[field]=value;
 if(!slot.dirty.includes(field))slot.dirty.push(field);
 slot.changed=Date.now();save();paint();
 if(conflict){showConflict(conflict.row,conflict.fields);return}
 pending();schedule(field==='vote'?40:360);
}
function render(){
 const card=i=>{
  const v=i.variants[0],n=esc(i.code),id=esc(v.id);
  if(v.reference)return '<article id="'+esc(i.anchor)+'" data-id="'+id+'"><div class="row"><h2>'+n+'</h2><time>'+i.seconds+' s</time></div><video controls playsinline preload="metadata" aria-label="'+n+'" poster="'+esc(v.poster)+'" src="'+esc(v.video)+'"></video><div class="source"><a href="'+esc(v.source)+'" target="_blank" rel="noopener">Open MP4</a><a href="'+esc(v.video)+'" download>Download</a></div></article>';
  return '<article id="'+esc(i.anchor)+'" data-id="'+id+'"><div class="row"><h2>'+n+'<em>Revised</em></h2><time>'+i.seconds+' s</time></div><video controls playsinline preload="metadata" aria-label="'+n+'" poster="'+esc(v.poster)+'" src="'+esc(v.video)+'"></video><div role="group" class="controls" aria-label="Verdict for '+n+'">'+[['K','Keep'],['F','Flag'],['X','Kill']].map(([x,t])=>'<button data-v="'+x+'">'+t+'</button>').join('')+'</div><textarea data-note rows="1" aria-label="Notes for '+n+'" placeholder="Notes"></textarea><div class="sync"><span id="syncState" role="status" aria-live="polite">Checking saved answers…</span> <button id="retry" hidden>Retry now</button><div id="resolve" hidden><strong>Two different edits</strong><p id="differences"></p><button id="online">Use online changes</button><button id="mine">Use my changes</button></div></div><div class="source"><a href="'+esc(v.source)+'" target="_blank" rel="noopener">Open MP4</a><a href="'+esc(v.video)+'" download>Download</a></div></article>';
 };
 const show=anchor=>card(all.find(i=>i.anchor===anchor));
 $('#items').innerHTML=['two','alpine','post'].map(show).join('');
 $('#archive').innerHTML='<h2>Earlier cuts</h2>'+show('first')+show('body')+'<a href="#alpine" data-jump="alpine">Back to Alpine</a>';
 document.querySelectorAll('article').forEach(el=>{
  const id=el.dataset.id,v=el.querySelector('video'),note=el.querySelector('[data-note]');
  v.addEventListener('play',()=>document.querySelectorAll('video').forEach(y=>{if(v!==y)y.pause()}));
  if(!note)return;

  el.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>change('vote',latest().draft.vote===b.dataset.v?'-':b.dataset.v));
  note.oninput=()=>change('note',note.value);
 });
 for(const f of ['overall','name']){const input=$('#'+f);input.disabled=false;input.oninput=()=>change(f,input.value)}
 document.querySelectorAll('[data-jump]').forEach(a=>a.onclick=e=>{e.preventDefault();params.set('at',a.dataset.jump);const h=new URLSearchParams(location.hash.slice(1));h.delete('r2');h.delete('r');h.set('at',a.dataset.jump);if(code)h.set('vote',code);history.replaceState(null,'','#'+h.toString());document.getElementById(a.dataset.jump).scrollIntoView({block:'start'})});
 if(params.has('at'))document.getElementById(params.get('at'))?.scrollIntoView({block:'start'});
 $('#analysis').onclick=()=>{try{sessionStorage.setItem("fromQC17","1")}catch{}};

 $('#copy').disabled=false;
 $('#copy').onclick=async()=>{
  const d=slot.draft,text=[CONFIG.title,d.name,'Alpine · '+({K:'Keep',F:'Flag',X:'Kill'}[effective(d)]||'—'),d.note,d.overall].filter(Boolean).join('\n');
  try{await navigator.clipboard.writeText(text);$('#copied').textContent='Copied.'}
  catch{const z=$('#copy-fallback');z.hidden=false;z.value=text;z.select();$('#copied').textContent='Select and copy below.'}
 };
 $('#retry').onclick=()=>schedule(0);
 $('#mine').onclick=()=>resolve(true);$('#online').onclick=()=>resolve(false);
 paint();
}
async function read(){
 let data;
 if(linked){
  const r=await fetch(CONFIG.store+'?t='+Date.now()+'-'+nonce(),{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(14000)});
  if(!r.ok)throw Error('read');
  data=await r.json();
 }else data=JSON.parse(localStorage.getItem(listKey)||'{"submissions":[]}');
 if(!Array.isArray(data?.submissions)||data.submissions.some(s=>!s||typeof s.name!=='string'||!Array.isArray(s.ids)||typeof s.answers!=='string'))throw Error('format');
 return data;
}
async function write(data){
 const body=JSON.stringify(data);
 if(!linked){localStorage.setItem(listKey,body);return}
 const r=await fetch(CONFIG.store,{method:'POST',body,headers:{'Content-Type':'application/json'},referrerPolicy:'no-referrer',keepalive:body.length<15000,signal:AbortSignal.timeout(16000)});
 if(!r.ok)throw Error('write');
}
function locate(data){
 const rows=data.submissions.filter(active);
 const identity=slot.writer||slot.base?.entry;
 const own=identity&&rows.find(s=>s.entry===identity);
 if(own)return own;
 if(rows.length<=1)return rows[0]||null;
 const name=(slot.base?.name||slot.draft.name.trim()||'Anonymous').toLowerCase();
 const matched=rows.filter(s=>s.name.toLowerCase()===name);
 if(matched.length>1)throw Error('ambiguous');
 return matched[0]||null;
}
function showConflict(row,keys){
 conflict={row,fields:keys};
 const incoming=unpack(row),fmt=(f,value)=>f==='vote'?({K:'Keep',F:'Flag',X:'Kill'}[value]||'No vote'):(value||'Empty');
 $('#differences').textContent=keys.map(f=>({vote:'Vote',note:'Alpine note',overall:'Overall notes',name:'Name'}[f])+'\nOnline · '+fmt(f,incoming[f])+'\nHere · '+fmt(f,slot.draft[f])).join('\n\n');
 report('conflict',durable?'Newer answers online. Your draft is safe here.':'Different answers online. Keep this tab open.');
}
function resolve(mine){
 if(!conflict)return;
 latest();const {row,fields:keys}=conflict;conflict=null;
 if(!mine)slot.dirty=slot.dirty.filter(f=>!keys.includes(f));
 slot.base=row;slot.attempt=null;slot.loaded=true;
 for(const f of fields)if(!slot.dirty.includes(f))slot.draft[f]=unpack(row)[f];
 save();paint();pending();schedule(0);
}
// Only combine disjoint changes. Recover an acknowledged write even after its tab closed.
function merge(row){
 const incoming=unpack(row),ours=slot.attempt&&row?.revision===slot.attempt.revision;
 const prior=unpack(ours?slot.attempt:slot.base);
 const clashes=slot.dirty.filter(f=>slot.draft[f]!==incoming[f]&&
   ((!slot.loaded&&!ours&&row&&incoming[f]!==empty[f])||prior[f]!==incoming[f]));
 for(const f of fields)if(!slot.dirty.includes(f))slot.draft[f]=incoming[f];
 slot.dirty=slot.dirty.filter(f=>slot.draft[f]!==incoming[f]);
 if(clashes.length){save();paint();showConflict(row,clashes);return false}
 slot.base=row;slot.loaded=true;slot.writer=row?.entry||slot.writer;slot.attempt=null;
 save();paint();return true;
}
async function cycle(){
 latest();
 if(slot.dirty.length)pending();
 const data=await read();
 latest();
 const row=locate(data);
 if(!row&&slot.base)throw Error('missing response');
 if(!merge(row))return;
 if(!slot.dirty.length){confirmed(!!row);return}
 if(linked){
  // This store replaces the entire document. Recheck before committing a partial edit.
  const prior=JSON.stringify(data);
  const fresh=await read();
  latest();
  if(prior!==JSON.stringify(fresh)){again=true;return}
  if(!merge(locate(fresh)))return;
  if(!slot.dirty.length){confirmed(!!slot.base);return}
 }
 const d=slot.draft;
 slot.writer=slot.writer||nonce();
 const next={...row,entry:slot.writer,revision:nonce(),name:d.name.trim()||'Anonymous',typedName:d.name,ts:new Date().toISOString(),ids:[id],answers:effective(d),pick:d.vote,notes:{...row?.notes,[id]:d.note},overall:d.overall};
 slot.attempt=next;save();
 if(row)data.submissions[data.submissions.indexOf(row)]=next;else data.submissions.push(next);
 await write(data);
 const check=await read();
 latest();
 const saved=locate(check);

 if(saved?.revision!==next.revision||!equal(unpack(saved),unpack(next))||saved.answers!==next.answers)throw Error('verification');
 if(!merge(saved))return;
 if(slot.dirty.length){pending();again=true}else confirmed(true);
}
async function sync(){
 if(!ready||conflict)return;
 if(busy){again=true;return}
 busy=true;again=false;
 try{
  if(navigator.locks)await navigator.locks.request(key,cycle);else await cycle();
  failures=0;
 }catch{
  latest();const waiting=slot.dirty.length>0;
  const msg=!durable?'Couldn’t save here. Keep this tab open.':waiting?'Saved on device · sync pending.':'Couldn’t check saved answers.';
  report('error',msg+(linked?' Retrying…':''));
  if(linked)schedule(Math.min(45000,1500*2**Math.min(5,failures++)));
 }finally{busy=false;if(again)schedule(0)}
}
function schedule(ms){clearTimeout(timer);timer=setTimeout(sync,ms)}
async function start(){
 // Isolate drafts by invitation without retaining the access fragment in the draft key.
 const bytes=new TextEncoder().encode(CONFIG.id+'|'+code);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('').slice(0,32);
 key=legacyKey+':autosave:'+hash;
 const res=await fetch('manifest.json?v=alpine2');
 all=(await res.json()).items;
 const current=all.filter(i=>!i.variants[0].reference);
 if(current.length!==1||current[0].variants[0].id!==id)throw Error('version');
 const saved=local(key);
 if(saved)slot=saved;
 {
  const old=local(legacyKey),owner=local(legacyKey+':owner');
  if(old&&(!owner||owner===hash)&&!slot.dirty.length&&JSON.stringify(old)!==slot.legacySnapshot){
   const prev=slot.legacySnapshot?oldDraft(JSON.parse(slot.legacySnapshot)):empty;
   const imported=oldDraft(old);
   slot.dirty=fields.filter(f=>imported[f]!==prev[f]);
   for(const f of slot.dirty)slot.draft[f]=imported[f];
   slot.legacySnapshot=JSON.stringify(old);
   try{localStorage.setItem(legacyKey+':owner',JSON.stringify(hash))}catch{durable=false}
  }
  save();
 }
 if(!params.has('at')&&['two','body','post','answers','alpine','first'].includes(location.hash.slice(1)))params.set('at',location.hash.slice(1));
 render();ready=true;
 const resultLink=$('[data-ballot]');
 resultLink.onclick=e=>{
  if(!slot.dirty.length||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||conflict)return;
  e.preventDefault();schedule(0);
  const deadline=Date.now()+6000;
  const handle=setInterval(()=>{
   if(!slot.dirty.length||conflict||Date.now()>deadline){
    clearInterval(handle);
    if(!slot.dirty.length)location.assign(resultLink.href);
    else if(!conflict){report('error','Still pending. Results only show confirmed answers.');resultLink.onclick=null}
   }
  },100);
 };
 window.addEventListener('online',()=>schedule(0));
 window.addEventListener('pageshow',e=>{if(e.persisted)schedule(0)});
 window.addEventListener('storage',e=>{
  if(e.key!==key||!e.newValue)return;
  latest();paint();
  if(conflict){conflict=null;schedule(0);return}
  if(slot.dirty.length){pending();schedule(480)}
  else if(slot.loaded)confirmed(!!slot.base);
 });
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)schedule(0);
  else if(slot.dirty.length&&!busy&&!conflict)sync();
 });
 window.addEventListener('pagehide',()=>{if(slot.dirty.length&&!busy&&!conflict)sync()});
 sync();
}
start().catch(()=>{$('#items').textContent='Couldn’t open this review. Refresh to retry.'});
