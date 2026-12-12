'use strict'
const assert=require('node:assert/strict')
const {model}=require('./flower.js').Porcelain
const {encode}=require('./obj.js')
const check=require('./check-obj.cjs')
const cases=[]
for(let layers=1;layers<=6;layers++){
  for(const [bloom,separation] of [[0,0],[1,1],[.89,1]])cases.push({bloom,separation,layers})
}
cases.push({bloom:.9,separation:0,layers:6},{bloom:.9,separation:.37,layers:6},
  {bloom:.89,separation:0,layers:5})
let total=0,maxLengthError=0,split,whole
for(const p of cases){
  const {bloom,separation,layers}=p
  const make=()=>model(bloom,separation,layers)
  const original=make(),text=encode(original,p),fresh=make()
  assert.deepEqual(original,fresh)
  const result=check(text,fresh,p,0)
  const petals=[10,20,29,37,44,50][layers-1]
  assert.equal(result.vertices,522*petals+5571)
  assert.equal(result.normals,result.vertices)
  assert.equal(result.triangles,952*petals+7984)
  assert.equal(result.groups.length,layers+1)
  assert.equal(result.groups.at(-1).vertices,5571)
  assert.equal(result.groups.at(-1).triangles,7984)
  assert.equal(result.boundaryEdges,90*petals+2884)
  assert(text.includes('# bloom_pct='+Math.round(100*bloom)+' separation_pct='+Math.round(100*separation)+' layers='+layers+'\n'))
  assert(!/^(?:mtllib|usemtl|vt) /m.test(text))
  total+=result.triangles
  maxLengthError=Math.max(maxLengthError,result.maxLengthError)
  if(layers===5&&bloom===.89){
    if(separation)split={text,original,p,result}
    else whole=result
  }
}
const {text,original,p,result}=split
assert.equal(encode(original,{...p,yaw:.3,elevation:.1,shift:2,scale:1,rgb:[0,0,0]}),text)
const spacing=1.38+1.02*(1-p.bloom)**1.25
for(const [i,g] of result.groups.entries()){
  const dz=spacing*(i===5?2.72:i-2)
  for(const bound of ['minZ','maxZ'])assert(Math.abs(g[bound]-whole.groups[i][bound]-dz)<1e-6)
}
const bad=[
  text.replace(/^v \S+/m,'v 42'),
  text.replace(/^vn \S+/m,'vn 2'),
  text.replace(/^vn \S+/m,'vn NaN'),
  text.replace('g petals_01','g petals_02'),
  text.replace('o petals_02','o petals_01'),
  text.replace(/^f \S+/m,'f 1//2'),
  text.replace(/^f (\S+) (\S+)/m,'f $2 $1'),
  text.replace(/^f \S+/m,'f 0//0'),
  text.replace(/^f .+$/m,'f 1//1 2//2'),
  text.replace(/^f .+\n/m,''),
  text.replace(/^f .+\n/m,'$&$&'),
  text.replace('o flower_center','o petals_06')
]
for(const invalid of bad){
  assert(invalid!==text)
  assert.throws(()=>check(invalid,original,p))
}
console.log(JSON.stringify({cases:cases.length,triangles:total,maxLengthError,mutationsRejected:bad.length}))
