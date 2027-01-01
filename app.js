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
let worker,busy=false,url,source=text.value,tempo=speed.value
function refresh(){
  $('#count').textContent=text.value.length+' / 600'
  $('#value').textContent=(+speed.value).toFixed(2)+'×'
  go.disabled=busy||!text.value.trim()
  const changed=source!==text.value||tempo!==speed.value
  $('#title').textContent=!url?'Audio de ejemplo':changed?'Audio anterior':'Tu audio'
  $('#info').textContent=changed&&url?'Genera de nuevo para actualizar':'WAV · 22,05 kHz'
  if(!busy)statusLine.textContent=''
}
text.oninput=speed.oninput=refresh
$('#clear').onclick=()=>{text.value='';text.focus();refresh()}
for(const c of 'ĉĝĥĵŝŭ'){
  const button=document.createElement('button')
  button.textContent=c
  button.onclick=e=>{
    if(text.value.length<600||text.selectionStart!==text.selectionEnd)
      text.setRangeText(e.shiftKey?c.toUpperCase():c,text.selectionStart,text.selectionEnd,'end')
    text.focus();refresh()
  }
  $('#keys').append(button)
}
function finish(message){
  busy=false;refresh();statusLine.textContent=message
}
go.onclick=()=>{
  const request={text:text.value,speed:+speed.value}
  player.pause()
  busy=true;refresh();statusLine.textContent='Preparando la voz…'
  try{
    worker??=new Worker('./motor.mjs?v=2',{type:'module'})
    worker.onerror=()=>{worker.terminate();worker=null;finish('No se pudo cargar el motor. Prueba con un navegador actualizado.')}
    worker.onmessage=({data})=>{
      if(typeof data==='string'){statusLine.textContent=data;return}
      if(data.error){finish(data.error);return}
      if(url)URL.revokeObjectURL(url)
      url=URL.createObjectURL(new Blob([data.audio],{type:'audio/wav'}))
      source=request.text;tempo=String(request.speed)
      player.src=save.href=url
      save.download='voco-esperanto.wav'
      finish('Audio listo.')
      player.play().catch(()=>{})
    }
    worker.postMessage(request)
  }catch{finish('Abre la aplicación desde el servidor web.')}
}
refresh()
