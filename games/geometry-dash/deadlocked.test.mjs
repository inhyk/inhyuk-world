import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const root=new URL('../../public/play/geometry-dash/dash/',import.meta.url);
const raw=await readFile(new URL('engine/assets/levels/20.txt',root));
const decoded=gunzipSync(Buffer.from(raw.toString().trim(),'base64url'));
const hash=b=>createHash('sha256').update(b).digest('hex');
test('Deadlocked map is byte-identical to the pinned upstream original',()=>{
 assert.equal(raw.length,140677);assert.equal(hash(raw),'3084f80e992a7420b2292e0e7b8e1bb294d60993d98d3ef7d39088ed87f43679');
 assert.equal(decoded.length,739125);assert.equal(hash(decoded),'1acacff961e584117a7016d6cd23af61e42f52df72dafb782bd6cc4b7c9b4a70');
});
test('Deadlocked retains all 19,494 objects, original coordinates and three coins',()=>{
 const objects=decoded.toString().split(';').slice(1).filter(Boolean).map(s=>{const a=s.split(',');return Object.fromEntries(Array.from({length:a.length/2},(_,i)=>[a[i*2],a[i*2+1]]));});
 assert.equal(objects.length,19494);assert.equal(objects.filter(o=>o['1']==='142').length,3);assert.equal(Math.max(...objects.map(o=>Number(o['2']))),35295);
});
