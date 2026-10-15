import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root='D:/Stranger_things/hacksong/autotune-public/firmware/stm32-hc04';
const path=root+'/AutoTune-HC04-live111.hex', bytes=new Map();
let base=0,eof=false,count=0;
for(const line of readFileSync(path,'utf8').trim().split(/\r?\n/)){
 assert(!eof,'data after EOF');assert(/^:[\da-f]+$/i.test(line));
 const record=Buffer.from(line.slice(1),'hex');assert.equal(record.length,record[0]+5);assert.equal(record.reduce((s,x)=>s+x,0)&255,0);count++;
 const address=record.readUInt16BE(1),type=record[3],data=record.subarray(4,-1);
 if(type===0){for(let i=0;i<data.length;i++){const a=base+address+i;assert(a>=0x08000000&&a<0x08010000);assert(!bytes.has(a));bytes.set(a,data[i]);}}
 else if(type===4){assert.equal(data.length,2);base=data.readUInt16BE(0)*65536;}
 else if(type===1)eof=true;
 else assert.equal(type,5);
}
assert(eof);const vector=Buffer.from(Array.from({length:8},(_,i)=>bytes.get(0x08000000+i)));
const msp=vector.readUInt32LE(0),reset=vector.readUInt32LE(4);assert(msp>=0x20000000&&msp<=0x20005000);assert(reset&1);assert((reset&~1)>=0x08000000&&(reset&~1)<0x08010000);
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex').toUpperCase();
assert.equal(sha(path),sha(root+'/Objects/Project.hex'));
const image=Buffer.from([...bytes.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]));assert(image.includes(Buffer.from('1.1.1')));
const report={version:'1.1.1',sha256:sha(path),axfSha256:sha(root+'/Objects/Project.axf'),records:count,programmedBytes:bytes.size,msp:'0x'+msp.toString(16),resetVector:'0x'+reset.toString(16),matchedKeilHex:true,containsVersion:true,flashed:false};
writeFileSync(new URL('hex-check.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
