'use strict';
const Answers=(()=>{
 const labels={
  'Two-ways':['Original three','Two ways'],
  'On-body':['Original three','On body'],
  'In-the-post':['Original three','In the post'],
  'Alpine':['Alpine · first cut','Alpine'],
  'Alpine-2':['Alpine · flower cut, original music','Alpine']
 };
 const verdict=(s,k)=>{
  const v=s.answers?.[s.ids.indexOf(k)]||'-';
  return s.notes?.[k]?.trim()&&v!=='X'?'F':v;
 };
 const names={K:'Keep',X:'Kill',F:'Flag','-':'Unanswered'};
 const round=s=>[...new Set(s.ids.map(k=>labels[k]?.[0]||'Other round'))].join(' / ');
 const score=(s,k)=>{
  const n=s.ids.indexOf(k);
  for(const prop of ['scores','ratings','score','rating']){
   const x=s[prop],value=Array.isArray(x)?x[n]:typeof x==='object'?x?.[k]:s.ids.length===1?x:undefined;
   if(typeof value==='number'||(typeof value==='string'&&value.trim()))return value;
  }
  return null;
 };
 function scrub(value){
  let text=String(value).replace(/(?:https?:\/\/|www\.|applenotes:|codex:|textdb\.dev\/|[\w.-]+\.github\.io\/)\S+/gi,'[link removed]')
   .replace(/(?:#|\b)(?:vote|api[_-]?key|access[_-]?token|key|auth|token|secret|password)\s*[=:]\s*[^\s&]+/gi,'[private value removed]')
   .replace(/\bBearer\s+\S+/gi,'[private value removed]').replace(/\b(?:qc-)?[a-f\d]{24,}\b/gi,'[private value removed]');
  if(code)text=text.split(code).join('[private value removed]');
  return text;
 }
 function build(rows,draft){
  const entries=rows.slice().sort((a,b)=>new Date(b.ts)-new Date(a.ts));
  if(draft?.dirty?.length){
   const d=draft.draft;
   entries.unshift({pending:true,ids:['Alpine-2'],answers:d.vote,pick:d.vote,notes:{'Alpine-2':d.note},overall:d.overall,name:d.name||'Anonymous',scores:draft.base?.scores,ratings:draft.base?.ratings});
  }
  const lines=['⭐[17] Venture Archives · Navy Pinstripe'];
  for(const s of entries){
   lines.push('',round(s)+(s.pending?' · current unsynced draft':' · saved')+(s.name&&s.name!=='Anonymous'?' · '+s.name:''));
   for(const k of s.ids){
    const v=verdict(s,k),num=score(s,k);
    let line=(labels[k]?.[1]||k)+' ['+k+'] · '+(names[v]||'Unanswered');
    if(num!==null)line+=' · Score '+num;
    if(s.pick==='K'&&v==='F')line+=' (Keep selected, note flags this cut)';
    lines.push(line);
    if(s.notes?.[k]?.trim())lines.push('Note — '+s.notes[k]);
   }
   if(s.overall?.trim())lines.push('Overall — '+s.overall);
  }
  return entries.length?scrub(lines.join('\n')):'';
 }
 function buttons(getText){
  const pane=document.getElementById('copy-panel'),msg=document.getElementById('copied'),area=document.getElementById('copy-fallback');
  const select=()=>{area.focus({preventScroll:true});area.select();area.setSelectionRange(0,area.value.length)};
  document.getElementById('select-copy').onclick=select;
  document.getElementById('dismiss-copy').onclick=()=>{pane.hidden=true;area.value='';msg.textContent=''};
  let timer;
  document.querySelectorAll('[data-copy]').forEach(button=>{
   button.disabled=false;
   button.onclick=async()=>{
    const text=getText();
    clearTimeout(timer);pane.hidden=true;
    if(!text){msg.textContent='No answers available yet.';return}
    try{
     await navigator.clipboard.writeText(text);
     msg.textContent='Answers copied';timer=setTimeout(()=>msg.textContent='',3800);
    }catch{
     area.value=text;pane.hidden=false;msg.textContent='Select the text and choose Copy.';
     select();
    }
   };
  });
 }
 async function draftKey(){
  const bytes=new TextEncoder().encode(CONFIG.id+'|'+code);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('').slice(0,32);
  return scope+':alpine2:autosave:'+hash;
 }
 return {build,buttons,round,score,draftKey,labels,names,verdict};
})();
