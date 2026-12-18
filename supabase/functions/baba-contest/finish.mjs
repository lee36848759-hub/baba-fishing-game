// One pending response per bingo player. The private broadcast is only a wakeup.
// Only the database can supply an end time, including on a reconnect.
export function makeFinishSignals(db,url,secret,{send=fetch,holdMs=105000,backupMs=6000}={}){
 const rooms=new Map();
 const topic=id=>'baba-cup-'+id;
 async function state(id,member){
  const {data,error}=await db.rpc('baba_cup_finish_signal',{p_member:member,p_room:id});
  if(error)throw Error('CONTEST_FINISH');
  if(!data)return {ok:true,closed:true,signal:null};
  if(!data.ended)return null;
  return {ok:true,signal:{now:data.now,end:data.end,settleAt:data.settleAt}};
 }
 function add(id,wake){
  let group=rooms.get(id);
  if(!group){
   const channel=db.channel(topic(id),{config:{private:true}});
   group={channel,listeners:new Set()};
   rooms.set(id,group);
   const ping=()=>{for(const notify of group.listeners)notify()};
   group.listeners.add(wake);
   // Re-read after joining to close the race between admission and subscribe.
   channel.on('broadcast',{event:'finish'},ping).subscribe(status=>{
    if(status==='SUBSCRIBED')ping();
   });
   // If the realtime transport drops a message, a server-side deadline check
   // recovers it within the receipt window. No control or score polling.
   group.safety=setInterval(ping,backupMs);
  }else group.listeners.add(wake);
  return ()=>{
   group.listeners.delete(wake);
   if(group.listeners.size)return;
   clearInterval(group.safety);rooms.delete(id);
   void db.removeChannel(group.channel).catch(()=>{});
  };
 }
 async function watch(id,member,abort){
  const first=await state(id,member);
  if(first)return first;
  return new Promise((resolve,reject)=>{
   let busy=false,again=false,done=false;
   const wait={ok:true,signal:null};
   const stop=()=>finish(wait);
   const timeout=setTimeout(stop,holdMs);
   const remove=add(id,async function check(){
    if(done)return;
    if(busy){again=true;return}
    busy=true;
    try{
     do{
      again=false;
      const signal=await state(id,member);
      if(signal){finish(signal);break}
     }while(again&&!done);
    }catch(error){finish(null,error)}
    finally{busy=false}
   });
   function finish(value,error){
    if(done)return;
    done=true;remove();clearTimeout(timeout);
    abort?.removeEventListener('abort',stop);
    if(error)reject(error);else resolve(value);
   }
   if(abort?.aborted)stop();
   else abort?.addEventListener('abort',stop,{once:true});
  });
 }
 async function announce(id){
  for(const notify of rooms.get(id)?.listeners||[])notify();
  // Other workers can be serving the other seats. Send no personal data.
  try{
   const res=await send(url+'/realtime/v1/api/broadcast',{
    method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},
    signal:AbortSignal.timeout(1500),
    body:JSON.stringify({messages:[{topic:topic(id),event:'finish',private:true,payload:{ended:true}}]})
   });
   if(!res.ok)throw Error('broadcast');
  }catch{console.warn('cup end broadcast unavailable, deadline check active')}
 }
 return {watch,announce};
}
