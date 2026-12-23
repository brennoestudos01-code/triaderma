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

// ======================================================
// TRIADERMA-TO — MÓDULO DE ALERTAS
// ======================================================

function mostrarAvisoTriaderma(resultado) {

    const area = document.getElementById("triaderma-alerta");

    if (!area) {
        console.warn("Área de alertas não encontrada.");
        return;
    }

    area.replaceChildren();
    area.hidden = true;

    const classe = String(resultado?.classe || "")
        .trim()
        .toUpperCase();

    let tipo = "";
    let titulo = "";
    let mensagem = "";
    let rodape = "";

    if (
        resultado?.abstencao === true ||
        resultado?.ood === true ||
        classe === "INCONCLUSIVO"
    ) {
        tipo = "inconclusivo";
        titulo = "CLASSIFICAÇÃO INCONCLUSIVA";

        mensagem =
            "Não foi possível obter uma classificação suficientemente confiável.";

        rodape =
            "Este resultado não exclui doença. Recomenda-se avaliação clínica.";

    } else if (classe === "OUTRA_LESÃO") {

        tipo = "outra";
        titulo = "ATENÇÃO — OUTRA LESÃO DERMATOLÓGICA";

        mensagem =
            "A análise identificou características mais compatíveis com condições dermatológicas diferentes de hanseníase e leishmaniose tegumentar.";

        rodape =
            "Recomenda-se avaliação clínica cuidadosa. Esta classificação não identifica uma doença específica, não confirma diagnóstico e não exclui as doenças-alvo.";

    } else {
        return;
    }

    const tituloElemento = document.createElement("div");
    tituloElemento.className = "triaderma-alerta__titulo";
    tituloElemento.textContent = "⚠ " + titulo;

    const mensagemElemento = document.createElement("p");
    mensagemElemento.className = "triaderma-alerta__mensagem";
    mensagemElemento.textContent = mensagem;

    const rodapeElemento = document.createElement("p");
    rodapeElemento.className = "triaderma-alerta__rodape";
    rodapeElemento.textContent = rodape;

    area.className =
        "triaderma-alerta triaderma-alerta--" + tipo;

    area.append(
        tituloElemento,
        mensagemElemento,
        rodapeElemento
    );

    area.hidden = false;
}

function limparAvisoTriaderma() {
    const area = document.getElementById("triaderma-alerta");

    if (area) {
        area.replaceChildren();
        area.hidden = true;
    }
}

// ======================================================


const clinico=()=>({idade:$('idade').value===''?null:+$('idade').value,sexo:$('sexo').value,local:$('local').value.trim(),anexos:$('anexos').checked,sensibilidade:$('sens').value||null,nervo:$('nervo').checked,ulcera:$('ulcera').checked,mata:$('mata').checked,semanas:$('sem').value===''?null:+$('sem').value});

function mostra(n){
  passo=n;
  document.querySelectorAll('[data-s]').forEach(s=>s.hidden=+s.dataset.s!==n);

  $('pos').textContent=n?`Passo ${n} de 5`:'';
  $('voltar').hidden=n<2;
  $('avancar').hidden=n===5;
  $('res').textContent='';

  if(n===5){
    const c=clinico();
    const orientacao=alertas(c);

    $('rev').textContent=`Código: ${$('cod').value}
Tom Monk: ${mst}
ITA°: ${ita??'não medido'}
Idade: ${c.idade??'não informada'}
Sexo: ${c.sexo||'não informado'}
Local: ${c.local||'não informado'}
Pelos/suor alterados: ${c.anexos?'sim':'não'}
Sensibilidade: ${c.sensibilidade??'não testada'}
Nervo espessado: ${c.nervo?'sim':'não'}
Úlcera: ${c.ulcera?'sim':'não'}
Mata: ${c.mata?'sim':'não'}
Semanas: ${c.semanas??'não informado'}

${orientacao}`;

    limparAvisoTriaderma();

    const hanseniase = c.sensibilidade==='alterada' || c.nervo;
    const leishmaniose = c.ulcera && (c.semanas>=3 || c.mata);

    if(hanseniase || leishmaniose){
      mostrarAvisoTriaderma({classe:"INCONCLUSIVO"});
    }
    
  } else {
    limparAvisoTriaderma();
  }

  scrollTo(0,0);
}

$('voltar').onclick=()=>mostra(passo-1);
$('avancar').onclick=async()=>{
  const erro=m=>$('res').textContent=m;
  if(passo===0){erro('Verificando…');try{await entrar($('user').value.trim(),$('senha').value)}catch(e){return erro(e.message)}$('senha').value='';$('abas').hidden=false}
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
    ['cod','sens','sem','foto','idade','sexo','local'].forEach(i=>$(i).value='');['tcle','anexos','nervo','ulcera','mata'].forEach(i=>$(i).checked=false);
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
async function entrar(u,s){
  if(!u)throw new Error('Informe o usuário.');
  await destrava(s);
  const m=await req((await loja('meta')).get('m'));
  if(!m.u){m.u=await cifra(chave,u);await req((await loja('meta','readwrite')).put(m,'m'))}
  else if(await abre(chave,m.u)!==u){chave=null;throw new Error('Usuário ou senha incorretos.')}
}
async function registros(){
  const s=await loja('av'),[ks,vs]=await Promise.all([req(s.getAllKeys()),req(s.getAll())]);
  return Promise.all(vs.map(async(v,i)=>({id:ks[i],r:JSON.parse(await abre(chave,v))})));
}
const el=(t,p={})=>Object.assign(document.createElement(t),p);
async function historico(){
  const L=$('lista');L.textContent='Carregando…';const todos=await registros();L.textContent=todos.length?'':'Nenhuma avaliação salva.';
  for(const{id,r}of todos.reverse()){
    const s=el('section'),dx=el('select'),met=el('input',{placeholder:'Método de confirmação (ex.: baciloscopia)',value:r.metodo||''}),ok=el('button',{textContent:'Salvar diagnóstico'}),del=el('button',{textContent:'Excluir avaliação'});
    ['Sem confirmação','Hanseníase','Leishmaniose tegumentar','Outra lesão'].forEach(t=>dx.append(el('option',{textContent:t})));dx.value=r.diagnostico||'Sem confirmação';
    s.append(el('h2',{textContent:r.cod+', '+new Date(r.data).toLocaleString('pt-BR')}),el('img',{src:'data:image/jpeg;base64,'+r.foto,alt:'Lesão de '+r.cod}),el('p',{textContent:r.alerta}),el('label',{textContent:'Diagnóstico de referência'}),dx,met,ok,del);
    ok.onclick=async()=>{const o=await cifra(chave,JSON.stringify({...r,diagnostico:dx.value,metodo:met.value}));await req((await loja('av','readwrite')).put(o,id));r.diagnostico=dx.value;r.metodo=met.value;ok.textContent='Diagnóstico salvo'};
    del.onclick=async()=>{if(!confirm('Excluir '+r.cod+'? Não há como desfazer.'))return;await req((await loja('av','readwrite')).delete(id));historico();conta()};
    L.append(s);
  }
}
function aba(h){$('tabA').ariaCurrent=!h;$('tabH').ariaCurrent=h;$('wiz').hidden=h;$('hist').hidden=!h;if(h)historico()}
$('tabA').onclick=()=>aba(false);$('tabH').onclick=()=>aba(true);$('sair').onclick=()=>location.reload();
const csv=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
$('zip').onclick=async()=>{
  if(!confirm('O arquivo sairá SEM criptografia. Guarde em local protegido. Continuar?'))return;
  const z=new JSZip(),col=['arquivo','cod','data','mst','ita','idade','sexo','local','sensibilidade','nervo','anexos','ulcera','mata','semanas','alerta','diagnostico','metodo'],lin=[col.join(';')];
  (await registros()).forEach(({id,r})=>{const arq=`imagens/${id}.jpg`;z.file(arq,r.foto,{base64:true});const t={...r,...r.clinico,arquivo:arq};lin.push(col.map(c=>csv(t[c])).join(';'))});
  z.file('registros.csv','\ufeff'+lin.join('\r\n'));
  const a=el('a',{href:URL.createObjectURL(await z.generateAsync({type:'blob'})),download:'triaderma-dados.zip'});a.click();
};
mostra(0);conta();
navigator.storage?.persist?.();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
