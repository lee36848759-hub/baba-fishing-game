// Assemble the exact deployed game rules and session verifier without the solo handler.
import {readFileSync,writeFileSync} from 'node:fs';
const at=path=>new URL(path,import.meta.url);
const source=readFileSync(at('../baba-game-rpg/index.ts'),'utf8');
function section(from,to){
 const a=source.indexOf(from),b=source.indexOf(to,a+1);
 if(a<0||b<=a)throw Error('Missing '+from);
 return source.slice(a,b);
}
const rules=[
 section('// @ts-nocheck','import { createClient }'),
 section('const profiles =','const selectableBosses='),
 section('const cors =','async function openSession'),
 readFileSync(at('../../../rpg/raid/contest-engine.js'),'utf8'),
 'export { RPG, ContestEngine, cors, response, signingKey, verifiedMember, uuid };'
].join('\n');
if(rules.includes('Deno.serve('))throw Error('Unexpected handler');
for(const f of ['model','dark/engine']){
 if(!rules.includes(readFileSync(at('../../../rpg/'+f+'.js'),'utf8').trim()))throw Error('Out of sync: '+f);
}
const fish=readFileSync(at('../../../rpg/dark/species.js'),'utf8').split('// END DARK DATA')[0];
if(!rules.includes(fish.slice(fish.indexOf('const darkSpecies =')).trim()))throw Error('Dark fish data mismatch');
writeFileSync(at('rules.generated.ts'),rules);
