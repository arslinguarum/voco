#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { synthesize } from './motor.mjs'

const help = `Voĉo · MC Speech · Node.js 22+
node voco.mjs "Ĉu vi ŝatas Esperanton?" -o question.wav [-s 1.0]
node voco.mjs -o speech.wav < text.txt
node voco.mjs "Saluton!" > speech.wav
node voco.mjs --batch < jobs.jsonl
One job per line: {"text":"Saluton!","output":"hello.wav","speed":1}
600 characters max, speed 0.7–1.4. Existing files are never replaced.`

async function render({text, speed, output}) {
  if(typeof output !== 'string' || !output.toLowerCase().endsWith('.wav'))
    throw Error('Expected an output path ending in .wav')
  const wav = Buffer.from(await synthesize(text, speed))
  await writeFile(output, wav, {flag:'wx'})
  return {ok:true, output, bytes:wav.length, seconds:(wav.length-44)/44100}
}

async function main(){
  const {values, positionals} = parseArgs({allowPositionals:true, options:{
    output:{type:'string',short:'o'}, speed:{type:'string',short:'s'},
    batch:{type:'boolean'}, help:{type:'boolean',short:'h'}
  }})
  if(values.help) return console.log(help)
  if(values.batch){
    if(positionals.length || values.output!==undefined || values.speed!==undefined) throw Error(help)
    let line=0
    for await(const row of createInterface({input:process.stdin,crlfDelay:Infinity})){
      line++
      if(!row.trim())continue
      try{
        const result=await render(JSON.parse(row))
        console.log(JSON.stringify({line,...result}))
      }catch(e){
        process.exitCode=1
        console.log(JSON.stringify({line,ok:false,error:e.message}))
      }
    }
    return
  }
  if(positionals.length>1 || (!positionals.length && process.stdin.isTTY))throw Error(help)
  let [text]=positionals
  if(text===undefined){
    text=''
    process.stdin.setEncoding('utf8')
    for await(const part of process.stdin){
      text+=part
      if(text.length>602)throw Error('Maximum 600 characters')
    }
    text=text.replace(/\r?\n$/,'')
  }
  const speed=Number(values.speed??1)
  if(values.output!==undefined){
    console.log(JSON.stringify(await render({text,speed,output:values.output})))
  }else{
    if(process.stdout.isTTY)throw Error('Use -o file.wav or pipe stdout')
    process.stdout.write(Buffer.from(await synthesize(text,speed)))
  }
}
main().catch(e=>{console.error(JSON.stringify({ok:false,error:e.message}));process.exitCode=1})
