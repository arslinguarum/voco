// Turns free text into clean Esperanto lines for the voice. No browser or model needed.
export class VocoError extends RangeError{
  constructor(code,message,detail=''){super(message);this.code=code;this.detail=detail}
}
const digits='nul unu du tri kvar kvin ses sep ok naŭ'.split(' ')
export function number(n){
  if(n<10)return digits[n]
  for(const [base,name] of [[1e9,'miliardo'],[1e6,'miliono']]){
    if(n>=base){
      const q=Math.floor(n/base),r=n%base
      return number(q)+' '+name+(q>1?'j':'')+(r?' '+number(r):'')
    }
  }
  for(const [base,name] of [[1000,'mil'],[100,'cent'],[10,'dek']]){
    if(n>=base){
      const q=Math.floor(n/base),r=n%base
      return (q===1?'':number(q)+(base===1000?' ':''))+name+(r?' '+number(r):'')
    }
  }
}
const spell=s=>Array.from(s,d=>digits[d]).join(' ')
// Long ungrouped digits are usually phone numbers or codes, unless they are round.
function integer(s,grouped=false){
  const whole=s==='0'||s[0]!=='0'&&(s.length<=6||s.length<=12&&(grouped||s.endsWith('000')))
  return whole?number(+s):spell(s)
}
function decimal(whole,fraction,grouped){
  return integer(whole,grouped)+(fraction?' komo '+spell(fraction):'')
}
// 1.500 and 1,500.75 are thousands. 3,14 and 3.14 are decimals. Dates, times and lists are split.
function figure(s){
  if(/^[1-9]\d{0,2}([\u00a0\u2009\u202f]\d{3})+(?!\d)/.test(s))s=s.replace(/[\u00a0\u2009\u202f]/g,'.')
  if(/[\u00a0\u2009\u202f]/.test(s))return s.split(/[\u00a0\u2009\u202f]/).map(figure).join(' ')
  if(/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)){
    const [whole,fraction]=s.replaceAll('.','').split(',')
    return decimal(whole,fraction,true)
  }
  if(/^[1-9]\d{0,2}(,\d{3})+\.\d+$/.test(s)||/^[1-9]\d{0,2}(,\d{3}){2,}$/.test(s)){
    const [whole,fraction]=s.replaceAll(',','').split('.')
    return decimal(whole,fraction,true)
  }
  if(/^\d+[.,]\d+$/.test(s))return decimal(...s.split(/[.,]/))
  return s.split(/([.:,])/).map(x=>/\d/.test(x)?integer(x):x===','?', ':' ').join('')
}
// Abbreviations read in full. Those marked true can also end a sentence.
const abbreviations=[
  ['k\\.? ?t\\.? ?p\\.?','kaj tiel plu',true],['k\\. ?a\\.','kaj aliaj',true],
  ['t\\. ?e\\.','tio estas'],['i\\. ?a\\.','inter alie'],['ekz\\.','ekzemple'],['bv\\.','bonvolu'],['prof\\.','profesoro'],
  ['s-ro','sinjoro'],['s-ron','sinjoron'],['s-ino','sinjorino'],['s-inon','sinjorinon'],
  ['d-ro','doktoro'],['d-ron','doktoron'],['n-ro','numero'],['n-ron','numeron']
].map(([pattern,full,end])=>[new RegExp('(?<![\\p{L}\\p{N}.-])'+pattern+'(?![\\p{L}\\p{N}])(?<end>\\s*(?:$|\\n|\\s\\p{Lu}))?','giu'),full,end])
function expand(text){
  for(const [pattern,full,end] of abbreviations){
    text=text.replace(pattern,(match,...rest)=>{
      const tail=rest.at(-1).end??''
      return full+(end&&tail&&/\.\s*(\p{Lu})?$/u.test(match)?'.':'')+tail
    })
  }
  return text
}
const letters='a-pr-vzĉĝĥĵŝŭ'
const foreign={q:'k',w:'v',x:'ks',ñ:'nj',ß:'ss',ł:'l',ø:'o',đ:'d',æ:'ae',œ:'oe',ı:'i'}
// Closest Esperanto spelling for names such as José or Marx.
function adapt(s){
  return s.replace(/qu/g,'kv').replace(/[^\P{L}a-pr-vzĉĝĥĵŝŭ]/gu,c=>foreign[c]??(c==='y'?c:c.normalize('NFD').replace(/\p{M}/gu,'')))
    .replace(/[qwx]/g,c=>foreign[c]).replace(/y(?=[aeiou])/g,'j').replace(/y/g,'i')
}
function clean(text){
  let s=expand(text.normalize()).toLowerCase().normalize()
    // The city has its own Esperanto name. Novjorkio is the state.
    .replace(/(?<!\p{L})new[\s-]+york(?:\s+city)?(?:-?o?(n))?(?!\p{L})/gu,'novjorko$1')
    .replace(/([cghjsu])x/g,(_,c)=>'ĉĝĥĵŝŭ'['cghjsu'.indexOf(c)])
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200b-\u200d\u2060\ufe0e\ufe0f\u20e3\ufeff]/gu,' ')
    .replace(/[•·▪◦‣●*_#|\/\\]/g,' ')
    .replace(/−(?=\s*\d)|(?<![^\s(])-(?=\d)/g,' minus ')
    .replace(/(?<![\d.,])1\s?%/g,'1 procento').replace(/\s?%/g,' procentoj ')
    .replace(/&/g,' kaj ').replace(/\+/g,' plus ')
    // 15-a, 1960-aj, 3-foje and 1a attach their ending to the last word of the number.
    .replace(/(\d+(?:[.,:\u00a0\u2009\u202f]\d+)*)(?:-(\p{L}+)|(ajn|aj|an|a|e)(?!\p{L}))?/gu,
      (_,n,a='',b='')=>' '+figure(n)+a+b+' ')
  s=adapt(s)
    // Drop paired single quotes, then keep ’ only as the mark of an elided ending.
    .replace(/(?<![^\s("“«„])['‘]([^'‘’\n]*[^\s'‘’])['’](?![\p{L}])/gu,'$1')
    .replace(/(?<=\p{L})['’‘]/gu,'’ ').replace(/(?<!\p{L})['’‘]/gu,' ')
    .replace(/["“”„«»‹›()[\]{}-]/g,' ')
  return s
}
// A line break is a pause: short if the sentence goes on in lower case, full otherwise.
function breaks(text){
  const rows=text.split(/\r\n?|\n|\u2028|\u2029/)
  return rows.map((row,i)=>{
    const next=rows.slice(i+1).find(r=>/[\p{L}\p{N}]/u.test(r))
    if(!next||!/[\p{L}\p{N}]/u.test(row)||/[.!?,;:…–—]["”»’')\]\s]*$/u.test(row))return row
    return row+(rows[i+1]===next&&/^\s*\p{Ll}/u.test(next)?',':'.')
  }).join('\n')
}
export function lines(text){
  const s=clean(breaks(text)).replace(/[–—…;:]+/g,', ')
    .replace(/\s+/g,' ').replace(/ (?=[,.!?])/g,'').replace(/,[ ,]*(?=[,.!?])/g,'').trim()
  const unknown=new Set(s.match(new RegExp(`[^${letters}’ .,!?]`,'gu')))
  if(unknown.size){
    const list=[...unknown].slice(0,8).join(' ')
    throw new VocoError('characters','No puedo leer estos caracteres: '+list,list)
  }
  if(!/[aeiou]/.test(s))throw new VocoError('empty','Escribe al menos una palabra en esperanto.')
  const result=[]
  for(const [,body,end] of s.matchAll(/([^.!?]+)([.!?]*)/g)){
    let chunk=''
    for(const word of body.replace(/^[ ,]+|[ ,]+$/g,'').split(' ')){
      if(chunk.length+word.length>135){result.push(chunk.replace(/,$/,'')+',');chunk=''}
      chunk+=(chunk?' ':'')+word
    }
    if(chunk)result.push(chunk+(end[0]||'.'))
  }
  return result.flatMap(line=>line.split(/(?<=(?:^|[ ,])(?:sed|sub|apud),) *(?=[a-zĉĝĥĵŝŭ])/))
}
