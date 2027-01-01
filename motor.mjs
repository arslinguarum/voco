import * as ort from './ort.wasm.min.mjs'
ort.env.wasm.numThreads=1
let model, map
const node=typeof process!=='undefined' && !!process.versions?.node
async function read(path){
  const url=new URL(path,import.meta.url)
  if(node){
    const {readFile}=await import('node:fs/promises')
    return readFile(url)
  }
  const res=await fetch(url)
  if(!res.ok)throw Error(path)
  return new Uint8Array(await res.arrayBuffer())
}
let loading
async function load(progress){
  progress('Preparando MC Speech… Primera carga de 75 MB.')
  if(node)ort.env.wasm.wasmBinary=await read('ort-wasm-simd-threaded.wasm')
  map=JSON.parse(new TextDecoder().decode(await read('voz.json'))).phoneme_id_map
  const parts=await Promise.all(['aa','ab','ac','ad'].map(id=>read('voz-'+id)))
  const bytes=new Uint8Array(parts.reduce((n,p)=>n+p.byteLength,0))
  let offset=0
  for(const p of parts){bytes.set(p,offset);offset+=p.byteLength}
  model=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']})
}
const digits='nul unu du tri kvar kvin ses sep ok naŭ'.split(' ')
function number(n){
  if(n<10)return digits[n]
  for(const [base,name] of [[1000,'mil'],[100,'cent'],[10,'dek']]){
    if(n>=base){
      const q=Math.floor(n/base),r=n%base
      return (q===1?'':number(q)+(base===1000?' ':''))+name+(r?' '+number(r):'')
    }
  }
}
function lines(text){
  const s=text.normalize().toLowerCase().replace(/([cghjsu])x/g,(_,c)=>'ĉĝĥĵŝŭ'['cghjsu'.indexOf(c)])
    .replace(/[0-9]+/g,n=>' '+(n.length<=6&&n[0]!=='0'?number(+n):Array.from(n,d=>digits[d]).join(' '))+' ')
    .replace(/[–—…;:]+/g,', ').replace(/["“”«»()'’()-]/g,' ').replace(/\s+/g,' ').trim()
  if(!/[aeiou]/.test(s)||/[^a-pr-vzĉĝĥĵŝŭ .,!?]/.test(s))return []
  const result=[]
  for(const [,body,end] of s.matchAll(/([^.!?]+)([.!?]*)/g)){
    let chunk=''
    for(const word of body.replace(/^[ ,]+|[ ,]+$/g,'').split(' ')){
      if(chunk.length+word.length>135){result.push(chunk+',');chunk=''}
      chunk+=(chunk?' ':'')+word
    }
    if(chunk)result.push(chunk+(end[0]||'.'))
  }
  return result.flatMap(line=>line.split(/(?<=(?:^|[ ,])(?:sed|sub|apud),) *(?=[a-zĉĝĥĵŝŭ])/))
}
// The Polish voice needs a longer velar fricative to contrast ĥ with h.
const ipa={c:'ts',ĉ:'tʃ',e:'ɛ',g:'ɡ',ĝ:'dʒ',h:'h',ĥ:'xxx',ĵ:'ʒ',o:'ɔ',ŝ:'ʃ',ŭ:'w'}
function phones(word,offset,line){
  const vowels=[...word.matchAll(/[aeiou]/g)]
  if(vowels.length&&!/^(la|de|al|en|kaj|ke|por|kun|el)$/.test(word)){
    const i=(vowels.at(-2)||vowels[0]).index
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
    .replace(/[a-zĉĝĥĵŝŭ]+/g,phones).replaceAll('|','')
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
  if(typeof text!=='string'||text.length>600)throw new RangeError('Se admiten hasta 600 caracteres.')
  if(!Number.isFinite(speed)||speed<.7||speed>1.4)throw new RangeError('Velocidad válida entre 0.7 y 1.4.')
  const chunks=lines(text)
  if(!chunks.length)throw new RangeError('Usa palabras en esperanto, números y puntuación básica.')
  if(chunks.join('').length>1200||chunks.length>60||chunks.some(s=>/[^ ,.!?]{81}/.test(s)))
    throw new RangeError('Acorta las palabras, los números o el número de frases.')
  loading??=load(progress).catch(error=>{loading=null;throw error})
  await loading
  const parts=[]
  for(const [i,line] of chunks.entries()){
    progress('Generando voz… '+(i+1)+' de '+chunks.length)
    parts.push(...await speak(line,speed))
  }
  return wav(parts)
}
if(!node && typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope){
  self.onmessage=async({data:{text,speed}})=>{
    try{
      const audio=await synthesize(text,speed,message=>postMessage(message))
      postMessage({audio},[audio])
    }catch(e){
      console.error(e)
      postMessage({error:e instanceof RangeError?e.message:'No se pudo generar la voz. Recarga la página y prueba con un texto más corto.'})
    }
  }
}
