import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const file='D:/Stranger_things/hacksong/autotune-public/firmware/stm32-hc04/AutoTune-HC04-live1.hex';
const bytes=readFileSync(file),lines=bytes.toString('ascii').trim().split(/\r?\n/),memory=new Map();
let base=0,eof=false,records=0;
for(const line of lines){
 if(eof||!/^:[a-f\d]+$/i.test(line))throw new Error('非法HEX记录或EOF后仍有数据');
 const b=Buffer.from(line.slice(1),'hex');if(b.length!==b[0]+5||b.reduce((s,n)=>s+n,0)%256)throw new Error('长度/校验和错误');
 const address=b[1]*256+b[2],type=b[3],payload=b.subarray(4,4+b[0]);records++;
 if(type===0){for(let i=0;i<payload.length;i++){const a=base+address+i;if(a<0x08000000||a>=0x08010000||memory.has(a))throw new Error('超出F103C8 64KiB flash或重复地址');memory.set(a,payload[i]);}}
 else if(type===1){if(payload.length!==0)throw new Error('非法EOF');eof=true;}
 else if(type===4){if(payload.length!==2)throw new Error('非法扩展地址');base=payload.readUInt16BE()*65536;}
 else if(type===2){if(payload.length!==2)throw new Error('非法段地址');base=payload.readUInt16BE()*16;}
 else if(type!==5)throw new Error('不支持HEX类型:'+type);
}
if(!eof)throw new Error('缺少EOF');
const vector=Buffer.from(Array.from({length:8},(_,i)=>memory.get(0x08000000+i)??0)),msp=vector.readUInt32LE(0),reset=vector.readUInt32LE(4);
if(msp<0x20000000||msp>0x20005000||!(reset&1)||reset<0x08000000||reset>=0x08010000)throw new Error('初始栈/Thumb复位向量不在F103C8范围');
const result={file,sha256:createHash('sha256').update(bytes).digest('hex').toUpperCase(),records,programmedBytes:memory.size,msp:'0x'+msp.toString(16),reset:'0x'+reset.toString(16),allRecordChecksumsValid:true,flashBoundsValid:true,eof:true,flashed:false,physicalValidation:false};
writeFileSync('D:/Stranger_things/hacksong/autotune-personal/internal/reviews/live-tuning-20261014/hex-validation.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
