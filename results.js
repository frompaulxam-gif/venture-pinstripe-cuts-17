'use strict';
const $=s=>document.querySelector(s),html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let rows=[],version=0,key;
function draft(){try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
function display(){
 const ids=Object.keys(Answers.labels);
 const totals=Object.fromEntries(ids.map(id=>[id,{K:0,F:0,X:0}]));
 const people=rows.map(s=>{
  const body=s.ids.map(id=>{
   const note=s.notes?.[id]||'',v=Answers.verdict(s,id),score=Answers.score(s,id);
   if(totals[id]?.[v]!==undefined)totals[id][v]++;
   return '<tr><td>'+html(Answers.labels[id]?.[1]||id)+'<small>'+html(id)+'</small></td><td>'+html(Answers.names[v]||'Unanswered')+(score!==null?'<br>Score '+html(score):'')+'</td><td class="result-note">'+html(note)+'</td></tr>';
  }).join('');
  return '<section class="person"><h2>'+html(Answers.round(s))+'</h2><p class="muted">'+html(s.name)+' · '+html(new Date(s.ts).toLocaleString('en-GB'))+'</p><table><thead><tr><th>Item</th><th>Verdict</th><th>Notes</th></tr></thead><tbody>'+body+'</tbody></table>'+(s.overall?'<p class="result-note">'+html(s.overall)+'</p>':'')+'</section>';
 }).join('');
 $('#out').innerHTML='<h2>Totals · '+rows.length+(rows.length===1?' response':' responses')+'</h2><table><thead><tr><th>Item</th><th>Keep</th><th>Flag</th><th>Kill</th></tr></thead><tbody>'+ids.map(id=>'<tr><td>'+html(Answers.labels[id][1])+(id==='Alpine-2'?' · flower cut':id==='Alpine'?' · first cut':'')+'</td><td>'+totals[id].K+'</td><td>'+totals[id].F+'</td><td>'+totals[id].X+'</td></tr>').join('')+'</tbody></table>'+people;
}
function pending(){
 const data=draft(),z=$('#pending');
 z.hidden=!data?.dirty?.length;
 z.textContent=z.hidden?'':Answers.build([],data);
}
async function load(){
 const request=++version;
 $('#mode').textContent='Checking saved answers…';
 try{
  let data;
  if(CONFIG.store){
   const r=await fetch(CONFIG.store+'?t='+Date.now(),{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw Error('read');
   data=await r.json();
  }else data=JSON.parse(localStorage.getItem('paulqc:'+CONFIG.id+':submissions')||'{"submissions":[]}');
  if(!Array.isArray(data.submissions))throw Error('format');
  if(version!==request)return;
  rows=data.submissions.sort((a,b)=>new Date(b.ts)-new Date(a.ts));
  $('#mode').textContent=CONFIG.store?'Saved online':'Saved on this device';
  display();
 }catch{
  if(version!==request)return;
  if(!rows.length)rows=draft()?.savedRows||[];
  $('#mode').textContent=rows.length?'Showing the last saved answers. Refresh to retry.':'Couldn’t check saved answers. Refresh to retry.';
  display();
 }
 pending();
}
async function start(){
 key=await Answers.draftKey();
 Answers.buttons(()=>Answers.build(rows,draft()));
 $('#refresh').onclick=load;
 window.addEventListener('pageshow',e=>{if(e.persisted)load()});
 window.addEventListener('storage',e=>{if(e.key===key)pending()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
 load();
}
start();
