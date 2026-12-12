// Independent reader for this project's OBJ profile. No exporter import.
// The caller supplies the reference mesh and settings, never the file header.
'use strict'
const limit=8*1024*1024
function check(text,reference,shape,tolerance=1e-6){
  let line=0
  const must=(ok,why)=>{if(!ok)throw Error(why+' (line '+line+')')}
  must(typeof text==='string'&&text.length<=limit,'Expected OBJ up to 8 MiB')
  const {xyz,tris}=reference,n=xyz.length/9
  const positions=new Float64Array(n*3),normals=new Float64Array(n*3)
  const used=new Uint8Array(n),edges=new Map()
  const names=['petals_01','petals_02','petals_03','petals_04','petals_05','petals_06','flower_center']
  const wanted=names.slice(0,shape.layers).concat('flower_center')
  const groups=[]
  let nv=0,nn=0,nt=0,active=null,group='',smooth=false
  let maxPosition=0,maxNormal=0,maxLengthError=0,minDoubleArea=Infinity,opposed=0
  const decimal=/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
  function corner(word,i){
    const match=/^([1-9]\d*)\/\/([1-9]\d*)$/.exec(word)
    must(match,'Expected v//vn')
    const v=Number(match[1])-1,normal=Number(match[2])-1
    must(v<nv&&normal<nn&&normal===v,'Invalid vertex or normal index')
    must(v===tris[nt*3+i],'Face order, winding or vertex differs')
    const code=xyz[v*9+7]===1?6:xyz[v*9+8]
    must(group===names[code],'Face assigned to wrong layer')
    if(!used[v]){
      used[v]=1
      active.vertices++
      active.minZ=Math.min(active.minZ,positions[v*3+2])
      active.maxZ=Math.max(active.maxZ,positions[v*3+2])
    }
    return v
  }
  function edge(i,j){
    const id=Math.min(i,j)*n+Math.max(i,j),sign=i<j?1:-1
    if(!edges.has(id))edges.set(id,sign)
    else{
      must(edges.get(id)===-sign,'Repeated or inconsistently wound edge')
      edges.set(id,0)
    }
  }
  for(const row of text.split(/\r?\n/)){
    line++
    if(!row||row.startsWith('#'))continue
    const fields=row.split(/\s+/),[tag,x,y,z]=fields
    if(tag==='v'||tag==='vn'){
      const normal=tag==='vn',id=normal?nn++:nv++
      must(fields.length===4&&id<n&&!active,'Invalid vector count or size')
      const buffer=normal?normals:positions
      for(let k=0;k<3;k++){
        const s=fields[k+1],value=Number(s)
        must(decimal.test(s)&&Number.isFinite(value),'Invalid coordinate')
        buffer[id*3+k]=value
        const delta=Math.abs(value-xyz[id*9+k+(normal?3:0)])
        if(normal)maxNormal=Math.max(maxNormal,delta)
        else maxPosition=Math.max(maxPosition,delta)
        must(delta<=tolerance,normal?'Normal differs':'Position differs')
      }
      if(normal){
        const error=Math.abs(Math.hypot(+x,+y,+z)-1)
        must(error<=1e-6,'Non-unit normal')
        maxLengthError=Math.max(maxLengthError,error)
      }
    }else if(tag==='o'){
      must(fields.length===2&&x===wanted[groups.length]&&(!active||active.triangles>0),'Bad object')
      active={name:x,vertices:0,triangles:0,minZ:Infinity,maxZ:-Infinity}
      groups.push(active)
      group=''
      smooth=false
    }else if(tag==='g'){
      must(fields.length===2&&x===active?.name&&!group,'Bad group')
      group=x
    }else if(tag==='s'){
      must(group&&fields.length===2&&x==='1'&&!smooth,'Bad smoothing')
      smooth=true
    }else{
      must(tag==='f'&&fields.length===4&&smooth&&nt<tris.length/3,'Expected triangle')
      const i=corner(x,0),j=corner(y,1),k=corner(z,2)
      edge(i,j);edge(j,k);edge(k,i)
      const a=i*3,b=j*3,c=k*3,p=positions
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
      const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
      const dx=uy*vz-uz*vy,dy=uz*vx-ux*vz,dz=ux*vy-uy*vx
      const area=Math.hypot(dx,dy,dz)
      must(area>0,'Degenerate triangle')
      minDoubleArea=Math.min(minDoubleArea,area)
      const sum=d=>normals[a+d]+normals[b+d]+normals[c+d]
      if(dx*sum(0)+dy*sum(1)+dz*sum(2)<=0)opposed++
      active.triangles++
      nt++
    }
  }
  must(nv===n&&nn===n&&nt*3===tris.length&&used.every(v=>v===1),'Incomplete mesh')
  must(groups.length===wanted.length&&groups.every(g=>g.triangles>0),'Incomplete groups')
  let boundaryEdges=0
  for(const e of edges.values())if(e!==0)boundaryEdges++
  return {vertices:nv,normals:nn,triangles:nt,maxPosition,maxNormal,maxLengthError,
    minDoubleArea,opposed,boundaryEdges,groups}
}
module.exports=check
if(require.main===module){
  ;(async()=>{
    const args=process.argv.slice(2).map(Number),[bloom,split,layers]=args
    if(args.length!==3||!args.every(Number.isInteger)||bloom<0||bloom>100||split<0||split>100||layers<1||layers>6)
      throw Error('Usage: node check-obj.cjs BLOOM_PERCENT SPLIT_PERCENT LAYERS < file.obj')
    let size=0
    const chunks=[]
    for await(const b of process.stdin){
      size+=b.length
      if(size>limit)throw Error('Expected OBJ up to 8 MiB')
      chunks.push(b)
    }
    const ref=require('./flower.js').Porcelain.model(bloom/100,split/100,layers)
    console.log(JSON.stringify(check(Buffer.concat(chunks).toString(),ref,{layers}),null,2))
  })().catch(error=>{console.error(error.message);process.exitCode=1})
}
