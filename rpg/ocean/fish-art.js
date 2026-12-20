// Keep the journal, results dialog and landing canvas on the same transparent
// WebP. getCatchImage owns decoding and caching when a fish first appears.
const OceanFish=(()=>{
 const byName=new Map(oceanSpecies.map(row=>[row.name,row.portrait]));
 // Mouth x/y, landing rotation and visible width by portrait number.
 // For billfish, attach the line to the lower jaw at the base of the bill.
 const geometry=[
  [0.9504,0.5385,270,0.9321],
  [0.9542,0.549,270,0.9427],
  [0.9542,0.549,269,0.9347],
  [0.9561,0.5385,270,0.9454],
  [0.9485,0.5524,269,0.9371],
  [0.9504,0.5594,269,0.9406],
  [0.9485,0.5385,269,0.934],
  [0.9542,0.5664,269,0.9482],
  [0.9542,0.5629,269,0.9404],
  [0.9504,0.5769,269,0.9504],
  [0.9485,0.5594,270,0.941],
  [0.9561,0.5524,270,0.9447],
  [0.9523,0.549,270,0.9391],
  [0.9542,0.5524,270,0.941],
  [0.9561,0.5245,270,0.9457],
  [0.9599,0.521,270,0.9493],
  [0.9523,0.5524,269,0.9456],
  [0.9523,0.5524,269,0.947],
  [0.958,0.5769,269,0.9522],
  [0.958,0.5804,269,0.9624],
  [0.7347,0.5804,271,0.9458],
  [0.7385,0.5804,270,0.9463],
  [0.7347,0.5839,270,0.9486],
  [0.7424,0.5804,270,0.9448],
  [0.7462,0.5699,270,0.948],
  [0.75,0.5909,270,0.9468],
  [0.7271,0.6294,271,0.9398],
  [0.7424,0.6259,271,0.9398],
  [0.7328,0.6434,271,0.9438],
  [0.75,0.6119,272,0.944],
  [0.7271,0.5629,271,0.9337],
  [0.7271,0.5664,271,0.9439],
  [0.7309,0.5874,270,0.9412],
  [0.7424,0.5804,270,0.9466],
  [0.7462,0.5699,270,0.9427],
  [0.7366,0.5769,269,0.9456],
  [0.7118,0.5874,269,0.9467],
  [0.7156,0.5909,268,0.944],
  [0.729,0.5979,270,0.9427],
  [0.7118,0.6119,270,0.9468]
 ];
 function url(name){
  const id=byName.get(name);
  return id?'rpg/ocean/fish/'+String(id).padStart(3,'0')+'.webp':'';
 }
 function pose(name){
  return geometry[byName.get(name)-1];
 }
 function register(data,sources,poses){
  for(const {name,power,color,note,maxKg} of oceanSpecies){
   data[name]={power,color,note,max:maxKg,islandStyle:'speed'};
   sources[name]=url(name);
   poses[sources[name]]=pose(name);
  }
 }
 return {register,url,pose};
})();
