import {mkdir,writeFile,rm} from 'node:fs/promises';
await rm('studio-output',{force:true,recursive:true});
await mkdir('studio-output');
await writeFile('studio-output/robots.txt','User-agent: *\nDisallow: /\n');
console.log('Prepared private Portfolio Studio deployment');
