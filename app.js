const $=s=>document.querySelector(s)
const text=$('#text'),speed=$('#speed'),go=$('#go'),player=$('audio'),save=$('#save'),statusLine=$('#status')
const art=$('#art')
for(let i=0;i<48;i++){
  const t=i/47
  art.insertAdjacentHTML('beforeend',`<path d="M3 78 C60 ${75-t*70} 70 ${15+t*180} 135 76 S215 ${-70+282*t} 270 74 C330 ${135-t*120} 350 ${135-t*120} 416 70" stroke="url(#t)" stroke-width="1.2" opacity=".69"/>`)
}
for(const [x,y,r] of [[92,22,10],[323,120,7],[360,16,5]]){
  art.insertAdjacentHTML('beforeend',`<path transform="translate(${x} ${y}) scale(${r})" fill="#7953ef" d="M0 -1Q.1 -.1 1 0Q.1 .1 0 1Q-.1 .1 -1 0Q-.1 -.1 0 -1"/>`)
}
$('#help').onclick=()=>$('dialog').showModal()
const messages={
  es:{title:'Voĉo · Texto a voz en esperanto',langs:'Idioma',placeholder:'Escribe o pega tu texto aquí…',listen:'Escuchar audio',close:'Cerrar',
    upper:'Mayúsculas',clear:'Borrar',undo:'Deshacer',sample:'Audio de ejemplo',old:'Audio anterior',yours:'Tu audio',again:'Genera de nuevo para actualizar',
    long:'El texto supera los 600 caracteres. Acórtalo para generar la voz.',
    load:'Descargando la voz…',start:'Preparando la voz…',speak:'Generando voz…',ready:'Audio listo.',cancelled:'Cancelado.',
    characters:'No puedo leer estos caracteres: ',empty:'Escribe al menos una palabra en esperanto.',length:'Se admiten hasta 600 caracteres.',
    complex:'Acorta las palabras, los números o el número de frases.',browser:'Tu navegador no es compatible. Actualízalo para usar Voĉo.',
    download:'No se pudo descargar la voz. Revisa la conexión y vuelve a intentarlo.',
    unknown:'No se pudo generar la voz. Recarga la página y prueba con un texto más corto.',
    engine:'No se pudo cargar el motor. Prueba con un navegador actualizado.',server:'Abre la aplicación desde el servidor web.'},
  eo:{title:'Voĉo · Esperanta teksto al voĉo',langs:'Lingvo',placeholder:'Tajpu aŭ algluu vian tekston ĉi tie…',listen:'Aŭskulti la sonon',close:'Fermi',
    upper:'Majuskloj',clear:'Viŝi',undo:'Malfari',sample:'Ekzempla sono',old:'Antaŭa sono',yours:'Via sono',again:'Kreu denove por ĝisdatigi',
    long:'La teksto superas 600 signojn. Mallongigu ĝin por krei la voĉon.',
    load:'Elŝutado de la voĉo…',start:'Preparado de la voĉo…',speak:'Kreado de la voĉo…',ready:'La sono estas preta.',cancelled:'Nuligita.',
    characters:'Mi ne povas legi ĉi tiujn signojn: ',empty:'Tajpu almenaŭ unu Esperantan vorton.',length:'La maksimumo estas 600 signoj.',
    complex:'Mallongigu la vortojn, la nombrojn aŭ la kvanton da frazoj.',browser:'Via retumilo ne taŭgas. Ĝisdatigu ĝin por uzi Voĉon.',
    download:'Ne eblis elŝuti la voĉon. Kontrolu la konekton kaj provu denove.',
    unknown:'Ne eblis krei la voĉon. Reŝargu la paĝon kaj provu pli mallongan tekston.',
    engine:'Ne eblis ŝargi la motoron. Provu per ĝisdata retumilo.',server:'Malfermu la aplikaĵon per retservilo.'}
}
// The Spanish page text lives in index.html.
const page={es:{},eo:{
  help:'Kiel uzi',heading:'Teksto al voĉo <br>en <em>Esperanto</em>',label:'Teksto en Esperanto',voice:'Pola voĉo',speed:'Rapido',go:'Krei voĉon',
  size:'La unua fojo elŝutas ĉirkaŭ 61 MB.',cancel:'Nuligi',save:'Elŝuti WAV',privacy:'Via teksto estas traktata en ĉi tiu aparato.',
  guide:`<h2 id="guide">Kiel uzi Voĉon</h2>
<p>1. Tajpu ĝis 600 signojn en Esperanto. Uzu la specialajn klavojn aŭ tajpu <b>cx, gx, hx, jx, sx, ux</b> por ricevi ĉ, ĝ, ĥ, ĵ, ŝ, ŭ. Premu ⇧ por majuskloj.</p>
<p>2. Elektu la rapidon. Provu 0,85× por ekzerciĝi aŭ 1,00× por konversacii. Premu <b>Krei voĉon</b>. La unua fojo elŝutas ĉirkaŭ 61 MB, kaj la retumilo konservas ilin por la sekvaj.</p>
<p>3. Aŭskultu la rezulton kaj premu <b>Elŝuti WAV</b>. Se vi ŝanĝas la tekston aŭ la rapidon, kreu la sonon denove.</p>
<p>La pola voĉo MC Speech proksimume redonas la prononcon de Esperanto. Nomoj kun fremdaj literoj estas legataj laŭ la plej proksima skribo, ekzemple «Marx» → «marks». Se nomo havas propran Esperantan formon, tajpu ĝin: Londono, Vaŝingtono. Uzu ĝisdatan retumilon kun WebAssembly.</p>
<p><a href="llms.txt" lang="en">Gvidilo por AI-agentoj kaj komandlinio (EN)</a></p>
<p><a href="https://github.com/arslinguarum/voco">Fontkodo kaj permesiloj</a></p>`
}}
for(const e of document.querySelectorAll('[data-t]'))page.es[e.dataset.t]=e.innerHTML
// Storage can be blocked, so the choice then lasts only for this visit.
function remember(value){
  try{
    if(value)localStorage.setItem('voco-lingvo',value)
    return localStorage.getItem('voco-lingvo')
  }catch{return null}
}
let lang=remember()
if(!messages[lang])lang=navigator.languages.some(l=>l.startsWith('es'))?'es':'eo'
let worker,busy=false,url,source=text.value,tempo=speed.value,removed='',upper=false,notice=''
const t=key=>messages[lang][key]
function translate(){
  document.documentElement.lang=lang
  document.title=t('title')
  for(const e of document.querySelectorAll('[data-t]'))e.innerHTML=page[lang][e.dataset.t]
  for(const b of document.querySelectorAll('#langs button'))b.setAttribute('aria-pressed',b.dataset.lang===lang)
  text.placeholder=t('placeholder')
  $('#langs').setAttribute('aria-label',t('langs'))
  player.setAttribute('aria-label',t('listen'))
  $('dialog form button').setAttribute('aria-label',t('close'))
  $('#upper').setAttribute('aria-label',t('upper'))
  refresh()
}
for(const b of document.querySelectorAll('#langs button'))b.onclick=()=>{lang=b.dataset.lang;remember(lang);translate()}
function refresh(){
  const long=text.value.length>600
  $('#count').textContent=text.value.length+' / 600'
  $('#count').classList.toggle('over',long)
  text.setAttribute('aria-invalid',long)
  const shown=(+speed.value).toFixed(2).replace('.',',')+'×'
  $('#value').textContent=shown
  speed.setAttribute('aria-valuetext',shown)
  go.disabled=busy||long||!text.value.trim()
  $('#clear b').textContent=t(removed?'undo':'clear')
  $('#clear').disabled=!removed&&!text.value
  const changed=source!==text.value||tempo!==speed.value
  $('#title').textContent=t(!url?'sample':changed?'old':'yours')
  $('#info').textContent=changed&&url?t('again'):'WAV · 22,05 kHz'
  $('#work').hidden=!busy
  // Keep the text when it is the same, so screen readers do not repeat it.
  const message=long&&!busy?t('long'):notice?t(notice.key)+(notice.detail||''):''
  if(statusLine.textContent!==message)statusLine.textContent=message
}
function say(key,detail){notice=key&&{key,detail};refresh()}
function edited(){if(!busy)notice='';refresh()}
text.oninput=()=>{removed='';edited()}
speed.oninput=edited
// The same button restores the text until something new is typed.
$('#clear').onclick=()=>{
  [text.value,removed]=removed?[removed,'']:['',text.value]
  text.focus();edited()
}
const keys=[]
function setUpper(on){
  upper=on
  $('#upper').setAttribute('aria-pressed',on)
  for(const [button,c] of keys)button.textContent=on?c.toUpperCase():c
}
function key(label){
  const button=document.createElement('button')
  button.textContent=label
  $('#keys').append(button)
  return button
}
const shift=key('⇧')
shift.id='upper'
shift.onclick=()=>setUpper(!upper)
for(const c of 'ĉĝĥĵŝŭ'){
  const button=key(c)
  button.lang='eo'
  keys.push([button,c])
  button.onclick=e=>{
    text.focus()
    const letter=upper||e.shiftKey?c.toUpperCase():c
    // insertText keeps the undo history of the browser. It also fires oninput.
    if(!document.execCommand('insertText',false,letter)){
      text.setRangeText(letter,text.selectionStart,text.selectionEnd,'end')
      text.oninput()
    }
    setUpper(false)
  }
}
setUpper(false)
function finish(key,detail){
  busy=false;say(key,detail)
}
function stop(key){
  worker?.terminate();worker=null;finish(key)
}
function show({stage,value,part,parts}){
  const bar=$('#bar')
  if(stage==='start')bar.removeAttribute('value')
  else bar.value=stage==='load'?value:(part-1)/parts
  $('#percent').textContent=stage==='load'?Math.round(value*100)+' %':stage==='speak'?part+' / '+parts:''
  say(stage)
}
$('#cancel').onclick=()=>{stop('cancelled');go.focus()}
go.onclick=()=>{
  const request={text:text.value,speed:+speed.value}
  player.pause()
  busy=true;show({stage:'start'})
  try{
    worker??=new Worker('./motor.mjs?v=4',{type:'module'})
    worker.onerror=()=>stop('engine')
    worker.onmessage=({data})=>{
      if(data.progress){show(data.progress);return}
      if(data.error){finish(data.error,data.detail);return}
      if(url)URL.revokeObjectURL(url)
      url=URL.createObjectURL(new Blob([data.audio],{type:'audio/wav'}))
      source=request.text;tempo=String(request.speed)
      player.src=save.href=url
      save.download='voco-esperanto.wav'
      finish('ready')
      player.play().catch(()=>{})
    }
    worker.postMessage(request)
  }catch{finish('server')}
}
translate()
