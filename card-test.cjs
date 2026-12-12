'use strict'
// Check an original Chromium export by replaying the saved projection.
// Only opaque sculpture pixels are compared. Paper, shadows and text are excluded.
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const {inflateSync,crc32}=require('node:zlib')
const readCard=require('./read-card.cjs')
const {Porcelain}=require('./flower.js')
function paeth(a,b,c){
  const p=a+b-c, da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c)
  return da<=db&&da<=dc?a:db<=dc?b:c
}
function decode(png){
  assert.deepEqual(Array.from(png.subarray(24,29)),[8,6,0,0,0])
  const chunks=[],tags=[]
  for(let i=8;i<png.length;){
    const n=png.readUInt32BE(i),end=i+n+8,tag=png.toString('ascii',i+4,i+8)
    assert.equal(crc32(png.subarray(i+4,end)),png.readUInt32BE(end))
    if(tag==='IDAT')chunks.push(png.subarray(i+8,end))
    else tags.push(tag)
    i=end+4
  }
  assert.deepEqual(tags,['IHDR','tEXt','IEND'])
  const stride=4800, image=Buffer.alloc(stride*1600)
  const raw=inflateSync(Buffer.concat(chunks),{maxOutputLength:image.length+1600})
  assert.equal(raw.length,image.length+1600)
  for(let i=0,j=0;i<raw.length;){
    const filter=raw[i++]
    assert(filter<=4)
    for(let x=0;x<stride;x++,j++){
      const a=x>=4?image[j-4]:0,b=image[j-stride]||0,c=x>=4?image[j-stride-4]||0:0
      const add=filter===0?0:filter===1?a:filter===2?b:filter===3?(a+b)>>1:paeth(a,b,c)
      image[j]=raw[i++]+add
    }
  }
  return image
}
function replay(png,settings){
  const p=readCard(png)
  if(settings)assert.deepEqual(p,settings)
  const output=decode(png),[x,y,size]=p.box
  const image={width:size,height:size,data:new Uint8ClampedArray(size*size*4)}
  Porcelain.renderer(Porcelain.model(p.bloom,p.separation,p.layers))(image,p.yaw,p.elevation,p.rgb,size*p.scale,p.shift)
  let pixels=0,different=0
  for(let i=0;i<size*size;i++){
    const offset=4*((y+Math.floor(i/size))*1200+x+i%size)
    if(image.data[4*i+3]!==255)continue
    pixels++
    if(image.data[4*i]!==output[offset]||image.data[4*i+1]!==output[offset+1]||
       image.data[4*i+2]!==output[offset+2]||output[offset+3]!==255)different++
  }
  return {pixels,different}
}

module.exports=replay
if(require.main===module){
  const png=fs.readFileSync(path.join(__dirname,'card-celadon.png'))
  const p=readCard(png)
  assert.equal(p.source,'tour')
  assert.deepEqual(p.rgb,[156,218,204])
  assert.equal(p.layers,6)
  assert.equal(p.separation,0)
  const result=replay(png)
  assert(result.pixels>100000)
  assert.equal(result.different,0)
  const broken=Buffer.from(png)
  broken[58]^=1
  assert.throws(()=>readCard(broken))
  assert.throws(()=>readCard(png.subarray(0,44)))
  assert.throws(()=>replay(png.subarray(0,png.length-12)))
  console.log('Celadon card',result,'invalid settings and truncated image rejected')
}
