import fs from 'fs';fs.mkdirSync('shots',{recursive:true});
const D='http://localhost:4444',w=ms=>new Promise(r=>setTimeout(r,ms));
const call=async(m,p,b)=>{const r=await fetch(D+p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined});const j=await r.json();if(j.value&&j.value.error)throw Error(j.value.error+': '+String(j.value.message).slice(0,160));return j.value};
let s;for(let i=0;i<4&&!s;i++)try{s=await call('POST','/session',{capabilities:{alwaysMatch:{browserName:'Safari',platformName:'iOS','safari:useSimulator':true}}})}catch(e){console.log('start',e.message);await w(8000)}
if(!s)process.exit(1);const S='/session/'+s.sessionId;console.log(s.capabilities.platformName,s.capabilities['safari:platformVersion'],s.capabilities['safari:deviceName']);
const js=(c)=>call('POST',S+'/execute/sync',{script:c,args:[]});
const probe=async(name,url,tweak)=>{try{for(let i=0;i<3;i++){await call('POST',S+'/url',{url});await w(2500);if(await js("return !!document.querySelector('[data-play]')"))break;console.log(name,'no button yet',(await js('return document.title')))}
 await js("window.__e=[];document.addEventListener('click',function(e){__e.push('CLICK:'+(e.target.className&&e.target.className.baseVal===undefined?e.target.className:e.target.tagName)+(e.isTrusted?'+':'-'))},true);var P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){var p=P.call(this);p.catch(function(x){__e.push('REFUSED:'+x.name)});return p};var v=document.querySelector('[data-film] video');"+(tweak||'')+"['loadstart','loadedmetadata','canplay','play','playing','waiting','stalled','suspend','error','abort','emptied'].forEach(function(n){v.addEventListener(n,function(){__e.push(n)})});v.querySelectorAll('source').forEach(function(x){x.addEventListener('error',function(){__e.push('SOURCE-ERROR')})});return 1");
 await js("document.documentElement.style.scrollBehavior='auto';document.querySelector('[data-film]').scrollIntoView({block:'center'});return 1");await w(700);
 const r=await js("var r=document.querySelector('[data-play]').getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}");
 await call('POST',S+'/actions',{actions:[{type:'pointer',id:'f1',parameters:{pointerType:'touch'},actions:[{type:'pointerMove',duration:0,x:r.x,y:r.y},{type:'pointerDown',button:0},{type:'pause',duration:80},{type:'pointerUp',button:0}]}]});
 for(const t of [2500,4500]){await w(t);console.log(name.padEnd(22),JSON.stringify(await js("var v=document.querySelector('[data-film] video');return{t:+v.currentTime.toFixed(1),dur:v.duration,paused:v.paused,ready:v.readyState,net:v.networkState,err:v.error&&(v.error.code+' '+v.error.message),muted:v.muted,btn:!document.querySelector('[data-play]').hidden,src:v.currentSrc.split('/').pop(),ev:__e.join(' ')}")))}
 fs.writeFileSync('shots/'+name.replace(/\W+/g,'-')+'.png',Buffer.from(await call('GET',S+'/screenshot'),'base64'))}catch(e){console.log(name,'STOP',e.message)}};
const L='https://bkrdy.com/',H='http://localhost:8099/';
const M="v.muted=true;";
await probe('live with sound',L);
await probe('live muted',L,M);
await probe('live muted no captions',L,M+"v.querySelectorAll('track').forEach(function(x){x.remove()});");
await probe('live muted old film',L,M+"v.innerHTML='';v.src='/images/demo/v3/phone.mp4';");
await probe('local muted',H,M);
await probe('local muted safe file',H,M+"v.innerHTML='';v.src='/images/demo/v4/film-safe.mp4';");
await probe('local safe with sound',H,"v.innerHTML='';v.src='/images/demo/v4/film-safe.mp4';");
await call('DELETE',S).catch(()=>{});process.exit(0);
