import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const root=new URL('../../public/play/geometry-dash/dash/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('provenance.json',root),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const raw=await readFile(new URL('engine/assets/levels/22.txt',root));
const decoded=gunzipSync(Buffer.from(raw.toString().trim(),'base64url'));
const objects=decoded.toString().split(';').slice(1).filter(Boolean).map(s=>{const a=s.split(','),p={};for(let i=0;i<a.length;i+=2)p[a[i]]=a[i+1];return p;});
test('Dash compressed map is byte-identical to the pinned upstream release',()=>{
 assert.equal(manifest.commit,'79216d9f9a1ce4ae13517d5185ee8f0a9be80717');
 assert.equal(raw.length,216173);assert.equal(hash(raw),'b2942b6d99e3be6011e8d3855fa7bcec8c045e816ea4ca28da95510752aa265a');
 assert.equal(hash(decoded),'d7b34e7d923be19a697f6231ebc3c2dd16b33a3fce6bdc6eab340ff15a1930a7');
});
test('all original 18,329 objects, coordinates, triggers and three coins are retained',()=>{
 assert.equal(objects.length,18329);assert.equal(objects.filter(o=>o['1']==='142').length,3);
 assert.equal(Math.max(...objects.map(o=>Number(o['2']))),23745);assert.equal(Math.min(...objects.map(o=>Number(o['2']))),-15);
 assert.equal(objects[0]['1'],'2598');assert.equal(objects[0]['2'],'15');assert.equal(objects[0]['3'],'-15');
});
test('every bundled engine, artwork and audio file matches its source hash',async()=>{
 for(const f of manifest.files){const b=await readFile(new URL('engine/'+f.path,root));assert.equal(b.length,f.size,f.path);assert.equal(hash(b),f.sha256,f.path);}
 assert.ok(manifest.files.some(f=>f.path==='assets/Dash.mp3'));assert.ok(manifest.files.some(f=>f.path==='assets/index-DPYVS8iY.js'));
});
test('original engine credits and permission notice are preserved',async()=>{
 const text=await readFile(new URL('engine/README.md',root),'utf8');assert.match(text,/Make your own copy/);assert.match(text,/RobTop Games AB/);
});
