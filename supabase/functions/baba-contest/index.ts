// @ts-nocheck
import {createClient} from 'npm:@supabase/supabase-js@2.95.3';
import {RPG,ContestEngine,cors,response,signingKey,verifiedMember,uuid} from './rules.generated.ts';
import {contestWorker} from './worker.mjs';

const contest=contestWorker(RPG,ContestEngine);
let db;
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST'||req.headers.get('origin')!==cors['Access-Control-Allow-Origin'])return response({error:'INVALID_REQUEST'},403);
 try{
  const body=await req.text();
  if(body.length>9000)return response({error:'INVALID_REQUEST'},400);
  const input=JSON.parse(body);
  const member=await verifiedMember(input?.sessionToken,'session',await signingKey());
  if(input.version!==5||!['join','resume','leave','sync'].includes(input.op)||
    (['sync','leave'].includes(input.op)&&(typeof input.id!=='string'||!uuid.test(input.id))))return response({error:'INVALID_REQUEST'},400);
  if(!db){
   db=createClient(Deno.env.get('SUPABASE_URL'),Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  }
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
