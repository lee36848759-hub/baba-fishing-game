// Inter-isolate transport is not exposed to browsers. The service-role channel
// is private and its topic is derived from a backend-only signing key.
export function makeStore(db) {
  async function call(name,args) {
    const {data,error}=await db.rpc(name,args).abortSignal(AbortSignal.timeout(2200));
    if (error || !data) throw Error('RAID_STORAGE');
    return data;
  }
  return {
    claim:(id,member,worker)=>call('baba_raid_claim',{p_room:id,p_member:member,p_worker:worker}),
    save:(id,worker,epoch,seq,game)=>call('baba_raid_save',{
      p_room:id,p_worker:worker,p_epoch:epoch,p_seq:seq,p_game:game
    })
  };
}

export function makeChannel(db,getKey) {
  return async (id,receive,failed)=>{
    const sig=await crypto.subtle.sign('HMAC',await getKey(),new TextEncoder().encode('raid-v2/'+id));
    const name='fight-'+Array.from(new Uint8Array(sig),b=>b.toString(16).padStart(2,'0')).join('');
    const bus=db.channel(name,{config:{private:true,broadcast:{self:false,ack:false}}});
    let closed=false,ready=false;
    const close=()=>{
      if (closed) return;
      closed=true;
      void db.removeChannel(bus).catch(()=>{});
    };
    bus.on('broadcast',{event:'raid'},({payload})=>{ if (!closed) receive(payload); });
    await new Promise((resolve,reject)=>{
      const watchdog=setTimeout(()=>{close();reject(Error('RAID_CHANNEL_TIMEOUT'));},4500);
      bus.subscribe(status=>{
        if (closed) return;
        if (status==='SUBSCRIBED') {
          clearTimeout(watchdog);ready=true;resolve();
        } else if (['TIMED_OUT','CLOSED','CHANNEL_ERROR'].includes(status)) {
          clearTimeout(watchdog);close();
          if (ready) failed(); else reject(Error('RAID_CHANNEL'));
        }
      });
    });
    return {
      async send(payload) {
        if (closed || bus.state!=='joined') throw Error('RAID_CHANNEL_DOWN');
        const result=await bus.send({type:'broadcast',event:'raid',payload});
        if (result!=='ok') throw Error('RAID_CHANNEL_SEND');
      },
      close
    };
  };
}
