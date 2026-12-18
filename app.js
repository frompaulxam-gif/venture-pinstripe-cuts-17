'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const remote=!!CONFIG.store, storageKey='paulqc:'+CONFIG.id+':submissions',statusEl=$('#status');
const draftKey=scope+':alpine2';
let all=[],items=[],ids=[],state={answers:{},notes:{},name:'',overall:''},revision=0,saved=true;
const verdict=id=>(state.notes[id]||'').trim()&&state.answers[id]!=='X'?'F':state.answers[id]||'-';
const encode=()=>ids.map(verdict).join('');
function persist(){
 try{localStorage.setItem(draftKey,JSON.stringify(state));saved=true}catch{saved=false;statusEl.textContent='Storage unavailable. Copy your answers.'}
 const h=new URLSearchParams();if(code)h.set('vote',code);h.set('r2',encode());if(params.has('at'))h.set('at',params.get('at'));
 try{history.replaceState(null,'','#'+h.toString())}catch{}
}
function changed(){
 revision++;statusEl.textContent=remote?'Saved on this device. Send to sync.':'Saved on this device.';persist();
}
function update(el,id){
 el.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',verdict(id)===b.dataset.v));
 el.querySelector('[data-note]').classList.toggle('has-note',!!(state.notes[id]||'').trim());
}
function render(){
 const card=i=>{
  const v=i.variants[0],n=esc(i.code),id=esc(v.id);
  if(v.reference)return '<article id="'+esc(i.anchor)+'" data-id="'+id+'"><div class="row"><h2>'+n+'</h2><time>'+i.seconds+' s</time></div><video controls playsinline preload="metadata" aria-label="'+n+'" poster="'+esc(v.poster)+'" src="'+esc(v.video)+'"></video><div class="source"><a href="'+esc(v.source)+'" target="_blank" rel="noopener">Open MP4</a><a href="'+esc(v.video)+'" download>Download</a></div></article>';
  return '<article id="'+esc(i.anchor)+'" data-id="'+id+'"><div class="row"><h2>'+n+'<em>Revised</em></h2><time>'+i.seconds+' s</time></div><video controls playsinline preload="metadata" aria-label="'+n+'" poster="'+esc(v.poster)+'" src="'+esc(v.video)+'"></video><div role="group" class="controls" aria-label="Verdict for '+n+'">'+[['K','Keep'],['F','Flag'],['X','Kill']].map(([x,t])=>'<button data-v="'+x+'">'+t+'</button>').join('')+'</div><textarea data-note rows="1" aria-label="Notes for '+n+'" placeholder="Notes">'+esc(state.notes[id]||'')+'</textarea><div class="source"><a href="'+esc(v.source)+'" target="_blank" rel="noopener">Open MP4</a><a href="'+esc(v.video)+'" download>Download</a></div></article>';
 };
 const show=anchor=>card(all.find(i=>i.anchor===anchor));
 $('#items').innerHTML=['two','alpine','post'].map(show).join('');
 $('#archive').innerHTML='<h2>Earlier cuts</h2>'+show('first')+show('body')+'<a href="#alpine" data-jump="alpine">Back to Alpine</a>';
 document.querySelectorAll('article').forEach(el=>{
  const id=el.dataset.id,v=el.querySelector('video'),note=el.querySelector('[data-note]');
  v.addEventListener('play',()=>document.querySelectorAll('video').forEach(y=>{if(v!==y)y.pause()}));
  if(!note)return;
  el.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{state.answers[id]=state.answers[id]===b.dataset.v?'-':b.dataset.v;update(el,id);changed()});
  note.oninput=()=>{state.notes[id]=note.value;note.rows=note.value?2:1;update(el,id);changed()};
  if(note.value)note.rows=2;update(el,id);
 });
 for(const prop of ['overall','name']){const z=$('#'+prop);z.value=state[prop];z.oninput=()=>{state[prop]=z.value;changed()}}
 document.querySelectorAll('[data-jump]').forEach(a=>a.onclick=e=>{e.preventDefault();params.set('at',a.dataset.jump);const h=new URLSearchParams(location.hash.slice(1));h.set('at',a.dataset.jump);if(code)h.set('vote',code);history.replaceState(null,'','#'+h.toString());document.getElementById(a.dataset.jump).scrollIntoView({block:'start'})});
 if(params.has('at'))document.getElementById(params.get('at'))?.scrollIntoView({block:'start'});
 $('#analysis').onclick=()=>{try{sessionStorage.setItem("fromQC17","1")}catch{}};
 if(!remote){$('#send').textContent='Save answers';$('[data-jump=answers]').textContent='Save';if(!/^(127.0.0.1|localhost)$/.test(location.hostname))statusEl.textContent='Open the link in Apple Notes to send votes.'}
 $('#send').disabled=$('#copy').disabled=false;
}
$('#copy').onclick=async()=>{
 const text=[CONFIG.title,state.name,...items.map(i=>{const id=i.variants[0].id;return i.code+' · '+({K:'Keep',F:'Flag',X:'Kill'}[verdict(id)]||'—')+(state.notes[id]?' | '+state.notes[id]:'')}),'Overall · '+state.overall,location.origin+location.pathname+'#at=alpine&r2='+encode()].join('\n');
 const f=$('#copy-fallback');try{await navigator.clipboard.writeText(text);f.hidden=true;statusEl.textContent='Copied.'}catch{f.hidden=false;f.value=text;f.select();statusEl.textContent='Select and copy your answers below.'}
};
async function read(){
 let data;
 if(remote){const r=await fetch(CONFIG.store+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('Read failed');data=await r.json()}
 else data=JSON.parse(localStorage.getItem(storageKey)||'{"submissions":[]}');
 if(!Array.isArray(data.submissions)||!data.submissions.every(s=>typeof s?.name==='string'))throw Error('Bad store');return data;
}
$('#send').onclick=async()=>{
 if(encode()==='-'&&!state.overall.trim()){statusEl.textContent='Choose a verdict or add a note first.';return}
 const b=$('#send'),rev=revision,row={name:state.name.trim()||'Anonymous',ts:new Date().toISOString(),answers:encode(),ids,notes:{...state.notes},overall:state.overall};
 b.disabled=true;statusEl.textContent=remote?'Sending…':'Saving…';
 try{
  const match=s=>s.ids?.length===1&&s.ids[0]==='Alpine-2'&&s.name.trim().toLowerCase()===row.name.toLowerCase(),d=await read();
  d.submissions=d.submissions.filter(s=>!match(s));d.submissions.push(row);
  if(remote){const r=await fetch(CONFIG.store,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d),signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Send failed')}
  else localStorage.setItem(storageKey,JSON.stringify(d));
  const found=(await read()).submissions.filter(match);if(found.length!==1||found[0].ts!==row.ts||found[0].answers!==row.answers)throw Error('Readback failed');
  statusEl.textContent=revision!==rev?'Changed since sending. Send again.':remote?'Answers sent.':'Answers saved locally.';
 }catch{statusEl.textContent=(remote?'Couldn’t confirm sending. ':'Couldn’t save. ')+(saved?'Your draft is here. ':'')+'Retry or copy answers.'}finally{b.disabled=false}
};
fetch('manifest.json?v=alpine2').then(r=>r.json()).then(d=>{
 all=d.items;items=all.filter(i=>!i.variants[0].reference);if(items.length!==1||items[0].variants[0].id!=='Alpine-2')throw Error('Review version mismatch');ids=items.map(i=>i.variants[0].id);try{state={...state,...JSON.parse(localStorage.getItem(draftKey)||'{}')}}catch{}
 const letters=params.get('r2');if(letters&&/^[KFX-]{1}$/.test(letters)&&letters!==encode())ids.forEach((id,n)=>{if(verdict(id)!==letters[n])state.answers[id]=letters[n]});
 if(!params.has('at')&&['two','body','post','answers','alpine','first'].includes(location.hash.slice(1)))params.set('at',location.hash.slice(1));
 render();
}).catch(()=>$('#items').textContent='The review could not load. Please refresh.');
