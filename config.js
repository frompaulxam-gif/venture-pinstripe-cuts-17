'use strict';
const params=new URLSearchParams(location.hash.slice(1)), sessionName='venture-review-17-session';
let code=params.get('vote')||'';
try{
 if(!code)code=sessionStorage.getItem(sessionName)||'';
 if(/^[a-f0-9]{32}$/.test(code))sessionStorage.setItem(sessionName,code);
}catch{}
if(!/^[a-f0-9]{32}$/.test(code))code='';
const CONFIG={id:'venture-pinstripe-cuts-17',title:'Navy Pinstripe',store:code?'https://textdb.dev/api/data/qc-'+code:''};
const scope='paulqc:'+CONFIG.id+(code?':linked':'');
function linkBallot(){
 document.querySelectorAll('[data-ballot]').forEach(a=>a.hash=code?'vote='+code:'');
}
linkBallot();
