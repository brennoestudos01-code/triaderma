const $=id=>document.getElementById(id),cv=$('cv'),cx=cv.getContext('2d',{willReadFrequently:true});
let mst=null,ita=null,qual=null,blob=null;
['#f6ede4','#f3e7db','#f7ead0','#eadaba','#d7bd96','#a07e56','#825c43','#604134','#3a312a','#292420'].forEach((c,i)=>{
  const b=document.createElement('button');b.type='button';b.style.background=c;b.textContent=i+1;b.ariaLabel='Monk '+(i+1);b.ariaPressed=false;
  b.onclick=()=>{mst=i+1;[...$('mst').children].forEach(x=>x.ariaPressed=x===b)};$('mst').append(b)});

// Controle de qualidade: limiares provisórios, calibrar com fotos reais
function qualidade(){
  const {width:w,height:h}=cv,d=cx.getImageData(0,0,w,h).data,g=new Float32Array(w*h);let s=0;
  for(let i=0;i<g.length;i++){g[i]=.299*d[4*i]+.587*d[4*i+1]+.114*d[4*i+2];s+=g[i]}
  let m=0,m2=0,n=0;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,l=4*g[i]-g[i-1]-g[i+1]-g[i-w]-g[i+w];m+=l;m2+=l*l;n++}
  return{brilho:s/g.length,nitidez:m2/n-(m/n)**2};
}
$('foto').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  ita=null;blob=null;$('ita').textContent='Toque na pele sã ao lado da lesão.';
  const im=await createImageBitmap(f),k=Math.min(1,800/Math.max(im.width,im.height));
  cv.width=im.width*k;cv.height=im.height*k;cx.drawImage(im,0,0,cv.width,cv.height);cv.hidden=false;
  qual=qualidade();const p=[];
  if(Math.min(im.width,im.height)<720)p.push('resolução baixa');
  if(qual.brilho<60)p.push('foto escura');if(qual.brilho>200)p.push('foto estourada');
  if(qual.nitidez<40)p.push('foto sem foco');
  qual.problemas=p;$('q').textContent=p.length?'Refaça: '+p.join(', ')+'.':'Qualidade aceitável.';$('q').className=p.length?'w':'';
  if(!p.length)cv.toBlob(b=>blob=b,'image/jpeg',.92);
};
const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4, fl=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
cv.onclick=e=>{
  const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*cv.width/r.width,y=(e.clientY-r.top)*cv.height/r.height;
  const d=cx.getImageData(Math.max(0,x-7),Math.max(0,y-7),15,15).data;let R=0,G=0,B=0,n=0;
  for(let i=0;i<d.length;i+=4)if(d[i+3]){R+=lin(d[i]);G+=lin(d[i+1]);B+=lin(d[i+2]);n++}
  R/=n;G/=n;B/=n;
  const Y=.2126*R+.7152*G+.0722*B,Z=(.0193*R+.1192*G+.9505*B)/1.08883;
  const L=116*fl(Y)-16,b=200*(fl(Y)-fl(Z));
  ita=+(Math.atan2(L-50,b)*180/Math.PI).toFixed(1);
  $('ita').textContent=`ITA° ${ita} (estimativa sem calibração de cor)`;
};
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const db=(()=>{const r=indexedDB.open('triaderma2',1);r.onupgradeneeded=()=>{r.result.createObjectStore('av',{autoIncrement:true});r.result.createObjectStore('meta')};return req(r)})();
const loja=async(n,m='readonly')=>(await db).transaction(n,m).objectStore(n);
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=u=>{u=new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const de=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let chave=null,passo=0;
async function cifra(k,t){const iv=crypto.getRandomValues(new Uint8Array(12));return{iv:b64(iv),d:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(t)))}}
const abre=async(k,o)=>dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:de(o.iv)},k,de(o.d)));
async function destrava(s){
  if(s.length<8)throw new Error('A senha precisa de 8 caracteres ou mais.');
  const m=await req((await loja('meta')).get('m')),sal=m?de(m.sal):crypto.getRandomValues(new Uint8Array(16));
  const base=await crypto.subtle.importKey('raw',enc.encode(s),'PBKDF2',false,['deriveKey']);
  const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:sal,iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  if(m){try{await abre(k,m.teste)}catch{throw new Error('Senha incorreta.')}}
  else{const teste=await cifra(k,'ok');await req((await loja('meta','readwrite')).put({sal:b64(sal),teste},'m'))}
  chave=k;
}
const conta=async()=>$('n').textContent=(await req((await loja('av')).count()))+' avaliação(ões) neste aparelho.';
// Regras de alerta, NÃO é modelo de IA. Validar com dermatologista/protocolo do MS.
function alertas(c){
  const a=[];
  if(c.sensibilidade==='alterada'||c.nervo)a.push('Sinal de alerta para hanseníase: encaminhar para avaliação dermatoneurológica.');
  if(c.ulcera&&(c.semanas>=3||c.mata))a.push('Sinal de alerta para leishmaniose tegumentar: encaminhar para confirmação laboratorial.');
  return a.length?a.join(' '):'Indeterminado. A ausência de alerta não exclui doença; mantenha a avaliação clínica.';
}
const clinico=()=>({sensibilidade:$('sens').value||null,nervo:$('nervo').checked,ulcera:$('ulcera').checked,mata:$('mata').checked,semanas:$('sem').value===''?null:+$('sem').value});
function mostra(n){
  passo=n;document.querySelectorAll('[data-s]').forEach(s=>s.hidden=+s.dataset.s!==n);
  $('pos').textContent=n?`Passo ${n} de 5`:'';$('voltar').hidden=n<2;$('avancar').hidden=n===5;$('res').textContent='';
  if(n===5){const c=clinico();$('rev').textContent=`Código: ${$('cod').value}\nTom Monk: ${mst}\nITA°: ${ita??'não medido'}\nSensibilidade: ${c.sensibilidade??'não testada'}\nNervo espessado: ${c.nervo?'sim':'não'}\nÚlcera: ${c.ulcera?'sim':'não'}\nMata: ${c.mata?'sim':'não'}\nSemanas: ${c.semanas??'não informado'}\n\n${alertas(c)}`}
  scrollTo(0,0);
}
$('voltar').onclick=()=>mostra(passo-1);
$('avancar').onclick=async()=>{
  const erro=m=>$('res').textContent=m;
  if(passo===0){erro('Verificando…');try{await destrava($('senha').value)}catch(e){return erro(e.message)}$('senha').value=''}
  if(passo===1&&!($('tcle').checked&&$('cod').value.trim()))return erro('Marque o TCLE e informe o código.');
  if(passo===2&&!blob)return erro('Tire uma foto que passe no controle de qualidade.');
  if(passo===3&&!mst)return erro('Escolha o tom de pele.');
  mostra(passo+1);
};
$('salvar').onclick=async()=>{
  $('salvar').disabled=true;
  try{
    const c=clinico(),alerta=alertas(c),foto=b64(await blob.arrayBuffer());
    const o=await cifra(chave,JSON.stringify({cod:$('cod').value.trim(),data:new Date().toISOString(),mst,ita,qual,clinico:c,alerta,foto}));
    await req((await loja('av','readwrite')).add(o));
    // limpa tudo para não misturar participantes
    ['cod','sens','sem','foto'].forEach(i=>$(i).value='');['tcle','nervo','ulcera','mata'].forEach(i=>$(i).checked=false);
    mst=ita=qual=blob=null;cv.hidden=true;$('q').textContent='Use luz natural indireta, sem flash, com a lesão centralizada.';$('q').className='';$('ita').textContent='Depois da foto, toque na pele sã para calcular o ITA°.';
    [...$('mst').children].forEach(x=>x.ariaPressed=false);
    mostra(1);$('res').textContent='Salvo. '+alerta;conta();
  }catch{$('res').textContent='Não foi possível salvar. Libere espaço e tente de novo.'}
  $('salvar').disabled=false;
};
$('exp').onclick=async()=>{
  const m=await req((await loja('meta')).get('m')),itens=await req((await loja('av')).getAll()),a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({sal:m?.sal,itens})],{type:'application/json'}));a.download='triaderma-cifrado.json';a.click();
};
mostra(0);conta();
navigator.storage?.persist?.();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
