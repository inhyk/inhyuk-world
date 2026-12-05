// A deterministic, original course inspired by Dash's transformations.
// Coordinates: x grows right, y grows down. No original level data is included.
export const FLOOR = 420, CEILING = 60, SIZE = 28, SPEED = 360, DURATION = 90;
export const SECTIONS = [
  { at: 0, mode: 'cube', name: '공장 입구', color: '#ff7842' },
  { at: 10, mode: 'spider', name: '중력 통로', color: '#ef59ff', turn: true },
  { at: 18, mode: 'ship', name: '용암 비행', color: '#ffae38' },
  { at: 28, mode: 'swing', name: '스윙', color: '#55f5e0' },
  { at: 40, mode: 'ball', name: '중력 회랑', color: '#bd74ff' },
  { at: 49, mode: 'robot', name: '기계의 심장', color: '#ff557e' },
  { at: 59, mode: 'wave', name: '빛의 터널', color: '#63baff' },
  { at: 69, mode: 'swing', name: '마지막 비행', color: '#65ffc4' },
  { at: 79, mode: 'spider', name: '카운트다운', color: '#ffca56' },
  { at: 85, mode: 'cube', name: 'DASH!', color: '#ff684c' },
];
export const HELP = {
  cube: '누르면 점프 / 누르고 있으면 연속 점프', spider: '누를 때마다 바닥과 천장으로 순간이동',
  ship: '누르면 상승 / 떼면 하강', swing: '한 번 누를 때마다 중력 방향 전환',
  ball: '바닥이나 천장에 닿았을 때 누르면 중력 전환', robot: '짧게 누르면 낮게 / 길게 누르면 높게 점프',
  wave: '누르면 대각선 위 / 떼면 대각선 아래',
};
export function sectionAt(t) { let i = SECTIONS.length - 1; while (i > 0 && t < SECTIONS[i].at) i--; return i; }
export function buildCourse() {
  const obstacles = [], orbs = [], coins = [];
  SECTIONS.forEach((s, i) => {
    const end = SECTIONS[i+1]?.at ?? DURATION;
    if (['cube','robot'].includes(s.mode)) {
      for (let t = s.at + 2; t < end - 1.2; t += 1.7) {
        const count = s.mode === 'robot' ? 3 : 2;
        for (let j = 0; j < count; j++) obstacles.push({ x:t*SPEED+j*28, y:FLOOR-32, w:28,h:32,kind:'spike',up:false });
        orbs.push({x:(t-.35)*SPEED,y:FLOOR-88,kind:'jump'});
      }
    } else if (s.mode === 'spider' || s.mode === 'ball') {
      let n = 0;
      for (let t = s.at+2; t < end-1; t += 1.6) {
        obstacles.push({x:t*SPEED,y:n%2 ? CEILING : FLOOR-58,w:80,h:58,kind:'spike',up:!!(n%2)}); n++;
      }
    } else {
      let n=0;
      for (let t=s.at+2;t<end-1.4;t+=1.8) {
        const top = n%2 === 1, h = s.mode === 'wave' ? 120 : 145;
        obstacles.push({x:t*SPEED,y:top?CEILING:FLOOR-h,w:60,h,kind:'saw',up:top}); n++;
      }
    }
  });
  [13.8,35.5,73.6].forEach((t,id)=>coins.push({id,x:t*SPEED,y: id===0 ? CEILING+SIZE/2 : 240}));
  return {obstacles,orbs,coins};
}
export const COURSE = buildCourse();
export function createGame(practice=false, section=0) {
  const g = {status:'ready',practice,attempts:1,best:0,checkpoint:0,coins:[],usedOrbs:[],jumps:0};
  resetAt(g, practice ? SECTIONS[section].at : 0); g.status='ready'; return g;
}
function resetAt(g,t) {
  Object.assign(g,{t,x:t*SPEED,y:FLOOR-SIZE,vy:0,gravity:1,rotation:0,section:-1,held:false,edge:false});
  enterSection(g,sectionAt(t));
}
function enterSection(g,i) {
  const s=SECTIONS[i];g.section=i;g.mode=s.mode;g.gravity=1;g.vy=0;
  g.y=['ship','swing','wave'].includes(s.mode)?(FLOOR+CEILING-SIZE)/2:FLOOR-SIZE;
  if(g.practice) g.checkpoint=s.at;
}
export function retry(g,fromStart=false) {
  const t=g.practice&&!fromStart?g.checkpoint:0;
  if(fromStart){g.checkpoint=0;g.coins=[];g.usedOrbs=[];}
  else {g.coins=g.coins.filter(id=>COURSE.coins[id].x<t*SPEED);g.usedOrbs=[];}
  const attempts=g.attempts+1;resetAt(g,t);g.attempts=attempts;g.status='playing';
}
export function press(g) { if(!g.held)g.edge=true;g.held=true; }
export function release(g) {g.held=false; if(g.mode==='robot'&&g.vy<-220)g.vy=-220;}
export function grounded(g) { return g.gravity>0?g.y>=FLOOR-SIZE-.01:g.y<=CEILING+.01; }
export function hits(g,o) {
  const l=g.x+5,r=g.x+SIZE-5,top=g.y+5,bottom=g.y+SIZE-5;
  if(r<=o.x||l>=o.x+o.w||bottom<=o.y||top>=o.y+o.h)return false;
  if(o.kind==='spike') {
    const near=Math.max(l,Math.min(r,o.x+o.w/2));
    const h=o.h*(1-Math.abs(near-o.x-o.w/2)/(o.w/2));
    return o.up?top<o.y+h:bottom>o.y+o.h-h;
  }
  // The saw is drawn as a circle rather than using its bounding rectangle.
  const cx=o.x+o.w/2,cy=o.y+o.h/2,radius=Math.min(o.w,o.h)/2;
  return Math.hypot(cx-Math.max(l,Math.min(r,cx)),cy-Math.max(top,Math.min(bottom,cy)))<radius-3;
}
export function tick(g,dt) {
  if(g.status!=='playing')return;
  // Callers may deliver a long frame; subdivide so thin obstacles cannot be skipped.
  let remaining=Math.min(Math.max(dt,0),.25);
  while(remaining>1e-8&&g.status==='playing') {const h=Math.min(remaining,1/240); step(g,h);remaining-=h;}
}
function step(g,dt) {
  const edge=g.edge;g.edge=false;
  const onGround=grounded(g),mode=g.mode;
  let orb=false;
  if(edge)COURSE.orbs.forEach((o,i)=>{
    if(!g.usedOrbs.includes(i)&&Math.hypot(g.x+SIZE/2-o.x,g.y+SIZE/2-o.y)<68){g.usedOrbs.push(i);g.vy=-720*g.gravity;orb=true;}
  });
  if(mode==='wave')g.vy=g.held?-SPEED:SPEED;
  else if(mode==='spider') {
    if(edge){g.gravity*=-1;g.y=g.gravity>0?FLOOR-SIZE:CEILING;g.vy=0;g.jumps++;}
  } else {
    if(mode==='swing'&&edge)g.gravity*=-1;
    if(mode==='ball'&&edge&&onGround)g.gravity*=-1;
    if((mode==='cube'||mode==='robot')&&(g.held||edge)&&onGround&&!orb){g.vy=mode==='robot'&&!g.held?-220:-660;g.jumps++;}
    const accel=mode==='ship'?(g.held?-1150:1000):mode==='swing'?850*g.gravity:1800*g.gravity;
    g.vy=Math.max(-700,Math.min(700,g.vy+accel*dt));
    g.y+=g.vy*dt;
  }
  if(mode==='wave')g.y+=g.vy*dt;
  if(['ship','swing','wave'].includes(mode)) {
    if(g.y<CEILING||g.y+SIZE>FLOOR)g.status='dead';
  } else {
    if(g.y>FLOOR-SIZE){g.y=FLOOR-SIZE;g.vy=0;}
    if(g.y<CEILING){g.y=CEILING;g.vy=0;}
  }
  g.rotation+=(!grounded(g)||mode==='ball'?7:0)*dt;
  g.t+=dt;g.x=g.t*SPEED;
  for(const o of COURSE.obstacles){if(o.x>g.x+SIZE)break;if(o.x+o.w>=g.x&&hits(g,o)){g.status='dead';break;}}
  COURSE.coins.forEach(c=>{if(!g.coins.includes(c.id)&&Math.hypot(g.x+SIZE/2-c.x,g.y+SIZE/2-c.y)<34)g.coins.push(c.id);});
  if(!g.practice)g.best=Math.max(g.best,Math.min(100,g.t/DURATION*100));
  if(g.status==='dead')return;
  if(g.t>=DURATION){g.t=DURATION;g.status='won';return;}
  const i=sectionAt(g.t);if(i!==g.section)enterSection(g,i);
}
