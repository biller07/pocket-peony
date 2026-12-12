// Wavefront OBJ for the gallery's indexed parametric surfaces. No camera transform.
;(function(root){
  'use strict'
  const pct=x=>Math.round(x*100)
  function encode({xyz,tris},{bloom,separation,layers}){
    // xyz contains position, normal, brightness, material and layer (stride 9).
    // Decimal JS numbers round-trip the original Float32 buffers. Keep the
    // original normals, including their signs, before two-sided lighting.
    const lines=[
      '# Pocket Peony | original digital artwork | open surfaces, not a solid',
      '# Right-handed XYZ, +Z up, relative units, no physical scale',
      '# Model coordinates only. No camera, projection, glaze or lighting.',
      '# Petal layers run from outside to inside. The last group is the centre.',
      '# bloom_pct='+pct(bloom)+' separation_pct='+pct(separation)+' layers='+layers
    ]
    for(let i=0;i<xyz.length;i+=9)lines.push('v '+xyz[i]+' '+xyz[i+1]+' '+xyz[i+2])
    for(let i=3;i<xyz.length;i+=9)lines.push('vn '+xyz[i]+' '+xyz[i+1]+' '+xyz[i+2])
    let previous=-1
    for(let i=0;i<tris.length;i+=3){
      const a=tris[i],b=tris[i+1],c=tris[i+2],layer=xyz[a*9+8]
      if(layer!==xyz[b*9+8]||layer!==xyz[c*9+8])throw Error('Mixed layers')
      if(layer!==previous){
        // Six is the centre's fixed layer code even if only one ring is shown.
        const name=layer===6?'flower_center':'petals_'+String(layer+1).padStart(2,'0')
        lines.push('o '+name,'g '+name,'s 1')
        previous=layer
      }
      const x=a+1,y=b+1,z=c+1
      lines.push('f '+x+'//'+x+' '+y+'//'+y+' '+z+'//'+z)
    }
    return lines.join('\n')+'\n'
  }
  function save(mesh,p){
    const file=new Blob([encode(mesh,p)],{type:'model/obj'})
    const a=document.createElement('a'),url=URL.createObjectURL(file)
    try{
      a.download='pocket-peony-'+p.layers+'L-bloom'+pct(p.bloom)+'-split'+pct(p.separation)+'.obj'
      a.href=url
      document.body.appendChild(a)
      a.click()
    }finally{
      a.remove()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
    }
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={encode}
  else root.PeonyOBJ={save}
})(globalThis)
