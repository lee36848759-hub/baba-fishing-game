'use strict';
// One mono buffer per cue. The hammer rhythm runs on the audio clock, independent
// of frame rate and server latency. Higher modes lose energy first on each hit.
function buildForgeSound(context,cue){
 const rate=32000,seconds={hammer:2.95,fail:1.08,success:1.48,destroyed:1.32}[cue];
 const buffer=context.createBuffer(1,Math.ceil(seconds*rate),rate),out=buffer.getChannelData(0);
 let seed=417;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function ring(at,hz,level,decay,attack=.001){
  const start=Math.round(at*rate),n=Math.min(out.length-start,Math.round(6*decay*rate));
  const omega=Math.PI*2*hz/rate,fall=Math.exp(-1/(rate*decay)),ramp=1/(attack*rate);
  for(let i=0;i<n;i++){
   out[start+i]+=Math.sin(i*omega)*Math.min(1,i*ramp)*level;
   level*=fall;
  }
 }
 function crack(at,level,decay){
  const start=Math.round(at*rate),n=Math.min(out.length-start,Math.round(6*decay*rate));
  const fall=Math.exp(-1/(rate*decay));
  let last=0;
  for(let i=0;i<n;i++){
   const sample=rand()*2-1;
   out[start+i]+=(sample-.54*last)*level;
   last=sample;level*=fall;
  }
 }
 if(cue==='hammer'){
  // Solid low knock, then the two slightly detuned faces of a steel anvil.
  for(const [at,pitch,force] of [[.15,1,.94],[1.03,1.012,.84],[1.94,.985,1]]){
   crack(at,.65*force,.011);
   ring(at,153,.84*force,.035);
   ring(at,327,.46*force,.05);
   ring(at,569,.26*force,.078);
   for(const [hz,amp,tail] of [[871,.35,.14],[1381,.41,.2],[1387,.17,.17],[2187,.24,.115],[3412,.18,.07],[4756,.21,.043]]){
    ring(at,hz*pitch,amp*force,tail);
   }
   crack(at+.046,.125*force,.008);
   ring(at+.046,1381*pitch,.085*force,.11);
  }
 }else if(cue==='destroyed'){
  // A ceramic plate breaks on impact, then smaller pieces skip and settle.
  crack(0,.78,.025);
  crack(.034,.27,.081);
  ring(0,246,.6,.021);ring(0,709,.46,.036);ring(0,1175,.26,.026);
  for(let j=0;j<36;j++){
   const hz=1250+rand()*4070;
   let at=.012+.49*rand()**2,gap=.05+.28*rand(),level=(.19+.25*rand())*(1-.65*at);
   for(let b=0;b<3;b++){
    crack(at,level*.94,.007);
    ring(at,hz,level,.013+rand()*.026,.00038);
    ring(at,hz*1.73,level*.39,.011,.00028);
    at+=gap;gap*=.54;level*=.44;
   }
  }
 }else{
  // One muted bell for a retained item, a rising major arpeggio for success.
  const notes=cue==='success'?[[0,659,.76],[.115,831,.78],[.23,988,.8],[.392,1318,1]]:[[0,784,1]];
  for(const [at,hz,vol] of notes){
   ring(at,hz,.56*vol,.19,.004);
   ring(at,hz*1.004,.17*vol,.15,.003);
   ring(at,hz*2.006,.22*vol,.091);
   ring(at,hz*2.72,.14*vol,.045);
   ring(at,hz*4.12,.066*vol,.029);
  }
 }
 // A little room reflection without a persistent reverb node.
 let peak=0;
 for(let i=0;i<out.length;i++){
  out[i]+=(i>=992 ? .115*out[i-992] : 0)+(i>=1696 ? .073*out[i-1696] : 0);
  peak=Math.max(peak,Math.abs(out[i]));
 }
 const gain=({hammer:.79,fail:.29,success:.39,destroyed:.78})[cue]/peak;
 for(let i=0;i<out.length;i++)out[i]*=gain*Math.min(1,(out.length-1-i)/320);
 return buffer;
}
