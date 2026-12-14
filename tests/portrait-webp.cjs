'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {createHash} = require('node:crypto');

// Keep the format checks dependency-free. When a native canvas is installed,
// also verify the decoded pixels so an empty or opaque placeholder cannot pass.
let canvas;
try { canvas = require('@napi-rs/canvas'); }
catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }

function imagePayload(bytes, width, height, src) {
  assert.equal(bytes.toString('ascii',0,4), 'RIFF', src);
  assert.equal(bytes.readUInt32LE(4)+8, bytes.length, src);
  assert.equal(bytes.toString('ascii',8,12), 'WEBP', src);
  const chunks = new Map();
  for (let pos=12; pos<bytes.length;) {
    const key=bytes.toString('ascii',pos,pos+4), size=bytes.readUInt32LE(pos+4);
    pos+=8;
    assert.ok(pos+size+(size&1)<=bytes.length, src);
    chunks.set(key,bytes.subarray(pos,pos+size));
    pos+=size+(size&1);
  }
  const header=chunks.get('VP8X');
  if (header) {
    assert.equal(header.length,10,src);
    assert.equal(header[0]&0x12,0x10,src+' must declare transparency without animation');
    assert.equal(header.readUIntLE(4,3)+1,width,src);
    assert.equal(header.readUIntLE(7,3)+1,height,src);
  }
  const lossless=chunks.get('VP8L');
  if (lossless) {
    assert.equal(lossless[0],0x2f,src);
    const bits=lossless.readUInt32LE(1);
    assert.equal((bits&0x3fff)+1,width,src);
    assert.equal(((bits>>>14)&0x3fff)+1,height,src);
    assert.equal(bits>>>28,1,src+' must use an alpha channel');
    return lossless;
  }
  const frame=chunks.get('VP8 ');
  assert.ok(header && frame && chunks.get('ALPH')?.length>1,src+' needs a color frame and alpha plane');
  assert.equal(frame.readUIntBE(3,3),0x9d012a,src);
  assert.equal(frame.readUInt16LE(6)&0x3fff,width,src);
  assert.equal(frame.readUInt16LE(8)&0x3fff,height,src);
  return frame;
}

module.exports = async function checkPortraits(rows, portrait, folder, width, height) {
  for (const invalid of [-1, rows.length, 2.3, null, '0', Infinity, NaN]) assert.equal(portrait(invalid),'');
  const hashes=new Set(),ctx=canvas?.createCanvas(width,height).getContext('2d');
  for (let index=0;index<rows.length;index++) {
    const src=portrait(index);
    assert.equal(src,'rpg/'+folder+'/fish/'+String(index+1).padStart(3,'0')+'.webp');
    const bytes=readFileSync(join(__dirname,'..',src));
    let payload=imagePayload(bytes,width,height,src);
    assert.ok(payload.length>=1024,src+' has unexpectedly little image detail');
    if (ctx) {
      const fish=await canvas.loadImage(bytes);
      assert.equal(fish.width,width,src);assert.equal(fish.height,height,src);
      ctx.clearRect(0,0,width,height);
      ctx.drawImage(fish,0,0);
      payload=ctx.getImageData(0,0,width,height).data;
      let clear=0, solid=0, darkest=765, brightest=0;
      for(let k=0;k<payload.length;k+=4){
        if(payload[k+3]===0)clear++;
        if(payload[k+3]<224)continue;
        solid++;
        const light=payload[k]+payload[k+1]+payload[k+2];
        darkest=Math.min(darkest,light);brightest=Math.max(brightest,light);
      }
      assert.ok(clear>width*height*.05 && solid>width*height*.05,src+' needs a cut-out body on transparency');
      assert.ok(brightest-darkest>90,src+' needs distinct highlights and shadows');
    }
    // Exclude metadata when comparing art. Duplicates with different tags still fail.
    const hash=createHash('sha256').update(payload).digest('hex');
    assert.ok(!hashes.has(hash),'Duplicate portrait for '+rows[index].name);
    hashes.add(hash);
  }
};
