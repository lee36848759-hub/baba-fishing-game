'use strict';
// Coordinates belong to the trimmed illustrations, independent of hero stats.
// The rod, line, wings and contact shadows share the same anchors in every view.
const SoulOutfit=(()=>{
 const url=(form,view)=>'rpg/souls/'+form+'-'+view+'.webp';
 const poses={
  ivory:{
   front:{grip:[.927,.311],socket:[.509,.233,0,0],feet:[[.313,.994],[.675,.994]]},
   back: {grip:[.930,.311],socket:[.500,.228,0,0],feet:[[.296,.994],[.724,.994]]},
   wind: {grip:[.763,.096],socket:[.566,.213,-.04,.07],feet:[[.279,.994],[.758,.994]]},
   cast: {grip:[.947,.138],socket:[.506,.218,.16,.14],feet:[[.265,.994],[.638,.994]]}
  },
  guardian:{
   front:{grip:[.923,.323],socket:[.458,.221,0,0],feet:[[.178,.994],[.738,.994]]},
   back: {grip:[.927,.305],socket:[.472,.211,0,0],feet:[[.189,.994],[.742,.994]]},
   wind: {grip:[.757,.060],socket:[.502,.201,0,.06],feet:[[.161,.994],[.836,.994]]},
   cast: {grip:[.939,.169],socket:[.420,.202,.02,.10],feet:[[.152,.994],[.704,.994]]}
  }
 };
 function pose(c,victory,frame){
  const form=RPG.soulForm(c);
  if(!form)return null;
  const art=poses[form];
  if(!art.front.img){
   art.front.front=true;
   for(const key of ['back','front','wind','cast']){
    art[key].img=BabaArt.image(url(form,key));
   }
  }
  const target=victory?art.front:frame===1?art.wind:frame===2?art.cast:art.back;
  if(BabaArt.ready(target.img))return target;
  return BabaArt.ready(art.back.img)?art.back:null;
 }
 return {url,pose,front:form=>poses[form].front};
})();
