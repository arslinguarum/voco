import * as ort from './ort.wasm.min.mjs'
import {lines,VocoError} from './texto.mjs?v=4'
ort.env.wasm.numThreads=1
let model, map
const node=typeof process!=='undefined' && !!process.versions?.node
// Exact sizes drive the progress bar and reject incomplete downloads.
export const files={
  'voz.json':6205,'voz-aa':16777216,'voz-ab':16777216,'voz-ac':16777216,'voz-ad':12890336,
  'ort-wasm-simd-threaded.wasm':11210254
}
// Start of the SHA-256 of the model and runtime in recursos.json. Change it when they change.
export const edition='voco-4c926111-71aef049'
const simd=Uint8Array.of(0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11)
async function openStore(){
  try{
    for(const name of await caches.keys())
      if(name.startsWith('voco-')&&name!==edition)await caches.delete(name)
    return await caches.open(edition)
  }catch{return null}
}
async function download(path,store,received){
  const url=new URL(path,import.meta.url),size=files[path]
  const saved=await store?.match(url).catch(()=>null)
  if(saved){
    const bytes=new Uint8Array(await saved.arrayBuffer())
    if(bytes.length===size){received(size);return bytes}
  }
  const res=await fetch(url)
  if(!res.ok||!res.body)throw Error(path)
  const bytes=new Uint8Array(size)
  let offset=0
  for(const reader=res.body.getReader();;){
    const {done,value}=await reader.read()
    if(done)break
    if(offset+value.length>size)throw Error(path)
    bytes.set(value,offset);offset+=value.length
    received(value.length)
  }
  if(offset!==size)throw Error(path)
  await store?.put(url,new Response(bytes)).catch(()=>{})
  return bytes
}
async function readAll(progress){
  const names=Object.keys(files)
  if(node){
    const {readFile}=await import('node:fs/promises')
    return Promise.all(names.map(name=>readFile(new URL(name,import.meta.url))))
  }
  const store=await openStore()
  const total=Object.values(files).reduce((a,b)=>a+b)
  let sum=0,last=0
  const received=n=>{
    sum+=n
    const percent=Math.floor(sum/total*100)
    if(percent>last)progress({stage:'load',value:(last=percent)/100})
  }
  return Promise.all(names.map(name=>download(name,store,received)))
}
let loading
async function load(progress){
  if(!WebAssembly.validate(simd))throw new VocoError('browser','Se necesita WebAssembly SIMD. Actualiza el navegador.')
  progress({stage:'load',value:0})
  let config,parts,wasm
  try{[config,...parts]=await readAll(progress);wasm=parts.pop()}
  catch{throw new VocoError('download','No se pudo descargar la voz. Revisa la conexión y vuelve a intentarlo.')}
  progress({stage:'start'})
  ort.env.wasm.wasmBinary=wasm
  map=JSON.parse(new TextDecoder().decode(config)).phoneme_id_map
  const bytes=new Uint8Array(parts.reduce((n,p)=>n+p.byteLength,0))
  let offset=0
  for(const p of parts){bytes.set(p,offset);offset+=p.byteLength}
  model=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']})
}
// The Polish voice needs a longer velar fricative to contrast ĥ with h.
const ipa={c:'ts',ĉ:'tʃ',e:'ɛ',g:'ɡ',ĝ:'dʒ',h:'h',ĥ:'xxx',ĵ:'ʒ',o:'ɔ',ŝ:'ʃ',ŭ:'w'}
function phones(word,offset,line){
  // Elision keeps the stress of the full word: esper’ is espero without its o.
  const elided=word.endsWith('’')
  if(elided)word=word.slice(0,-1)
  const vowels=[...word.matchAll(/[aeiou]/g)]
  if(vowels.length&&!/^(la|de|al|en|kaj|ke|por|kun|el)$/.test(word)){
    const i=(vowels.at(elided?-1:-2)||vowels[0]).index
    word=word.slice(0,i)+'ˈ'+word.slice(i)
  }
  // Mark hiatus only after calculating stress from the original spelling.
  // MC Speech otherwise weakens i to a glide or drops it entirely.
  word=word.replace(/i(?=ˈ?[aeou])/g,'i-j')
    .replace(/ˈe(?=o)/g,'ˈe ')
    .replace(/^ĉˈu$/,'ĉŝˈu')
    .replace(/^sˈes$/,'sˈess')
    .replace(/^lern/,'lerrn')
    .replace(/^s(?=ˈ?i)/,'s_')
  if(/^[mn]ˈi$/.test(word) && /^ [aeiou]/.test(line.slice(offset+2)))word+='ʔ'
  return Array.from(word,c=>ipa[c]||c).join('').replace(/n(?=[kɡ])/g,'ŋ')
}
const rate=22050
// MC Speech adds a vowel after some voiced stops at a word boundary.
// Link phonemes only after assigning stress to each word separately.
const linked = /(?<=^|[ ,])(sed|sub|apud) (?=[a-zĉĝĥĵŝŭ])/g
const terminal = /(?:^|[ ,])(sed|sub|apud)[.!?,]$/
export function pronunciation(line){
  // A space at this boundary can make the voice say “volas u-teon”.
  return line
    .replace(/s (?=teoj?n?(?:[ ,.!?]|$))/g,'s|')
    .replace(linked,'$1|')
    .replace(/[a-zĉĝĥĵŝŭ]+’?/g,phones).replaceAll('|','')
}

// Use a trailing /s/ as an acoustic marker and remove it at its onset.
function trimMarker(samples,word){
  const frame=110
  let start=0,last=0
  for(let i=0;i+frame<=samples.length;i+=frame){
    let crossings=0,power=0
    for(let j=i+1;j<i+frame;j++){
      if(samples[j]*samples[j-1]<0)crossings++
      power+=samples[j]**2
    }
    if(crossings>35 && power>0.0001){
      if(i-last>frame*5)start=i
      last=i
    }
  }
  // Reject a missing marker or an initial /s/ followed by a loud vowel.
  if(start<frame*12 || last-start<frame*3)return null
  let peak=0,tail=0
  for(let i=0;i<samples.length;i++){
    const level=Math.abs(samples[i])
    if(i>=start)tail=Math.max(tail,level)
    else peak=Math.max(peak,level)
  }
  if(tail>peak*.85)return null
  // Leave more of the softer release of the final b.
  return samples.subarray(0,start-frame*(word==='sub'?3:word==='apud'?8:5))
}
// Separate a voiced stop from a following voiceless consonant to
// prevent Polish regressive devoicing. Remove the next leading pause.
async function speak(line,speed){
  const groups=line.split(/(?<=(?:^|[ ,])(?:sed|apud|sub)) (?=[cĉfĥkpstŝ])/)
  const parts=[]
  for(const [i,group] of groups.entries()){
    const last=i===groups.length-1
    let [voice,pause]=await render(last?group:group+'.',speed)
    if(i){
      const onset=voice.findIndex(x=>Math.abs(x)>.008)
      if(onset>440)voice=voice.subarray(onset-440)
    }
    parts.push(voice)
    if(last)parts.push(pause)
  }
  return parts
}
async function render(line,speed,useMarker=true){
  const stop=useMarker && line.match(terminal)?.[1]
  const sequence=pronunciation(line)
  const extended=stop==='apud'
  const input=stop?sequence.slice(0,-1)+(extended?'ʔs':'s')+sequence.at(-1):sequence
  const ids=[...map['^'],...map._]
  for(const c of input)ids.push(...map[c],...map._)
  ids.push(...map['$'])
  const int=(a,shape)=>new ort.Tensor('int64',BigInt64Array.from(a,BigInt),shape)
  const outputs=await model.run({input:int(ids,[1,ids.length]),input_lengths:int([ids.length],[1]),
    scales:new ort.Tensor('float32',Float32Array.of(.5,1.04/speed,.3),[3])})
  const raw=outputs[model.outputNames[0]].data
  const samples=stop?trimMarker(raw,stop):raw
  if(!samples)return render(line,speed,false)
  // Soften the initial aspiration up to the first voiced vowel.
  if(/^h[aeiou]/.test(line)){
    const onset=samples.findIndex(x=>Math.abs(x)>.055)
    if(onset>220 && onset<rate*.6){
      for(let i=0;i<onset;i++)samples[i]*=1-.45*Math.min(1,(onset-i)/220)
    }
  }
  for(let i=0;i<110;i++){samples[i]*=i/109;samples[samples.length-i-1]*=i/109}
  return [samples,new Float32Array(Math.floor(rate*(line.endsWith(',')?.1:.24)))]
}
function wav(parts){
  const n=parts.reduce((sum,p)=>sum+p.length,0)
  const buf=new ArrayBuffer(44+n*2),v=new DataView(buf)
  let pos=0,peak=0
  function ascii(s){for(const c of s)v.setUint8(pos++,c.charCodeAt(0))}
  function u32(i){v.setUint32(pos,i,true);pos+=4}
  function u16(i){v.setUint16(pos,i,true);pos+=2}
  ascii('RIFF');u32(36+n*2);ascii('WAVEfmt ');u32(16);u16(1);u16(1)
  u32(rate);u32(rate*2);u16(2);u16(16);ascii('data');u32(n*2)
  for(const p of parts)for(const x of p)peak=Math.max(peak,Math.abs(x))
  if(!Number.isFinite(peak)||peak<1e-6)throw Error('audio')
  for(const p of parts)for(const x of p)u16(Math.round(x*29000/peak))
  return buf
}
export async function synthesize(text,speed=1,progress=()=>{}){
  if(typeof text!=='string'||text.length>600)throw new VocoError('length','Se admiten hasta 600 caracteres.')
  if(!Number.isFinite(speed)||speed<.7||speed>1.4)throw new VocoError('speed','Velocidad válida entre 0.7 y 1.4.')
  const chunks=lines(text)
  if(chunks.join('').length>1200||chunks.length>60||chunks.some(s=>/[^ ,.!?]{81}/.test(s)))
    throw new VocoError('complex','Acorta las palabras, los números o el número de frases.')
  loading??=load(progress).catch(error=>{loading=null;throw error})
  await loading
  const parts=[]
  for(const [i,line] of chunks.entries()){
    progress({stage:'speak',part:i+1,parts:chunks.length})
    parts.push(...await speak(line,speed))
  }
  return wav(parts)
}
if(!node && typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope){
  self.onmessage=async({data:{text,speed}})=>{
    try{
      const audio=await synthesize(text,speed,progress=>postMessage({progress}))
      postMessage({audio},[audio])
    }catch(e){
      console.error(e)
      postMessage({error:e instanceof VocoError?e.code:'unknown',detail:e.detail})
    }
  }
}
