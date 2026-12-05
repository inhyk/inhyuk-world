import {SECTIONS,HELP,COURSE,FLOOR,CEILING,SIZE,SPEED,DURATION,createGame,press,release,tick,retry} from './core.mjs';
const $=id=>document.getElementById(id), canvas=$('game'),ctx=canvas.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const key='dash-factory-v1';let record={best:0,coins:[]};
try{const r=JSON.parse(localStorage.getItem(key));if(Number.isFinite(r?.best))record.best=Math.min(100,Math.max(0,r.best));if(Array.isArray(r?.coins))record.coins=r.coins.filter(n=>[0,1,2].includes(n));}catch{}
let g=createGame(),last=0,acc=0,trail=[],audio=null,sound=false,lastBeat=-1,saveMark=record.best;
const icons={cube:'큐브',ship:'비행선',ball:'공',robot:'로봇',wave:'웨이브',spider:'스파이더',swing:'스윙'};
SECTIONS.forEach((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=`${Math.round(s.at/90*100)}% ${s.name}`;$('section').append(o);});
function save(){try{localStorage.setItem(key,JSON.stringify(record));}catch{}}
function fit(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);}
new ResizeObserver(fit).observe(canvas);fit();
function show(){
  const state=g.status;$('overlay').hidden=state==='playing';$('options').hidden=state!=='ready';$('menu').hidden=state==='ready';
  const h={ready:['DASH','가시를 넘고, 중력을 뒤집고, 빛이 되어 날아봐.','시작하기 ▶'],dead:['다시 도전!',`${Math.floor(g.t/DURATION*100)}% 도착 / ${g.practice?'체크포인트에서 이어가요.':'한 번 더 해볼까요?'}`,'재도전 ↻'],paused:['잠깐 쉬기',HELP[g.mode],'계속하기 ▶'],won:['COMPLETE! ',g.practice?'연습 완료! 일반 모드로도 도전해봐요.':'90초의 공장을 통과했어요!','처음부터 ↻']}[state];
  if(h){$('title').textContent=h[0];if(state==='ready'){const s=document.createElement('span');s.textContent='변신의 공장';$('title').append(s);}$('message').textContent=h[1];$('start').textContent=h[2];}
  $('eyebrow').textContent=g.practice?'PRACTICE / 연습 기록':'DASH / 변신의 공장';
  $('record').textContent=`일반 최고 ${Math.floor(record.best)}% / 모은 코인 ${record.coins.length}/3`;
  $('pause').textContent=state==='paused'?'▶':'Ⅱ';$('pause').setAttribute('aria-label',state==='paused'?'계속하기':'일시정지');
}
function start(){
  if(g.status==='paused')g.status='playing';
  else if(g.status==='ready'){g=createGame($('practice').checked,Number($('section').value));g.status='playing';trail=[];}
  else {retry(g,g.status==='won');trail=[];}
  last=0;acc=0;lastBeat=-1;show();canvas.focus();
}
$('start').onclick=start;
$('menu').onclick=()=>{release(g);g=createGame();trail=[];show();};
$('practice').onchange=()=>{$('section').disabled=!$('practice').checked;};
function pause(){if(g.status==='playing'){release(g);g.status='paused';show();}else if(g.status==='paused')start();}
$('pause').onclick=pause;
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('stage').requestFullscreen();}catch{}};
function tone(freq,duration=.1,type='square',vol=.025){if(!audio||!sound||g.status!=='playing')return;const o=audio.createOscillator(),v=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);v.gain.setValueAtTime(vol,audio.currentTime);v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(v);v.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}
$('sound').onclick=async()=>{try{audio??=new AudioContext();await audio.resume();sound=!sound;}catch{sound=false;}$('sound').textContent=`소리 ${sound?'ON':'OFF'}`;$('sound').setAttribute('aria-pressed',String(sound));};
function down(e){e.preventDefault();if(g.status==='playing'){press(g);canvas.focus();}}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);down(e);});
for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>release(g));
window.addEventListener('keydown',e=>{
  if(e.target.matches('button,input,select,a'))return;
  if(['Space','ArrowUp','KeyW'].includes(e.code)){e.preventDefault();if(e.repeat)return;if(g.status==='playing')press(g);else start();}
  if(e.code==='KeyR'){e.preventDefault();retry(g);trail=[];show();}
  if(['KeyP','Escape'].includes(e.code)){e.preventDefault();pause();}
});
window.addEventListener('keyup',e=>{if(['Space','ArrowUp','KeyW'].includes(e.code))release(g);});
window.addEventListener('blur',()=>{if(g.status==='playing')pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&g.status==='playing')pause();});
const polygon=(points,fill,stroke)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}};
function gear(x,y,r,t,color){ctx.save();ctx.translate(x,y);ctx.rotate(t);const ps=[];for(let i=0;i<48;i++){const a=i/48*Math.PI*2,rad=i%4<2?r:r*.8;ps.push([Math.cos(a)*rad,Math.sin(a)*rad]);}polygon(ps,color,'#1a1220');ctx.beginPath();ctx.arc(0,0,r*.52,0,Math.PI*2);ctx.fillStyle='#251b29';ctx.fill();ctx.beginPath();ctx.arc(0,0,r*.22,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.restore();}
function draw(){
  const w=canvas.width,h=canvas.height,viewW=w/h<1.2?640:1024,scale=w/viewW,viewH=h/scale;
  ctx.setTransform(scale,0,0,scale,0,0);
  const offsetY=(viewH-512)/2;ctx.fillStyle='#1b1020';ctx.fillRect(0,0,viewW,viewH);ctx.translate(0,offsetY);
  const s=SECTIONS[g.section],t=g.t,beat=reduced?0:Math.pow(Math.max(0,1-((t*140/60)%1)),3),px=viewW*.23,cam=g.x-px;
  const grad=ctx.createLinearGradient(0,0,0,512);grad.addColorStop(0,'#27172f');grad.addColorStop(.7,'#512031');grad.addColorStop(1,'#b94627');ctx.fillStyle=grad;ctx.fillRect(0,-offsetY,viewW,viewH);
  // Parallax girders, pipes and machines fill the factory beyond the track.
  ctx.globalAlpha=.35;ctx.strokeStyle=s.color;ctx.lineWidth=3;
  for(let i=-1;i<viewW/150+2;i++){const x=i*150-(cam*.23%150);ctx.strokeRect(x,100,110,300);ctx.beginPath();ctx.moveTo(x,100);ctx.lineTo(x+110,400);ctx.moveTo(x+110,100);ctx.lineTo(x,400);ctx.stroke();}
  ctx.globalAlpha=1;
  for(let i=-1;i<viewW/300+1;i++)gear(i*300-(cam*.1%300),280,85,t*.3,'#542b3c');
  if(t>49&&t<79){ // A distant factory sentinel, purely decorative.
    const x=viewW*.77,y=215;ctx.fillStyle='#1b1322';ctx.fillRect(x-95,y-95,190,160);polygon([[x-95,y-95],[x-130,y-145],[x-35,y-100]],'#1b1322');polygon([[x+95,y-95],[x+130,y-145],[x+35,y-100]],'#1b1322');ctx.fillStyle=s.color;ctx.fillRect(x-60,y-45,35,18);ctx.fillRect(x+25,y-45,35,18);polygon([[x-45,y+20],[x,y+55],[x+45,y+20]],'#ff8039');}
  ctx.save();
  if(s.turn&&!reduced){const f=Math.min(1,(t-s.at)*2,(SECTIONS[g.section+1].at-t)*2);ctx.translate(px,240);ctx.rotate(-Math.PI/2*Math.max(0,f));ctx.translate(-px,-240);}
  ctx.fillStyle='#201521';ctx.fillRect(-viewW,CEILING-60,viewW*3,60);ctx.fillRect(-viewW,FLOOR,viewW*3,viewH+100);
  ctx.strokeStyle=s.color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-viewW,CEILING);ctx.lineTo(viewW*2,CEILING);ctx.moveTo(-viewW,FLOOR);ctx.lineTo(viewW*2,FLOOR);ctx.stroke();
  for(let i=-1;i<viewW/48+2;i++){const x=i*48-(cam%48);ctx.fillStyle='#542c31';ctx.fillRect(x,FLOOR+10,40,26);ctx.fillStyle='#2c1b2b';ctx.fillRect(x+4,FLOOR+14,32,18);}
  // Mode gates display ahead of each transition.
  SECTIONS.forEach((section,i)=>{if(!i)return;const x=section.at*SPEED-cam;if(x< -80||x>viewW+80)return;ctx.save();ctx.strokeStyle=section.color;ctx.fillStyle=section.color+'26';ctx.lineWidth=7;ctx.beginPath();ctx.ellipse(x,240,20,145,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillStyle=section.color;ctx.fillText(section.mode.toUpperCase(),x,80);ctx.restore();});
  for(const o of COURSE.obstacles){const x=o.x-cam;if(x>viewW+160)break;if(x+o.w< -160)continue;
    if(o.kind==='spike'){const y=o.up?o.y:o.y+o.h;polygon([[x,y],[x+o.w/2,o.up?o.y+o.h:o.y],[x+o.w,y]],'#251526',s.color);polygon([[x+8,y+(o.up?5:-5)],[x+o.w/2,o.up?o.y+o.h-10:o.y+10],[x+o.w-8,y+(o.up?5:-5)]],s.color);}
    else {ctx.strokeStyle='#5e3645';ctx.lineWidth=12;ctx.beginPath();const cy=o.y+o.h/2;ctx.moveTo(x+o.w/2,o.up?CEILING:FLOOR);ctx.lineTo(x+o.w/2,cy);ctx.stroke();gear(x+o.w/2,cy,Math.min(o.w,o.h)/2,t*(o.up?-4:4),s.color);}
  }
  COURSE.orbs.forEach((o,i)=>{const x=o.x-cam;if(x< -50||x>viewW+50||g.usedOrbs.includes(i))return;ctx.beginPath();ctx.arc(x,o.y,14+beat*3,0,Math.PI*2);ctx.strokeStyle='#fff98c';ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.arc(x,o.y,7,0,Math.PI*2);ctx.fillStyle='#ffcf52';ctx.fill();});
  COURSE.coins.forEach(c=>{if(g.coins.includes(c.id))return;const x=c.x-cam;if(x< -30||x>viewW+30)return;ctx.save();ctx.translate(x,c.y);ctx.scale(.8+Math.sin(t*4)*.2,1);ctx.beginPath();ctx.arc(0,0,16,0,Math.PI*2);ctx.fillStyle='#eeb22b';ctx.fill();ctx.strokeStyle='#fff5a1';ctx.lineWidth=3;ctx.stroke();ctx.font='bold 20px system-ui';ctx.fillStyle='#fff8bc';ctx.textAlign='center';ctx.fillText('★',0,7);ctx.restore();});
  if(!reduced){ctx.strokeStyle='#ccff68';ctx.lineWidth=g.mode==='wave'?5:3;ctx.beginPath();trail.forEach((p,i)=>{const x=p.x-cam+SIZE/2;if(i)ctx.lineTo(x,p.y+SIZE/2);else ctx.moveTo(x,p.y+SIZE/2);});ctx.globalAlpha=.6;ctx.stroke();ctx.globalAlpha=1;}
  ctx.save();ctx.translate(px+SIZE/2,g.y+SIZE/2);ctx.lineWidth=2.5;ctx.strokeStyle='#132416';ctx.fillStyle='#caff66';
  if(g.status==='dead'){ctx.rotate(t*9);for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.fillRect(Math.cos(a)*30,Math.sin(a)*30,7,7);}}
  else if(g.mode==='wave'){ctx.rotate(g.held?-.65:.65);polygon([[-18,-13],[20,0],[-18,13],[-10,0]],'#caff66','#efffc9');}
  else if(g.mode==='ship'){ctx.rotate(g.vy*.0008);polygon([[-23,-5],[-7,-5],[-7,-16],[11,-16],[11,-5],[24,-5],[10,14],[-16,14]],'#caff66','#152e1c');ctx.fillStyle='#46c5ee';ctx.fillRect(-3,-12,10,9);}
  else if(g.mode==='swing'||g.mode==='ball'){ctx.rotate(g.rotation);gear(0,0,18,0,'#caff66');ctx.fillStyle='#76d7f8';ctx.fillRect(-6,-6,12,12);}
  else if(g.mode==='spider'){for(let i=-1;i<=1;i+=2){ctx.beginPath();ctx.moveTo(i*8,-8);ctx.lineTo(i*22,2);ctx.lineTo(i*17,15);ctx.moveTo(i*8,2);ctx.lineTo(i*25,12);ctx.lineTo(i*21,20);ctx.strokeStyle='#caff66';ctx.stroke();}ctx.fillRect(-13,-12,26,22);ctx.fillStyle='#21162b';ctx.fillRect(-8,-7,5,7);ctx.fillRect(4,-7,5,7);}
  else{ctx.rotate(groundedAngle());ctx.fillRect(-14,-14,28,28);ctx.strokeRect(-14,-14,28,28);ctx.fillStyle='#233c38';ctx.fillRect(-8,-8,5,7);ctx.fillRect(4,-8,5,7);ctx.fillRect(-7,5,14,4);if(g.mode==='robot'){ctx.fillStyle='#caff66';ctx.fillRect(-14,16,10,8);ctx.fillRect(4,16,10,8);}}
  ctx.restore();ctx.restore();
  if(t>79&&t<85){ctx.textAlign='center';ctx.font='900 85px system-ui';ctx.fillStyle=`rgba(255,240,170,${.2+beat*.5})`;ctx.fillText(String(Math.max(1,3-Math.floor((t-79)/2))),viewW*.67,260);}
  if(t>85){ctx.textAlign='center';ctx.font='900 64px system-ui';ctx.fillStyle='#fff1ae35';ctx.fillText('DASH!',viewW*.68,220);}
  ctx.fillStyle=s.color;ctx.globalAlpha=.04+beat*.035;ctx.fillRect(0,0,viewW,512);ctx.globalAlpha=1;
}
function groundedAngle(){return ['cube','robot'].includes(g.mode)&&g.y>=FLOOR-SIZE?0:g.rotation;}
function frame(now){
  const dt=last?Math.min((now-last)/1000,.08):0;last=now;
  if(g.status==='playing'){
    acc+=dt;while(acc>=1/120&&g.status==='playing'){tick(g,1/120);acc-=1/120;}
    trail.push({x:g.x,y:g.y});if(trail.length>28)trail.shift();
    const beat=Math.floor(g.t*140/60*2);if(beat!==lastBeat){lastBeat=beat;tone(beat%4===0?65:beat%2===0?130:[262,311,392,466][Math.floor(beat/8)%4],.09,beat%2?'triangle':'sawtooth');}
    if(!g.practice){record.best=Math.max(record.best,g.best);if(Math.floor(record.best)>Math.floor(saveMark)){save();saveMark=record.best;}}
    if(g.status==='dead'||g.status==='won'){release(g);if(g.status==='won'&&!g.practice){record.coins=[...new Set([...record.coins,...g.coins])];save();}show();}
  }
  $('attempt').textContent=`${g.practice?'연습 / ':''}ATTEMPT ${g.attempts}`;$('percent').textContent=`${Math.floor(g.t/DURATION*100)}%`;$('progress').style.width=`${g.t/DURATION*100}%`;
  $('mode').textContent=icons[g.mode];$('help').textContent=HELP[g.mode];$('coins').textContent=[0,1,2].map(i=>g.coins.includes(i)?'●':'○').join(' ');$('best').textContent=`일반 최고 ${Math.floor(record.best)}%`;
  draw();requestAnimationFrame(frame);
}
window.render_game_to_text=()=>JSON.stringify({status:g.status,mode:g.mode,section:g.section,time:g.t,x:g.x,y:g.y,vy:g.vy,gravity:g.gravity,practice:g.practice,checkpoint:g.checkpoint,attempts:g.attempts,coins:g.coins,best:record.best,progress:g.t/DURATION*100});
show();requestAnimationFrame(frame);
