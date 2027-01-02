import fs from 'fs';fs.mkdirSync('shots',{recursive:true});
const D='http://localhost:4444',w=ms=>new Promise(r=>setTimeout(r,ms));
const call=async(m,p,b)=>{const r=await fetch(D+p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined});const j=await r.json();if(j.value&&j.value.error)throw Error(j.value.error+': '+String(j.value.message).slice(0,160));return j.value};
let s;for(let i=0;i<4&&!s;i++)try{s=await call('POST','/session',{capabilities:{alwaysMatch:{browserName:'Safari',platformName:'iOS','safari:useSimulator':true}}})}catch(e){console.log('start',e.message);await w(8000)}
if(!s)process.exit(1);const S='/session/'+s.sessionId;console.log(s.capabilities.platformName,s.capabilities['safari:platformVersion'],s.capabilities['safari:deviceName']);
const js=(c)=>call('POST',S+'/execute/sync',{script:c,args:[]});
const probe=async(name,url,tweak)=>{try{for(let i=0;i<3;i++){await call('POST',S+'/url',{url});await w(2500);if(await js("return !!document.querySelector('[data-play]')"))break;console.log(name,'no button yet',(await js('return document.title')))}
 await js("window.__e=[];var v=document.querySelector('[data-film] video');"+(tweak||'')+"['loadstart','loadedmetadata','canplay','play','playing','waiting','stalled','suspend','error','abort','emptied'].forEach(function(n){v.addEventListener(n,function(){__e.push(n)})});v.querySelectorAll('source').forEach(function(x){x.addEventListener('error',function(){__e.push('SOURCE-ERROR')})});return 1");
 const el=await call('POST',S+'/element',{using:'css selector',value:'[data-play]'});await call('POST',S+'/element/'+Object.values(el)[0]+'/click',{});
 for(const t of [3000,5000]){await w(t);console.log(name.padEnd(22),JSON.stringify(await js("var v=document.querySelector('[data-film] video');return{t:+v.currentTime.toFixed(1),dur:v.duration,paused:v.paused,ready:v.readyState,net:v.networkState,err:v.error&&(v.error.code+' '+v.error.message),muted:v.muted,btn:!document.querySelector('[data-play]').hidden,src:v.currentSrc.split('/').pop(),ev:__e.join(' ')}")))}
 fs.writeFileSync('shots/'+name.replace(/\W+/g,'-')+'.png',Buffer.from(await call('GET',S+'/screenshot'),'base64'))}catch(e){console.log(name,'STOP',e.message)}};
const L='https://bkrdy.com/',H='http://localhost:8099/';
await probe('live as is',L);
await probe('local as is',H);
await probe('local no focus',H,"v.focus=function(){};");
await probe('local no captions',H,"v.querySelectorAll('track').forEach(function(x){x.remove()});");
await probe('local plain src',H,"v.innerHTML='';v.src='/images/demo/v4/film.mp4';");
await probe('local old phone film',H,"v.innerHTML='';v.src='/images/demo/v3/phone.mp4';");
await probe('live no captions',L,"v.querySelectorAll('track').forEach(function(x){x.remove()});");
await probe('live plain src',L,"v.innerHTML='';v.src='/images/demo/v4/film.mp4';");
await call('DELETE',S).catch(()=>{});process.exit(0);
