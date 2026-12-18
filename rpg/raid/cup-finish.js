'use strict';
// Each request stays open until a verified bingo finish or the server's
// 105-second renewal boundary. No scores or player inputs go over this channel.
function watchCupFinish({id,onFinish,endpoint,getSession}){
 let stopped=false,active=null,timeout=0,retry=0,failures=0;
 function disconnect(){
  clearTimeout(timeout);clearTimeout(retry);
  active?.abort();active=null;
 }
 function cancel(){
  if(stopped)return;
  stopped=true;disconnect();
  document.removeEventListener('visibilitychange',resume);
  window.removeEventListener('online',resume);
 }
 function resume(){
  // Keep listening while hidden so a background tab can still submit.
  // Replace a potentially suspended connection as soon as the tab returns.
  if(stopped||document.hidden)return;
  disconnect();listen();
 }
 function renew(wait){
  disconnect();
  retry=setTimeout(listen,wait);
 }
 function reconnect(){
  const delay=Math.min(4000,500*2**Math.min(failures++,3));
  renew(Math.round(delay*(.5+Math.random()*.5)));
 }
 async function listen(){
  if(stopped||active)return;
  const connection=active=new AbortController();
  const {signal}=connection;
  let reply;
  try{
   const sessionToken=await getSession();
   if(signal.aborted)return;
   if(!sessionToken)return cancel();
   timeout=setTimeout(reconnect,118000);
   const response=await fetch(endpoint,{
    method:'POST',headers:{'Content-Type':'application/json'},signal,redirect:'error',
    body:JSON.stringify({action:'contest',version:5,op:'watch',id,sessionToken})
   });
   if(signal.aborted)return;
   if(response.status===401||response.status===403)return cancel();
   if(!response.ok)return reconnect();
   reply=await response.json();
  }catch{
   if(!signal.aborted)reconnect();
   return;
  }
  if(signal.aborted)return;
  if(reply?.closed||reply?.error==='GAME_SESSION_EXPIRED')return cancel();
  if(!reply?.ok)return reconnect();
  const finish=reply.signal;
  if(finish===null){failures=0;renew(0);return}
  if(![finish?.end,finish?.settleAt,finish?.now].every(Number.isFinite))return reconnect();
  cancel();
  onFinish(finish);
 }
 document.addEventListener('visibilitychange',resume);
 window.addEventListener('online',resume);
 listen();
 return cancel;
}
