import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {LEVELS} from '../../public/play/geometry-dash/dash/levels.mjs';
const root=new URL('../../public/play/geometry-dash/dash/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('provenance.json',root),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
test('all 22 original maps retain their complete objects and three secret coins',async()=>{
 assert.equal(Object.keys(manifest.levels).length,22);
 for(let id=1;id<=22;id++){
  const meta=manifest.levels[id],raw=await readFile(new URL('engine/'+meta.map,root));
  const decoded=gunzipSync(Buffer.from(raw.toString().trim(),'base64url'));
  const objects=decoded.toString().split(';').slice(1).filter(Boolean).map(s=>{const a=s.split(','),o={};for(let i=0;i<a.length;i+=2)o[a[i]]=a[i+1];return o;});
  assert.equal(hash(raw),meta.sha256,meta.name);assert.equal(hash(decoded),meta.decodedSha256,meta.name);
  assert.equal(objects.length,LEVELS[id].objects,meta.name);
  assert.equal(objects.filter(o=>o['1']==='142').length,3,meta.name);
  assert.equal(Math.max(...objects.map(o=>Number(o['2']||0))),LEVELS[id].maxX,meta.name);
 }
});
test('complete pinned distribution includes 3,203 source-verified files',async()=>{
 assert.equal(manifest.files.length,3203);
 assert.equal(manifest.files.reduce((n,f)=>n+f.size,0),118904282);
 for(const file of manifest.files){
  const b=await readFile(new URL('engine/'+file.path,root));
  const blob=createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
  assert.equal(blob,file.gitBlob,file.path);
 }
});
