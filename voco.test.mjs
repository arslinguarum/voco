import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const cli=fileURLToPath(new URL('voco.mjs',import.meta.url))
function check(b){
  assert.equal(b.toString('ascii',0,4),'RIFF')
  assert.equal(b.toString('ascii',8,12),'WAVE')
  assert.equal(b.readUInt16LE(20),1)
  assert.equal(b.readUInt16LE(22),1)
  assert.equal(b.readUInt32LE(24),22050)
  assert.equal(b.readUInt16LE(34),16)
  assert.equal(b.readUInt32LE(40),b.length-44)
  assert.ok(b.length>4400 && b.subarray(44).some(x=>x))
}
test('stdin to binary stdout',()=>{
  const r=spawnSync(process.execPath,[cli],{input:'Ĉu vi ŝatas Esperanton?\n'})
  assert.equal(r.status,0,r.stderr.toString())
  check(r.stdout)
})
test('batch keeps going after errors and protects existing files',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'voco-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const input=[['Saluton!','a.wav',1],['Ne!','a.wav',1],['!!!','b.wav',1],
    ['Jes','b.wav',2],['a'.repeat(601),'b.wav',1],['Cxu vi sxatas Esperanton?','b.wav',0.85]]
    .map(([text,output,speed])=>JSON.stringify({text,output,speed})).join('\n')
  const r=spawnSync(process.execPath,[cli,'--batch'],{cwd,input})
  assert.equal(r.status,1)
  const rows=r.stdout.toString().trim().split('\n').map(s=>JSON.parse(s))
  assert.deepEqual(rows.map(x=>x.ok),[true,false,false,false,false,true])
  for(const {output,bytes} of rows.filter(x=>x.ok)){
    const b=readFileSync(join(cwd,output))
    assert.equal(b.length,bytes)
    check(b)
  }
})

test('link final stops without changing stress or real vowels',async()=>{
  const {pronunciation,synthesize}=await import('./motor.mjs')
  assert.equal(pronunciation('sed mi.'),'sˈɛdmˈi.')
  assert.equal(pronunciation('sub la tablo.'),'sˈubla tˈablɔ.')
  assert.equal(pronunciation('apud li.'),'ˈapudlˈi.')
  assert.equal(pronunciation('sedu. sed, mi.'),'sˈɛdu. sˈɛd, mˈi.')
  assert.equal(pronunciation('posedu ĝin.'),'pɔsˈɛdu dʒˈin.')
  for(const speed of [.7,1,1.4]){
    const b=Buffer.from(await synthesize('Sed. Sub. Apud.',speed))
    check(b)
    assert.ok(b.length>1.3*44100)
    const samples=new Int16Array(b.buffer,b.byteOffset+44,(b.length-44)/2)
    assert.ok(samples.slice(-5000).every(x=>x===0))
  }
})

test('MC Speech pronunciation cues preserve stress and word boundaries',async()=>{
  const {pronunciation:p}=await import('./motor.mjs')
  assert.notEqual(p('horo'),p('ĥoro'))
  assert.equal(p('ĉu vi'),'tʃʃˈu vˈi')
  assert.equal(p('ĉiumatene'),'tʃi-jumatˈɛnɛ')
  assert.equal(p('kiu kie kiam'),'kˈi-ju kˈi-jɛ kˈi-jam')
  assert.equal(p('mi amas vin'),'mˈiʔ ˈamas vˈin')
  assert.equal(p('ni estas'),'nˈiʔ ˈɛstas')
  assert.equal(p('mi volas teon'),'mˈi vˈɔlastˈɛ ɔn')
  assert.equal(p('mi volas teorion'),'mˈi vˈɔlas tɛɔrˈi-jɔn')
  assert.equal(p('ses'),'sˈɛss')
  assert.equal(p('lernejo'),'lɛrrnˈɛjɔ')
})

test('voiced stops before voiceless sounds work in multi-part sentences',async()=>{
  const {synthesize}=await import('./motor.mjs')
  for(const speed of [.7,1,1.4]){
    const b=Buffer.from(await synthesize('Sed ŝi estas apud tiu tablo, sub kiu estas kato.',speed))
    check(b)
    assert.ok(b.length>2*44100)
  }
})

test('numbers keep their value',async()=>{
  const {lines}=await import('./texto.mjs')
  for(const [text,expected] of [
    ['1.500 eŭroj','mil kvincent eŭroj.'],['1\u00a0500','mil kvincent.'],['1,234.5','mil ducent tridek kvar komo kvin.'],
    ['3.14','tri komo unu kvar.'],['3,14','tri komo unu kvar.'],['-5 gradoj','minus kvin gradoj.'],
    ['1000000','unu miliono.'],['2.000.000','du milionoj.'],['600123456','ses nul nul unu du tri kvar kvin ses.'],
    ['je 10:30','je dek tridek.'],['15.7.2027','dek kvin sep du mil dudek sep.'],['1,2,3','unu, du, tri.'],
    ['la 15-a de julio','la dek kvina de julio.'],['1%','unu procento.'],['25%','dudek kvin procentoj.'],
    ['007','nul nul sep.'],['999999','naŭcent naŭdek naŭ mil naŭcent naŭdek naŭ.']
  ])assert.deepEqual(lines(text),[expected],text)
  assert.deepEqual(lines('En 1887. Poste'),['en mil okcent okdek sep.','poste.'])
})

test('unsupported characters are adapted or named',async()=>{
  const {lines}=await import('./texto.mjs')
  for(const [text,expected] of [
    ['José en New York','jose en novjorko.'],['Mi vidis New Yorkon.','mi vidis novjorkon.'],['Nov-Jorkio','nov jorkio.'],['Marx','marks.'],['Wikipedia','vikipedia.'],['jes & ne','jes kaj ne.'],
    ['Saluton 😀!','saluton!'],['• unu','unu.'],['Cxu vi sxatas?','ĉu vi ŝatas?'],
    ['bv. legi, ekz. Zamenhof','bonvolu legi, ekzemple zamenhof.'],['pomoj ktp.','pomoj kaj tiel plu.']
  ])assert.deepEqual(lines(text),[expected],text)
  assert.throws(()=>lines('a@b 字 @'),{name:'RangeError',code:'characters',detail:'@ 字'})
  assert.throws(()=>lines('!!!'),{code:'empty'})
})

test('line breaks pause and elided words keep their stress',async()=>{
  const {lines}=await import('./texto.mjs')
  const {pronunciation:p}=await import('./motor.mjs')
  assert.deepEqual(lines('Unua linio\nDua linio\ndaŭro\n\nfino.'),['unua linio.','dua linio, daŭro.','fino.'])
  const say=text=>lines(text).map(p).join(' ')
  assert.equal(say("La esper' vivas"),'la ɛspˈɛr vˈivas.')
  assert.equal(say("amik' mia"),'amˈik mˈi-ja.')
  assert.equal(say("l'espero, dank' al vi"),'l ɛspˈɛrɔ, dˈaŋk al vˈi.')
  assert.equal(say("'amiko' mia"),say('amiko mia'))
})

test('download sizes and cache edition match the published files',async()=>{
  const {files,edition}=await import('./motor.mjs')
  for(const [name,size] of Object.entries(files))
    assert.equal(statSync(new URL(name,import.meta.url)).size,size,name)
  const sources=JSON.parse(readFileSync(new URL('recursos.json',import.meta.url)))
  const short=name=>sources[name][1].slice(0,8)
  assert.equal(edition,`voco-${short('voz.onnx')}-${short('ort-wasm-simd-threaded.wasm')}`)
})
