// @ts-nocheck
import {createClient} from 'npm:@supabase/supabase-js@2.95.3';
import {RPG,ContestEngine,cors,response,signingKey,verifiedMember,uuid} from './rules.generated.ts';
import {contestWorker} from './worker.mjs';
import {makeFinishSignals} from './finish.mjs';

let db,signals;
const contest=contestWorker(RPG,ContestEngine,id=>signals.announce(id));
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST'||req.headers.get('origin')!==cors['Access-Control-Allow-Origin'])return response({error:'INVALID_REQUEST'},403);
 try{
  const body=await req.text();
  // A 10-minute round can contain up to 12,000 integer input changes.
  if(body.length>160000)return response({error:'INVALID_REQUEST'},400);
  const input=JSON.parse(body);
  const member=await verifiedMember(input?.sessionToken,'session',await signingKey());
  if(input.op==='join'&&input.id==null)return response({error:'바바컵이 업데이트되었습니다. 새로고침 후 다시 참가해 주세요.'},409);
  if(input.version!==5||!['create','join','start','chat','resume','leave','sync','ranks','matches','submit','watch'].includes(input.op)||
    (input.op!=='submit'&&body.length>9000)||
    (['join','start','chat','sync','leave','submit','watch'].includes(input.op)&&(typeof input.id!=='string'||!uuid.test(input.id))))return response({error:'INVALID_REQUEST'},400);
  if(!db){
   const url=Deno.env.get('SUPABASE_URL'),secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
   db=createClient(url,secret,
    {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
   signals=makeFinishSignals(db,url,secret);
  }
  if(input.op==='watch')return response(await signals.watch(input.id,member.id,req.signal));
  return response(await contest(db,member,input));
 }catch(error){
  const msg=String(error.message||'');
  if(msg==='GAME_SESSION_EXPIRED')return response({error:msg},401);
  if(/^[가-힣]/.test(msg))return response({error:msg},409);
  if(error instanceof SyntaxError||msg==='INVALID_CONTEST_INPUT')return response({error:'INVALID_REQUEST'},400);
  console.error('contest request',msg.startsWith('CONTEST_')?msg:'internal error');
  return response({error:'SERVER_ERROR'},500);
 }
});
