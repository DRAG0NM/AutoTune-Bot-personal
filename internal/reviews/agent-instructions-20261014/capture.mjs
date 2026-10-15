import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2);
const result={args,promptArgumentCount:args.length,cwd:args[1],promptSha256:createHash('sha256').update(args[2]??'').digest('hex'),calledModel:false,openedSerial:false};
writeFileSync('/mnt/d/Stranger_things/hacksong/autotune-personal/internal/reviews/agent-instructions-20261014/wsl-captured.json',JSON.stringify(result,null,2));
console.log('OFFLINE_CAPTURE_ONLY: argc='+args.length);
