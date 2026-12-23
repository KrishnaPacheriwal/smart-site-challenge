// Live part: teams on phones, one host screen, scores sent while the game runs. Nothing is stored after a game.
// Messages travel through two free public MQTT relays at once, so one can fail without stopping the class.
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const mmss=s=>Math.floor(s/60)+' min '+String(Math.floor(s%60)).padStart(2,'0')+' s';
const INFO=[{n:'Survey the site',time:'7:30',tool:'Drone survey'},{n:'Find the clashes',time:'9:30',tool:'BIM model'},{n:'Run the 4D plan',time:'12:00',tool:'4D plan'},{n:'Follow the thread',time:'15:30',tool:'Digital thread'},{n:'Keep the crew safe',time:'18:30',tool:'AI camera'}];
const Live=(()=>{
const RELAYS=window.__relays||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'],ROOT='smart-site-challenge-vkr-9f3c/',HOST=location.hash=='#host'||/\/host(\/|\/index\.html)?$/.test(location.pathname);
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
const BAD=/(fuck|shit|bitch|cunt|nigg|rape|porn|madarch|bhench|behench|gandu|bhosd|randi)/i;
const links=[];const send=(t,o)=>links.forEach(c=>c.publish(ROOT+t,o==null?'':JSON.stringify(o),{qos:1,retain:true}));
let wasUp=0;const status=()=>{const up=links.some(c=>c.connected);if(up)wasUp=1;clearTimeout(status.t);if(up)$('net').hidden=true;else status.t=setTimeout(()=>{$('net').textContent=wasUp?'Connection lost. Trying again.':'Connecting. Please check the internet.';$('net').hidden=false},4000)};
const open=(subs,on)=>{for(const u of RELAYS){const c=mqtt.connect(u,{clientId:'ssc-'+uid(),clean:true,keepalive:25,reconnectPeriod:2500,connectTimeout:9000});links.push(c);c.on('connect',()=>{c.subscribe(subs.map(x=>ROOT+x),{qos:1});status();api.up?.()});c.on('close',status);c.on('error',()=>{});c.on('message',(t,b,pk)=>{const s=b.toString();if(!s||s.length>9000)return;let o;try{o=JSON.parse(s)}catch(e){return}if(o&&typeof o=='object')on(t.slice(ROOT.length),o,pk.retain)})}status()};
const rank=a=>a.sort((x,y)=>y.p-x.p||x.c-y.c||(x.t<y.t?-1:1));
const num=(v,m)=>Math.max(0,Math.min(m,Math.round(+v)||0));
const api={up:null};

// ---------- team phone ----------
let me=store.get('ssc-me',null),st=null,shown='';
const mine=()=>st?st.r.findIndex(r=>r.i==me?.id):-1;
const tell=()=>me&&send('t/'+me.id,{g:me.g,i:me.id,t:me.team,s:me.s,c:Math.round(me.secs),q:me.q=(me.q||0)+1});
const paint=()=>{const i=mine(),n=st?.r.length||0,end=st?.ph=='end',th=['th','st','nd','rd'],ord=k=>k+(k%100>10&&k%100<14?'th':th[k%10]||'th');
 document.querySelectorAll('[data-place]').forEach(e=>e.textContent=i<0?(me?.solo&&e.tagName=='H2'?'Hospital finished':''):e.tagName=='H2'?(end?(i?`You finished ${ord(i+1)}`:'You won'):`You are ${ord(i+1)} of ${n}`):`You are ${ord(i+1)} of ${n} now`);
 const w=document.querySelector('[data-wait]');if(w){const left=st?st.r.filter(r=>r.l<5).length:0;w.textContent=me?.solo?'':end?'Final result':left?left+(left>1?' teams are':' team is')+' still playing. The list moves until they finish.':'All teams have finished. Look at the big screen.'}
 const l=document.querySelector('[data-list]');if(l){l.hidden=!st||me?.solo;l.innerHTML=st?st.r.map((r,k)=>`<li class="${r.i==me?.id?'me':''}"><strong>${k+1}</strong><span>${esc(r.t)}</span><small>${r.l<5&&!end?'level '+(+r.l+1):mmss(+r.c)}</small><b>${+r.p}</b></li>`).join(''):''}
 const s=$('solo');if(s){s.hidden=!me?.solo;s.onclick=()=>{me=null;keepMe();Game.leave()}}};
const keepMe=()=>store.set('ssc-me',me);
const fresh=g=>{me={id:uid(),team:me.team,g,s:[],secs:0,q:0};keepMe();tell()};
const wait=(t,x)=>{const k=t+x;if(shown==k&&Game.at==-2)return;shown=k;Game.room(`<h2>${t}</h2><p>${x}</p><div class="g2" style="grid-template-columns:auto"><button type="button" id="chg">Change team name</button></div>`);$('chg').onclick=()=>Live.quit()};
const play=()=>{shown='';if(me.s.length||me.on)return Game.start(me);me.on=1;keepMe();Game.count(()=>Game.start(me))};
const react=()=>{if(!me||me.solo||!st)return;
 if(st.k?.includes(me.id)){me=null;keepMe();Game.leave();$('jmsg').textContent='The host removed this team name. Choose another one.';return}
 if(me.g!=st.g){if(st.ph=='end'){wait('The game has ended',esc(me.team)+' can join the next one. Keep this page open.');return}fresh(st.g)}
 if(st.ph=='lobby')wait('You are in',`<strong>${esc(me.team)}</strong>, look at the big screen. The game starts soon.`);
 else if(st.ph=='play'){if(Game.at<0&&(Game.at!=-2||shown))play()}
 else if(Game.at!=5){if(me.s.length)Game.start({...me,s:[...me.s,0,0,0,0,0].slice(0,5)});else wait('The game has ended','Wait here for the next one.')}
 paint()};
const phone=()=>{open(['h'],(t,o,kept)=>{if(t!='h'||typeof o.g!='string'||!Array.isArray(o.r))return;if(st&&o.g==st.g&&o.q<=st.q)return;if(st&&o.g!=st.g&&o.b<st.b)return;if(kept&&Date.now()-o.at>9e4)return;st=o;react()});api.up=()=>me&&!me.solo&&tell();
 $('team').value=me?.team||store.get('ssc-team','');
 const noHost=()=>{if(st||!me||me.solo)return;Game.room('<h2>Waiting for the host</h2><p>The game opens here when the big screen is ready.</p><div class="g2"><button type="button" id="chg">Change team name</button><button type="button" id="sol">Practise alone</button></div>');shown='x';$('chg').onclick=()=>Live.quit();$('sol').onclick=()=>{me.solo=1;keepMe();shown='';play()}};
 $('join').onsubmit=e=>{e.preventDefault();const t=$('team').value.replace(/\s+/g,' ').trim();if(!t)return $('team').focus();if(BAD.test(t)){$('jmsg').textContent='Please choose another team name.';return}if(st&&st.ph!='end'&&st.r.some(r=>r.t.toLowerCase()==t.toLowerCase())){$('jmsg').textContent='Another team has this name. Please choose a different one.';return}
  store.set('ssc-team',t);Game.wake();me={id:uid(),team:t,g:st?.g||'',s:[],secs:0,q:0};keepMe();if(st){tell();react()}else noHost()};
 if(me){if(me.solo)me.s.length&&me.s.length<5?Game.start(me):me=null;else noHost();addEventListener('pointerdown',()=>Game.wake(),{once:true})}};

// ---------- host screen ----------
let H=null;const T=new Map();let dirty=0,kicks=new Set();
const rows=()=>rank([...T.values()].map(t=>({i:t.i,t:t.t,p:t.s.reduce((a,b)=>a+b,0),c:t.c,l:t.s.length,s:t.s})));
const cast=()=>{H.q++;H.at=Date.now();store.set('ssc-host',{...H,T:[...T.values()]});send('h',{g:H.g,b:H.b,q:H.q,at:H.at,ph:H.ph,k:[...kicks],r:rows().map(({s,...r})=>r)})};
const url=location.origin+location.pathname.replace(/(host\/?)?(index\.html)?$/,'');
const lobby=()=>{Game.host('lobby');const q=qrcode(0,'M');q.addData(url);q.make();$('stagebox').innerHTML=`<div class="wait"><div class="scan"><b>Scan to join</b><div role="img" aria-label="QR code to join">${q.createSvgTag({cellSize:4,margin:0,scalable:true})}</div><span>${esc(url.replace(/^https?:\/\//,'').replace(/\/$/,''))}</span></div><div class="teams"><h2 id="tn" role="status"></h2><div id="chips"></div><button type="button" class="go" id="go">Start the game</button><p>Click a team name to remove it.</p></div></div>`;$('go').onclick=()=>{H.ph='play';H.t0=Date.now();Game.wake();Game.boom();show();cast()};$('chips').onclick=e=>{const b=e.target.closest('button');if(!b)return;kicks.add(b.dataset.i);T.delete(b.dataset.i);send('t/'+b.dataset.i,null);draw();cast()}};
const setChips=()=>{const have=new Map([...$('chips').children].map(b=>[b.dataset.i,b]));for(const[i,b]of have)if(!T.has(i))b.remove();for(const t of T.values())if(!have.has(t.i)){const b=document.createElement('button');b.type='button';b.dataset.i=t.i;b.textContent=t.t;b.title='Remove this team';$('chips').append(b)}$('tn').textContent=T.size?T.size+(T.size>1?' teams are in':' team is in'):'Waiting for teams';$('go').disabled=!T.size;$('go').style.opacity=T.size?1:.4};
let stageAt=-1;const race=()=>{const L=rows(),box=$('stagebox');let ol=box.querySelector('.race');if(!ol){box.innerHTML='<ol class="race"></ol>';ol=box.firstChild;stageAt=-1}
 const h=Math.max(46,Math.min(92,(innerHeight-box.getBoundingClientRect().top-24)/Math.max(L.length,5)));ol.style.setProperty('--h',h+'px');ol.style.height=h*L.length+'px';
 const have=new Map([...ol.children].map(e=>[e.dataset.i,e]));L.forEach((r,k)=>{let e=have.get(r.i);if(!e){e=document.createElement('li');e.dataset.i=r.i;e.innerHTML='<div><span class="n"></span><span class="t"></span><span class="b">'+'<i><u style="width:0"></u></i>'.repeat(5)+'</span><span class="w"></span><span class="p"></span></div>';e.querySelector('.t').textContent=r.t;ol.append(e)}have.delete(r.i);e.style.transform=`translateY(${k*h}px)`;e.classList.toggle('top',!k&&r.p>0);e.querySelector('.n').textContent=k+1;e.querySelector('.p').textContent=r.p;e.querySelector('.w').textContent=r.l<5?'Level '+(r.l+1):mmss(r.c);e.querySelectorAll('u').forEach((u,j)=>u.style.width=(r.s[j]||0)+'%')});for(const e of have.values())e.remove();
 const p=L.length?L.reduce((a,r)=>a+r.l,0)/L.length:0;if(p!=stageAt){stageAt=p;Game.host('play',p)}};
const podium=()=>{const L=rows(),z=(r,k)=>r?`<div class="s${k}"><strong>${esc(r.t)}</strong><span><b>${k}</b>${r.p} points<small>${mmss(r.c)}</small></span></div>`:'<div></div>';Game.host('end');$('stagebox').innerHTML=`<div class="podium"><div class="steps">${z(L[1],2)}${z(L[0],1)}${z(L[2],3)}</div><ol class="rest" start="4">${L.slice(3).map((r,k)=>`<li><span>${k+4}</span><span>${esc(r.t)} <small>${mmss(r.c)}</small></span><span>${r.p}</span></li>`).join('')}</ol></div>`;[400,2000].forEach(t=>setTimeout(()=>H.ph=='end'&&Game.boom(),t));setTimeout(()=>H.ph=='end'&&Game.party(),3800)};
const draw=()=>{if(H.ph=='lobby')setChips();else if(H.ph=='play')race()};
const show=()=>{const p=H.ph;$('stop').hidden=p!='play';$('again').hidden=p!='end';$('hs1').hidden=$('hs2').hidden=p!='play';if(p=='lobby')lobby();if(p=='end')podium();else{if(p=='play')$('stagebox').innerHTML='';draw()}};
const finish=()=>{if(H.ph!='play')return;H.ph='end';show();cast()};
const fresh2=()=>{for(const i of T.keys())send('t/'+i,null);T.clear();kicks=new Set();H={g:uid(),b:Date.now(),q:0,ph:'lobby',t0:0};show();cast()};
const host=()=>{$('site').hidden=true;$('host').hidden=false;const old=store.get('ssc-host',null);
 if(old&&Date.now()-old.at<3*36e5){const{T:a,...h}=old;H=h;for(const t of a||[])T.set(t.i,t);show()}else fresh2();
 open(['t/+'],(t,o)=>{const i=t.slice(2);if(o.x&&o.g===H.g&&H.ph=='lobby'&&T.delete(i)){send(t,null);draw();cast();return}if(o.g!==H.g||o.i!==i||!/^[0-9a-f]{16}$/.test(i)||kicks.has(i)||H.ph=='end'||typeof o.t!='string'||!Array.isArray(o.s)||o.s.length>5)return;const was=T.get(i);if(was&&(o.q<=was.q||o.s.length<was.s.length)||!was&&T.size>=60)return;const name=o.t.replace(/\s+/g,' ').trim().slice(0,20);if(!name||BAD.test(name))return;
  T.set(i,{i,t:was?.t||name,s:o.s.map(v=>num(v,100)),c:num(o.c,36000),q:num(o.q,1e9)});if(!was)Game.tick(620);draw();clearTimeout(dirty);dirty=setTimeout(()=>{cast();if(H.ph=='play'&&T.size&&[...T.values()].every(t=>t.s.length==5))setTimeout(()=>[...T.values()].every(t=>t.s.length==5)&&finish(),2500)},150)});
 api.up=cast;setInterval(()=>{if(H.ph=='play'){const s=Math.floor((Date.now()-H.t0)/1000);$('hs1').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');$('hs2').textContent=[...T.values()].filter(t=>t.s.length==5).length+' of '+T.size+' finished'}},500);setInterval(cast,12000);
 let sure=0;$('stop').onclick=()=>{if(sure){sure=0;$('stop').textContent='End game';finish()}else{sure=1;$('stop').textContent='Sure? End now';setTimeout(()=>{sure=0;$('stop').textContent='End game'},3000)}};
 $('again').onclick=fresh2;$('full').onclick=()=>{Game.wake();document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()?.catch(()=>{})};addEventListener('resize',draw);addEventListener('pointerdown',()=>Game.wake(),{once:true});navigator.wakeLock?.request('screen').catch(()=>{})};
addEventListener('hashchange',()=>location.reload());
return{report(run){if(!me)return;me.s=run.s.slice();me.secs=run.secs;keepMe();if(!me.solo)tell()},keep(run){if(me&&run.id==me.id&&run.s.length>=me.s.length&&me.s.length<5){me.secs=run.secs;keepMe()}},paint,quit(){if(me&&!me.solo&&!me.s.length&&(!st||st.ph=='lobby')&&st)send('t/'+me.id,{...{g:me.g,i:me.id},x:1});me=null;keepMe();shown='';Game.leave();$('jmsg').textContent='One phone for each team of 3 to 5.'},boot(){HOST?host():phone()}};
})();
