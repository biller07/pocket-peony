// Node 24. Read just the recipe inserted after IHDR in an original Pocket Peony PNG.
'use strict'
const {crc32}=require('node:zlib')
const assert=require('node:assert/strict')
function readCard(png){
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.equal(png.toString('ascii',12,16),'IHDR')
  assert.equal(png.readUInt32BE(16),1200)
  assert.equal(png.readUInt32BE(20),1600)
  const len=png.readUInt32BE(33)
  assert(len>12&&len<1024)
  assert.equal(png.toString('ascii',37,53),'tEXtPocketPeony\0')
  assert.equal(crc32(png.subarray(37,41+len)),png.readUInt32BE(41+len))
  const p=JSON.parse(png.toString('utf8',53,41+len))
  assert.deepEqual(Object.keys(p).sort(),'bloom box elevation layers rgb scale separation shift source version yaw'.split(' '))
  assert(p.version===1&&['gallery','tour'].includes(p.source))
  assert.deepEqual(p.box,[100,95,1000])
  assert(Number.isInteger(p.layers)&&p.layers>=1&&p.layers<=6)
  for(const k of ['bloom','separation','yaw','elevation','scale','shift'])assert(Number.isFinite(p[k]))
  assert(p.bloom>=0&&p.bloom<=1&&p.separation>=0&&p.separation<=1)
  assert(p.elevation>=0&&p.elevation<=Math.PI/2&&p.scale>0&&p.scale<1&&p.shift>=0&&p.shift<=2)
  assert(Array.isArray(p.rgb)&&p.rgb.length===3&&p.rgb.every(n=>Number.isInteger(n)&&n>=0&&n<=255))
  return p
}
module.exports=readCard
if(require.main===module){
  try{console.log(JSON.stringify(readCard(require('node:fs').readFileSync(0)),null,2))}
  catch{console.error('Expected an original Pocket Peony v1 card with intact settings.');process.exitCode=1}
}
