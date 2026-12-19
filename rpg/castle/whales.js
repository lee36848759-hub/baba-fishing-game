// Indexed in the same order as castleSpecies. The two gatekeepers have
// separate portraits; their encounter slots are not part of this table.
function castleWhalePortrait(index){
 if(!Number.isInteger(index)||index<0||index>=castleWhalePortrait.poses.length)return '';
 return 'rpg/castle/whales/'+String(index+1).padStart(3,'0')+'.webp?v=quartz-1';
}
// Mouth x/y, landing angle, jaw-to-fluke span. The line attaches at the
// jaw, not at the tip of a forward-pointing horn.
castleWhalePortrait.poses=[
 [0.8167,0.5049,270,0.8066], [0.8788,0.4327,270,0.8687], [0.8919,0.497,270,0.8815],
 [0.9656,0.472,270,0.9551], [0.8937,0.4696,270,0.8839], [0.8288,0.7358,270,0.8189],
 [0.963,0.3396,270,0.9526], [0.7192,0.4854,270,0.7095], [0.929,0.4843,270,0.9187],
 [0.9206,0.478,270,0.9103], [0.9626,0.4622,270,0.9521], [0.9335,0.4565,270,0.9234],
 [0.9041,0.5818,270,0.8938], [0.9411,0.4238,270,0.931], [0.8792,0.4842,270,0.8689],
 [0.9164,0.4554,270,0.9063], [0.9722,0.4294,270,0.962], [0.9468,0.4617,270,0.9367],
 [0.8006,0.5469,270,0.7907], [0.7482,0.5095,270,0.7383], [0.8752,0.3904,270,0.8652],
 [0.944,0.4314,270,0.9339], [0.9359,0.3866,270,0.9259], [0.8755,0.6979,270,0.8655],
 [0.9015,0.4927,270,0.8901], [0.9006,0.4057,270,0.8904], [0.8924,0.4129,270,0.8823],
 [0.9098,0.4843,270,0.8994], [0.7417,0.5091,270,0.7316], [0.9121,0.4118,270,0.902]
];
