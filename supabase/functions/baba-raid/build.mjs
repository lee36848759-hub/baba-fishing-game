// Run before deploying the raid function. Extract the exact game rules and
// session verifier without starting the regular game's Deno.serve listener.
import { readFileSync, writeFileSync } from 'node:fs';
const source=readFileSync(new URL('../baba-game-rpg/index.ts',import.meta.url),'utf8');
function section(from,to) {
  const a=source.indexOf(from),b=source.indexOf(to,a+1);
  if(a<0 || b<=a) throw Error('Missing game rules section '+from);
  return source.slice(a,b);
}
const rules=[
  section('// @ts-nocheck','import { createClient }'),
  section('const profiles =','const selectableBosses='),
  section('const cors =','async function openSession'),
  'export { RPG, profiles, waters, blackRoadBosses, randomFraction, cors, response, signingKey, verifiedMember, decodePart, uuid };'
].join('\n');
if(rules.includes('Deno.serve('))throw Error('Unexpected handler');
writeFileSync(new URL('rules.generated.ts',import.meta.url),rules);
