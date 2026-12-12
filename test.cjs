const assert=require('node:assert/strict')
const { model, renderer }=require('./flower.js').Porcelain
for(const bloom of [0,.5,.9,1]) for(const count of [1,3,6]) {
  const m=model(bloom,0,count),split=model(bloom,1,count)
  assert.equal(m.petalCount,({1:10,3:29,6:50})[count])
  assert(m.xyz.every(Number.isFinite))
  assert(m.tris.every(n=>n>=0&&n<m.xyz.length/9))
  assert.deepEqual(m.tris, split.tris)
  const dz=new Map()
  for(let i=0;i<m.xyz.length;i+=9){
    const layer=m.xyz[i+8], delta=split.xyz[i+2]-m.xyz[i+2]
    if(!dz.has(layer)) dz.set(layer,delta)
    assert(Math.abs(delta-dz.get(layer))<1e-5)
    assert.equal(m.xyz[i],split.xyz[i])
    assert.equal(m.xyz[i+1],split.xyz[i+1])
  }
  const render=renderer(m)
  const frame=yaw=>render({width:192,height:192,data:new Uint8ClampedArray(192*192*4)},yaw,1,[254,185,178],27,.8).data
  const a=frame(.64)
  assert(a.some(x=>x>0))
  assert.notDeepEqual(frame(.4),a)
  assert.deepEqual(frame(.64),a)
}
console.log('12 geometry and rasterization cases passed')
