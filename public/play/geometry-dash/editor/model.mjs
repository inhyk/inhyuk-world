export const STORAGE='geometry-dash-created-levels-v1';
export function parseData(text){
 if(typeof text!=='string'||text.length>8_000_000)throw Error('맵 파일이 너무 큽니다.');
 const [header,...rows]=text.split(';');const objects=rows.filter(Boolean).map(row=>{const a=row.split(',');if(a.length%2)throw Error('맵 속성이 올바르지 않습니다.');const o={};for(let i=0;i<a.length;i+=2){if(!/^(?:\d+|kA\d+)$/.test(a[i]))throw Error('맵 속성이 올바르지 않습니다.');o[a[i]]=a[i+1];}if(!Number.isFinite(Number(o[1]))||![2,3].every(k=>Number.isFinite(Number(o[k]))))throw Error('오브젝트 위치가 올바르지 않습니다.');return o;});
 if(objects.length>50000)throw Error('오브젝트는 50,000개까지 지원합니다.');return{header,objects};
}
export const serialize=level=>level.header+';'+level.objects.map(o=>Object.entries(o).flat().join(',')).join(';')+(level.objects.length?';':'');
export function createLevel(header,name='Unnamed 0'){return{id:globalThis.crypto.randomUUID(),name:name.slice(0,60),header,objects:[],songLevel:1,updated:Date.now()};}
export class EditorModel{
 constructor(level){this.level=structuredClone(level);this.undoStack=[];this.redoStack=[];}
 commit(){this.undoStack.push(structuredClone(this.level));if(this.undoStack.length>40)this.undoStack.shift();this.redoStack=[];}
 undo(){if(!this.undoStack.length)return false;this.redoStack.push(structuredClone(this.level));this.level=this.undoStack.pop();return true;}
 redo(){if(!this.redoStack.length)return false;this.undoStack.push(structuredClone(this.level));this.level=this.redoStack.pop();return true;}
 place(id,x,y){if(this.level.objects.length>=50000)throw Error('오브젝트가 너무 많습니다.');const o={'1':String(id),'2':String(x),'3':String(y)};if(this.level.objects.some(a=>a[1]===o[1]&&a[2]===o[2]&&a[3]===o[3]))return -1;this.level.objects.push(o);return this.level.objects.length-1;}
 transform(indices,properties){for(const i of indices){const o=this.level.objects[i];if(!o)continue;for(const [key,val]of Object.entries(properties))o[key]=String(typeof val==='function'?val(Number(o[key]||0)):val);}}
 remove(indices){const ids=new Set(indices);this.level.objects=this.level.objects.filter((_,i)=>!ids.has(i));}
 duplicate(indices){const clones=indices.map(i=>this.level.objects[i]).filter(Boolean).map(o=>({...o,2:String(Number(o[2])+30)}));if(this.level.objects.length+clones.length>50000)throw Error('오브젝트가 너무 많습니다.');const start=this.level.objects.length;this.level.objects.push(...clones);return clones.map((_,i)=>start+i);}
}
export async function encodeData(text){const compressed=await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();let b='';for(const v of new Uint8Array(compressed))b+=String.fromCharCode(v);return btoa(b).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
export async function decodeData(text){if(text.includes(';'))return text;const b=atob(text.trim().replace(/\0+$/,'').trim().replaceAll('-','+').replaceAll('_','/'));const stream=new Blob([Uint8Array.from(b,c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));const reader=stream.getReader(),chunks=[];let size=0;while(true){const{done,value}=await reader.read();if(done)break;size+=value.length;if(size>8_000_000){await reader.cancel();throw Error('맵 파일이 너무 큽니다.');}chunks.push(value);}return new Blob(chunks).text();}
export const escapeXML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export async function exportGmd(level){return`<?xml version="1.0"?><plist version="1.0"><dict><k>k2</k><s>${escapeXML(level.name)}</s><k>k4</k><s>${await encodeData(serialize(level))}</s><k>k8</k><i>${level.songLevel-1}</i></dict></plist>`;}
export function readLibrary(storage){const raw=storage.getItem(STORAGE);if(!raw)return[];const levels=JSON.parse(raw);if(!Array.isArray(levels)||levels.some(l=>!l.id||typeof l.name!=='string'||!Array.isArray(l.objects)||typeof l.header!=='string'))throw Error('저장된 맵을 읽을 수 없습니다. 기존 데이터는 보존했습니다.');return levels;}
export function saveLevel(storage,level){const levels=readLibrary(storage);const i=levels.findIndex(l=>l.id===level.id);const saved={...level,updated:Date.now()};if(i<0)levels.unshift(saved);else levels[i]=saved;storage.setItem(STORAGE,JSON.stringify(levels));}
