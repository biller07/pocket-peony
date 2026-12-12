// Node 24. Same strict recipe, PNG and bounded scanline checks as the browser.
'use strict'
const {limit,parse,rows}=require('./recipe.js')
const {inflateSync}=require('node:zlib')
function readCard(png){
  const {recipe,pieces,stride}=parse(png)
  const compressed=Buffer.concat(pieces)
  const {buffer,engine}=inflateSync(compressed,{maxOutputLength:1600*stride,info:true})
  if(engine.bytesWritten!==compressed.length)throw Error('damaged')
  const check=rows(stride)
  check.push(buffer);check.end()
  return recipe
}
module.exports=readCard
if(require.main===module){
  ;(async()=>{
    const chunks=[]
    let total=0
    for await(const chunk of process.stdin){
      total+=chunk.length
      if(total>limit)throw Error('size')
      chunks.push(chunk)
    }
    console.log(JSON.stringify(readCard(Buffer.concat(chunks)),null,2))
  })().catch(()=>{console.error('Expected an intact Pocket Peony v1 PNG, up to 10 MiB.');process.exitCode=1})
}
