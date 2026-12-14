// @ts-nocheck
import { createClient } from 'npm:@supabase/supabase-js@2.95.3';
import { cors, response, signingKey, verifiedMember, decodePart, uuid } from './rules.generated.ts';
import { raidRequest } from './lobby.ts';
import { makeStore, makeChannel } from './bridge.mjs';
import { createCoordinator } from './coordinator.mjs';

// Independent of the menu and SQL guards. Never use a client flag to open admission.
const maintenance = true;
let runtime;
function getRuntime() {
  if (runtime) return runtime;
  const url=Deno.env.get('SUPABASE_URL'), secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !secret) throw Error('SERVER_DATABASE_NOT_CONFIGURED');
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    realtime:{params:{eventsPerSecond:100}}});
  const coordinator=createCoordinator({store:makeStore(db),channel:makeChannel(db,signingKey)});
  runtime={db,coordinator};
  return runtime;
}

function connect(req) {
  const {socket,response:upgrade}=Deno.upgradeWebSocket(req,{idleTimeout:30});
  const timeout=setTimeout(()=>socket.close(4001,'auth'),7500);
  socket.onclose=()=>clearTimeout(timeout);
  let authenticating=false;
  socket.onmessage=async event=>{
    if (authenticating || typeof event.data!=='string' || event.data.length>5000) {
      socket.close(4002,'packet');return;
    }
    authenticating=true;
    let identity,expires,id;
    try {
      const packet=JSON.parse(event.data);
      if (packet.op!=='join' || typeof packet.id!=='string' || !uuid.test(packet.id)) throw Error();
      identity=await verifiedMember(packet.sessionToken,'session',await signingKey());
      expires=JSON.parse(new TextDecoder().decode(decodePart(packet.sessionToken.split('.')[1]))).exp;
      id=packet.id;
    } catch { socket.close(4001,'auth');return; }
    clearTimeout(timeout);
    if (socket.readyState!==1) return;
    try {
      await getRuntime().coordinator.attach(socket,{memberId:identity.id,id,expires});
    } catch {socket.close(4010,'retry');}
  };
  return upgrade;
}

export async function handleRaid(req) {
  if (req.method==='OPTIONS') return new Response(null,{status:204,headers:cors});
  if (req.headers.get('origin')!==cors['Access-Control-Allow-Origin']) return response({error:'INVALID_ORIGIN'},403);
  if (maintenance) return response({error:'레이드는 현재 점검 중입니다.'},409);
  if (req.headers.get('upgrade')?.toLowerCase()==='websocket') return connect(req);
  if (req.method!=='POST') return response({error:'METHOD_NOT_ALLOWED'},405);
  try {
    const input=await req.json().catch(()=>null);
    if (input?.version!==5 || input.action!=='raid' || input.op==='sync') return response({error:'GAME_UPDATE_REQUIRED'},409);
    const member=await verifiedMember(input.sessionToken,'session',await signingKey());
    const result=await raidRequest(getRuntime().db,member,input);
    if (result.error) return response({error:result.error},409);
    return response({ok:true,raid:result});
  } catch(e) {
    if(e.message==='GAME_SESSION_EXPIRED')return response({error:e.message},401);
    if(/^[가-힣]/.test(e.message))return response({error:e.message},400);
    return response({error:'RAID_UNAVAILABLE'},503);
  }
}
Deno.serve(handleRaid);
