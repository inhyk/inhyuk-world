const frame=document.querySelector('#engine');
const creator=document.createElement('button');
creator.id='create-map';creator.setAttribute('aria-label','맵 만들기');creator.title='맵 만들기';creator.hidden=true;
creator.style.cssText='position:fixed;z-index:2;transform:translate(-50%,-50%);border:0;background:transparent;cursor:pointer;';
creator.onclick=()=>{location.href=new URL('editor/index.html',import.meta.url).href;};
const style=document.createElement('style');style.textContent='#create-map:focus-visible{outline:4px solid #fff;border-radius:18px}#create-map[hidden]{display:none}';document.head.append(style);document.body.append(creator);
setInterval(()=>{try{const w=frame.contentWindow,i=w.__mainMenu?.info;creator.hidden=!i||i.navigating||!!i.options||!!i.stats;if(creator.hidden)return;const r=frame.getBoundingClientRect();creator.style.left=`${r.left+r.width*(.5+110/i.viewW)}px`;creator.style.top=`${r.top+r.height*(.5-10/i.viewH)}px`;creator.style.width=`${r.width*76/i.viewW}px`;creator.style.height=`${r.height*76/i.viewH}px`;}catch{creator.hidden=true;}},120);
