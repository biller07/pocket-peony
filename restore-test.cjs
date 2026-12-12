// Node 24 · source is the bundled, procedurally generated 1.1.0 example.
// Each negative case changes one property; JSON cases get a fresh valid CRC.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {deflateSync,crc32}=require('node:zlib')
const {limit,read}=require('./recipe.js')
const readCard=require('./read-card.cjs')
const sample=fs.readFileSync(path.join(__dirname,'card-celadon.png'))
const settings=readCard(sample)
function chunk(tag,body=Buffer.alloc(0)){
  const c=Buffer.alloc(12+body.length)
  c.writeUInt32BE(body.length)
  c.write(tag,4);body.copy(c,8)
  c.writeUInt32BE(crc32(c.subarray(4,-4)),c.length-4)
  return c
}
const text=raw=>chunk('tEXt',Buffer.from('PocketPeony\0'+raw))
const sig=sample.subarray(0,8),header=sample.subarray(8,33),end=chunk('IEND')
const encoded=text(JSON.stringify(settings))
const stream=sample.subarray(45+sample.readUInt32BE(33),-12)
const prefix=(...chunks)=>Buffer.concat([sig,header,...chunks])
const withSettings=raw=>prefix(text(raw),stream,end)
const edit=fields=>withSettings(JSON.stringify({...settings,...fields}))
function flip(src,at){const p=Buffer.from(src);p[at]^=1;return p}
function examples(){
  return {
    stripped:prefix(stream,end),
    corrupt:flip(sample,58),
    duplicate:withSettings(JSON.stringify(settings).replace('"layers":6','"layers":7,"layers":6')),
    range:edit({layers:7}),
    duplicateChunk:prefix(encoded,encoded,stream,end)
  }
}
async function run(){
  let n=0,accepted=0
  const check=async(name,png,ok=false)=>{
    const action=()=>read(new File([png],'sample.png',{type:'image/png'}),new AbortController().signal)
    if(ok){
      assert.deepEqual(await action(),readCard(png),name)
      accepted++
    }else{
      assert.throws(()=>readCard(png),undefined,name)
      await assert.rejects(action(),undefined,name)
      n++
    }
  }
  await check('published PNG',sample,true)
  const raw=JSON.stringify(settings)
  const badHeader=(at,v)=>{const h=Buffer.from(header.subarray(8,-4));h[at]=v;return Buffer.concat([sig,chunk('IHDR',h),encoded,stream,end])}
  for(const [key,png] of Object.entries(examples()))await check(key,png)
  for(const [key,png] of Object.entries({
    signature:flip(sample,2),headerCRC:flip(sample,31),pixelCRC:flip(sample,sample.length-13),endCRC:flip(sample,sample.length-1),
    truncated:sample.subarray(0,-1),missingEnd:sample.subarray(0,-12),noImage:prefix(encoded,end),
    trailing:Buffer.concat([sample,Buffer.alloc(1)]),duplicateEnd:Buffer.concat([sample,end]),
    duplicateHeader:prefix(header,encoded,stream,end),wrongOrder:prefix(stream,encoded,end),
    width:badHeader(3,0),height:badHeader(7,0),bitDepth:badHeader(8,16),colourType:badHeader(9,3),
    compression:badHeader(10,1),filter:badHeader(11,2),interlace:badHeader(12,1),
    fakeLength:prefix(Buffer.from('ffffffff744558740000000000000000','hex')),
    oversizedText:withSettings('x'.repeat(1012)),badKeyword:prefix(chunk('tEXt',Buffer.from('Other\0'+raw)),stream,end),
    compressedText:prefix(encoded,chunk('zTXt'),stream,end),international:prefix(encoded,chunk('iTXt'),stream,end),
    badZlib:prefix(encoded,chunk('IDAT',Buffer.from([1,2,3])),end),
    shortRows:prefix(encoded,chunk('IDAT',deflateSync(Buffer.alloc(200))),end),
    longRows:prefix(encoded,chunk('IDAT',deflateSync(Buffer.alloc(4801*1600+1))),end),
    illegalFilter:prefix(encoded,chunk('IDAT',deflateSync(Buffer.alloc(4801*1600,8))),end),
    split:prefix(encoded,chunk('IDAT',Buffer.from([120])),chunk('pHYs',Buffer.alloc(9)),stream,end),
    chunks:prefix(encoded,Buffer.concat(Array(4096).fill(chunk('IDAT',Buffer.from([1])))),end),
    escapedDuplicate:withSettings('{"\\u0079aw":0,'+raw.slice(1)),
    duplicateArray:withSettings('{"rgb":[1,2,3],'+raw.slice(1)),
    nullValue:withSettings('null'),array:withSettings('[]'),invalidJSON:withSettings('{'),
    missingField:edit({source:undefined}),nested:edit({rgb:[156,218,[204]]}),proto:withSettings('{"__proto__":{},'+raw.slice(1)),
    infinite:withSettings(raw.replace('"yaw":0.78','"yaw":1e400')),longFile:Buffer.alloc(limit+1)
  }))await check(key,png)
  const settingsCases=[
    {version:'1'},{version:2},{source:'other'},{source:['tour']},{extra:1},{rgb:[156,218,204,0]},
    {rgb:'156,218,204'},{rgb:[156,'218',204]},{rgb:[156,218,255]},{rgb:[-1,0,0]},{layers:'6'},
    {layers:0},{layers:5.5},{layers:5},{bloom:1.1},{bloom:.8},{separation:-1},{separation:1.1},
    {yaw:1e6+1},{yaw:null},{yaw:'0.78'},{elevation:0},{elevation:Math.PI},{scale:'0.148'},
    {scale:.149},{shift:.821},{box:[100,95,999]},{box:[100,'95',1000]},{box:[100,95,1000,1]}]
  for(const [i,fields] of settingsCases.entries())await check('settings '+i,edit(fields))
  const gallery={source:'gallery',layers:1,bloom:1,separation:0,scale:.143,shift:.78,yaw:-12,elevation:.065}
  for(const [i,fields] of [{separation:.5},{bloom:.901},{shift:1.03},{elevation:.064},{scale:0}].entries()){
    await check('gallery '+i,edit({...gallery,...fields}))
  }
  // Boundary checks only. These two fixtures deliberately retain the original
  // pixel stream; CRC validates integrity, never provenance or visual identity.
  await check('gallery lower bound',edit(gallery),true)
  await check('tour upper bound',edit({yaw:1000000,elevation:Math.PI/2,separation:1,scale:.086,shift:1.03}),true)
  let accesses=0
  for(const props of [{size:limit+1},{size:0},{type:'image/jpeg'},{name:'photo.jpg'}]){
    const file={name:'sample.png',type:'image/png',size:sample.length,...props,arrayBuffer(){accesses++}}
    await assert.rejects(()=>read(file,new AbortController().signal))
  }
  assert.equal(accesses,0)
  console.log(n+' invalid PNGs rejected by both stream and Node readers, '+accepted+' valid structural cases, 4 file guards before read')
}
module.exports={examples,sample}
if(require.main===module)run().catch(err=>{console.error(err);process.exitCode=1})
