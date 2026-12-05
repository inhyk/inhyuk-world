import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,tick,press,release,retry,SECTIONS,SPEED,DURATION,CEILING,FLOOR,SIZE,COURSE} from '../../public/play/geometry-dash/dash/core.mjs';
const play=(practice=false,i=0)=>{const g=createGame(practice,i);g.status='playing';return g;};
test('input changes each of the seven transformations',()=>{
  for(const [i,s] of SECTIONS.entries()){
    const g=play(true,i),y=g.y;press(g);tick(g,.1);
    assert.equal(g.mode,s.mode);assert.equal(g.status,'playing');
    if(['cube','robot','ship','wave'].includes(s.mode))assert.ok(g.y<y,s.mode);
    if(['spider','ball','swing'].includes(s.mode))assert.equal(g.gravity,-1,s.mode);
  }
});
test('robot release cuts jump height; cube release keeps its arc',()=>{
  for(const i of [0,5]){const a=play(true,i),b=play(true,i);press(a);press(b);tick(a,.08);tick(b,.08);release(a);tick(a,.15);tick(b,.15);assert.equal(i===5?a.y>b.y:Math.abs(a.y-b.y)<.001,true);}
});
test('spider only switches on a fresh press',()=>{const g=play(true,1);press(g);tick(g,.1);assert.equal(g.y,CEILING);tick(g,.1);assert.equal(g.y,CEILING);release(g);press(g);tick(g,.01);assert.equal(g.y,FLOOR-SIZE);});
test('ball cannot switch gravity in midair',()=>{const g=play(true,4);press(g);tick(g,.1);release(g);press(g);tick(g,.01);assert.equal(g.gravity,-1);});
test('wave crashes into the ceiling; large delta cannot tunnel through spikes',()=>{
  const g=play(true,6);press(g);for(let i=0;i<10;i++)tick(g,.1);assert.equal(g.status,'dead');
  const c=play();c.t=1.8;c.x=c.t*SPEED;tick(c,.25);assert.equal(c.status,'dead');
});
test('pause freezes time, position, input and checkpoint',()=>{const g=play(true,3);g.status='paused';const before=structuredClone(g);tick(g,.2);assert.deepEqual(g,before);});
test('practice retries restore section and normal retries reset progress',()=>{
  const g=play(true,7);g.t+=2;g.status='dead';retry(g);assert.equal(g.t,69);assert.equal(g.mode,'swing');assert.equal(g.attempts,2);assert.equal(g.best,0);
  const n=play();n.t=5;n.status='dead';retry(n);assert.equal(n.t,0);assert.equal(n.coins.length,0);
});
test('transition sets correct mode, safe spawn and checkpoint',()=>{for(let i=1;i<SECTIONS.length;i++){const g=play(true,i-1);g.t=SECTIONS[i].at-.001;g.x=g.t*SPEED;tick(g,.004);assert.equal(g.section,i);assert.equal(g.status,'playing');assert.equal(g.checkpoint,SECTIONS[i].at);}});
test('finish wins; practice cannot earn a normal best',()=>{const g=play(true,9);g.t=DURATION-.01;g.x=g.t*SPEED;tick(g,.02);assert.equal(g.status,'won');assert.equal(g.best,0);assert.equal(g.t,DURATION);});
test('coins can be collected once and reset when replaying their section',()=>{const g=play(true,1),c=COURSE.coins[0];g.t=c.x/SPEED;g.x=c.x;g.y=c.y-SIZE/2;tick(g,.001);assert.deepEqual(g.coins,[0]);tick(g,.001);assert.deepEqual(g.coins,[0]);retry(g);assert.deepEqual(g.coins,[]);});
test('the full normal course can be completed with all three coins using real controls',()=>{
  let frontier=[play()],winner;
  for(let n=0;n<901&&!winner;n++){
    const next=new Map();
    for(const g of frontier)for(const held of [false,true]){
      const c={...g,coins:[...g.coins],usedOrbs:[...g.usedOrbs]};if(held)press(c);else release(c);tick(c,.1);
      if(c.status==='won'&&c.coins.length===3){winner=c;break;}
      if(c.status!=='playing')continue;
      const k=[Math.round(c.y/6),Math.round(c.vy/30),c.gravity,c.held,c.coins.join(',')].join(':');
      if(!next.has(k))next.set(k,c);
    }
    frontier=[...next.values()];assert.ok(winner||frontier.length,`No reachable state at ${n/10}s`);
  }
  assert.equal(winner?.status,'won');assert.equal(winner.practice,false);assert.equal(winner.best,100);assert.equal(winner.coins.length,3);
});

test("a quick touch between physics steps still jumps",()=>{const g=play();press(g);release(g);tick(g,1/120);assert.ok(g.y<FLOOR-SIZE);});
