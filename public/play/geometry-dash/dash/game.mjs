import { LEVELS } from './levels.mjs';
const $=id=>document.getElementById(id);
const frame=$('engine');
const level=LEVELS[Number(document.body.dataset.level||22)];
const engineURL=new URL('engine/index.html',import.meta.url);
let practice=false,poll=null,timeout=null,booting=false;
function stopWatching(){clearInterval(poll);clearTimeout(timeout);poll=null;timeout=null;}
function fail(message){stopWatching();booting=false;frame.hidden=true;$('launch').hidden=false;$('start').disabled=false;$('start').textContent='다시 불러오기';$('status').textContent=message;}
function openLevel(usePractice=false){
  stopWatching();practice=usePractice;booting=true;
  $('start').disabled=true;$('start').textContent='불러오는 중…';$('status').textContent=`원본 ${level.name} 맵과 그림, 음악을 불러오고 있어요.`;
  $('launch').hidden=false;frame.hidden=false;
  $('restart').disabled=true;$('practice').disabled=true;
  const target=new URL(engineURL);target.searchParams.set('level',String(level.id));if(practice)target.searchParams.set('practice','1');frame.src=target.href;
  timeout=setTimeout(()=>fail('불러오기가 오래 걸려요. 다시 불러오기를 눌러 주세요.'),45000);
}
frame.addEventListener('load',()=>{
  if(frame.src==='about:blank')return;
  if(!booting){returnToMenu();return;}
  poll=setInterval(()=>{
    try{
      const doc=frame.contentDocument,engine=frame.contentWindow.__play;
      if(doc?.querySelector('#boot.error')){fail('게임을 불러오지 못했어요. WebGL 2를 지원하는 최신 브라우저에서 다시 열어 주세요.');return;}
      if(!engine)return;
      if(engine.info.objects!==level.objects){fail(`${level.name} 원본 맵이 아닌 데이터가 열렸어요. 다시 불러와 주세요.`);return;}
      stopWatching();booting=false;$('launch').hidden=true;$('start').disabled=false;frame.contentWindow.focus();
      $('restart').disabled=false;$('practice').disabled=false;$('practice').textContent=practice?'일반 모드':'연습 모드';
    }catch{fail('게임 화면에 연결하지 못했어요. 다시 불러와 주세요.');}
  },100);
});
function returnToMenu(){
  stopWatching();booting=false;frame.hidden=true;frame.src='about:blank';$('launch').hidden=false;$('start').disabled=false;$('start').textContent='시작하기 ▶';
  $('status').textContent='스페이스 / 클릭 / 터치로 조작해요. Esc로 일시정지할 수 있어요.';
  $('restart').disabled=true;$('practice').disabled=true;
}
$('start').onclick=()=>openLevel(false);
$('restart').onclick=()=>openLevel(practice);
$('practice').onclick=()=>openLevel(!practice);
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('stage').requestFullscreen();}catch{$('status').textContent='이 브라우저에서는 전체 화면을 사용할 수 없어요.';}};
function autoPause(){
  try{const w=frame.contentWindow;if(!booting&&!frame.hidden&&w?.__play&&!w.__play.info.paused)w.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));}catch{}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause();});
// Losing focus to the game's own iframe is normal; only pause when the entire
// browser loses focus, rather than when the player clicks the game.
window.addEventListener('blur',()=>{setTimeout(()=>{if(!document.hasFocus())autoPause();},0);});
