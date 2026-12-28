function inicia(DADOS,abreDb){
const $=i=>document.getElementById(i),el=(t,p={},...f)=>{const e=document.createElement(t);for(const k in p)k in e&&k!=='list'?e[k]=p[k]:e.setAttribute(k,p[k]);e.append(...f);return e};
const K='bon-rascunhos';let db=null,pronto=false,morto=false,conta=DADOS[0].id,filtro='tudo';
const val={},ui={},timers={},indo={};let ras={},ideias=[];
try{ras=JSON.parse(localStorage.getItem(K)||'{}')}catch{}
const guarda=()=>{try{localStorage.setItem(K,JSON.stringify(ras))}catch{}};
const vazio=v=>v==null||v===''||v===false||(Array.isArray(v)?v.every(vazio):typeof v==='object'&&Object.entries(v).every(([k,x])=>k==='_'||k==='encontramos'||vazio(x)));
const Q={};DADOS.forEach(c=>c.s.forEach(s=>s.i.forEach(q=>Q[q.id]={...q,conta:c.n,cid:c.id,secao:s.t})));
const LG=DADOS.find(c=>c.logins),extra=id=>{if(LG&&!Q[id]&&/^logins--x-/.test(id))Q[id]={k:'l',id,t:'Login',conta:LG.n,cid:LG.id,secao:'Contas',base:{},x:1}};
const st=(t,e)=>{$('st').textContent=t;$('st').classList.toggle('e',!!e)};
const estado=()=>{const n=Object.keys(ras).length;if(morto)return st('Sem conexão com o banco. Copie as respostas.',1);if(!pronto)return;st(n?'Salvando...':'Tudo salvo')};
// Valor que vale: o da casa ou, se ela não respondeu, o do Geral
const texto=v=>v==null?'':typeof v==='string'?v:[...(v.op||[]),v.txt].filter(Boolean).join(', ');
function ef(id){const q=Q[id];if(!vazio(val[id])||!q.h)return val[id];let v=val[q.h.de];if(vazio(v))return null;
 if(q.h.c){const l=(v||[])[q.h.l]||{};if(q.h.se&&l[q.h.se]!=='Sim')return null;v=l[q.h.c]}
 if(q.k==='c'&&typeof v==='string')return v?(q.o.includes(v)?{op:[v]}:{txt:v}):null;if(q.k==='q')return texto(v);return v}
const herda=id=>vazio(val[id])&&!vazio(ef(id));
const pinta=id=>{ui[id]?.();const b=document.querySelector(`#main [data-q="${CSS.escape(id)}"]`);if(b){const h=herda(id);b.classList.toggle('herdado',h);b.querySelector('.geral')?.classList.toggle('hid',!h)}};
const pintaTudo=()=>{for(const k in ui)pinta(k)};
function mudou(id,v){val[id]=v;ras[id]={v,em:Date.now()};guarda();numeros();estado();pinta(id);clearTimeout(timers[id]);timers[id]=setTimeout(()=>envia(id),700)}
async function envia(id){if(!db||!pronto||morto||indo[id]||!ras[id])return;indo[id]=1;const r=ras[id],q=Q[id];let ok=false;
 try{const d=db.doc('respostas/'+id);if(vazio(r.v))await d.delete();else await d.set({conta:q.conta,secao:q.secao,pergunta:q.t,prioridade:!!q.p,...(q.vale?{vale_para:q.vale}:{}),resposta:r.v,em:r.em});ok=true;if(ras[id]===r){delete ras[id];guarda()}}
 catch(e){if(/revoked|not_granted|capability/.test(e.code||''))morto=true;else{st('Não salvou agora. Tentando de novo.',1);setTimeout(()=>envia(id),e.code==='invalid_argument'||e.code==='quota_exceeded'?30000:4000)}}
 indo[id]=0;if(ok){estado();if(ras[id])envia(id)}else if(morto)estado()}
function numeros(){DADOS.forEach(c=>{const b=document.querySelector(`#tabs [data-c="${c.id}"] small`);if(!b)return;if(c.logins){const l=lista();b.textContent=l.filter(i=>cofre[i]).length+'/'+l.length;return}const l=c.s.flatMap(s=>s.i);b.textContent=l.filter(q=>!vazio(ef(q.id))).length+'/'+l.length})}
const area=(id,rot,cb)=>{const a=el('textarea',{id,rows:1,'aria-label':rot});a.oninput=()=>cb(a.value);return a};
const poe=(a,v)=>{if(document.activeElement!==a)a.value=v||''};
let nl=0;const listas={};const datalist=o=>{const k=o.join('|');if(!listas[k]){listas[k]='dl'+nl++;document.body.append(el('datalist',{id:listas[k]},...o.map(value=>el('option',{value}))))}return listas[k]};
function celula(id,rot,co,cb){if(!co)return area(id,rot,cb);if(co.fixo){const s=el('select',{id,'aria-label':rot},el('option',{value:''},''),...co.o.map(value=>el('option',{value},value)));s.onchange=()=>cb(s.value);return s}
 const i=el('input',{id,type:'text',autocomplete:'off','aria-label':rot});i.setAttribute('list',datalist(co.o));i.oninput=()=>cb(i.value);return i}
function campo(q){const id=q.id,box=el('div',{className:'q'+(q.m?'':' l')});box.dataset.q=id;
 const lab=el(q.k==='q'?'label':'span',{className:'lab'});if(q.k==='q')lab.htmlFor=id;if(q.p)lab.append(el('span',{className:'pri',title:'Prioridade'}));lab.append(q.t);if(q.h)lab.append(el('span',{className:'geral hid'},'Veio do Geral'));
 if(q.k==='q'){const a=area(id,q.t,v=>mudou(id,v));a.rows=q.n;a.removeAttribute('aria-label');box.append(lab,a);ui[id]=()=>poe(a,ef(id))}
 else if(q.k==='c'){const d=el('div',{className:'op',role:'group','aria-label':q.t});
  const bs=q.o.map(o=>{const b=el('button',{type:'button'},o);b.onclick=()=>{const v={op:[],txt:'',...ef(id)},tem=v.op.includes(o);v.op=q.u?(tem?[]:[o]):tem?v.op.filter(x=>x!==o):[...v.op,o];mudou(id,v)};return b});
  const t=el('input',{type:'text',id,placeholder:'Detalhes ou outra resposta','aria-label':'Detalhes: '+q.t,autocomplete:'off'});t.oninput=()=>mudou(id,{op:[],...ef(id),txt:t.value});
  d.append(...bs);box.append(lab,d,t);ui[id]=()=>{const v=ef(id)||{};bs.forEach((b,i)=>b.setAttribute('aria-pressed',(v.op||[]).includes(q.o[i])));poe(t,v.txt)}}
 else if(q.k==='v'){box.className='q l v';const b=el('button',{type:'button'},'Está certo'),a=area(id,'Correção de '+q.t,v=>mudou(id,{...(val[id]||{}),encontramos:q.e,correcao:v}));a.placeholder='Correção';b.onclick=()=>mudou(id,{...(val[id]||{}),encontramos:q.e,certo:!(val[id]||{}).certo});
  box.append(el('strong',{},q.t),el('span',{},q.e),el('div',{className:'op'},b),a);ui[id]=()=>{const v=val[id]||{};b.setAttribute('aria-pressed',!!v.certo);poe(a,v.correcao)}}
 else{const fixo=q.r.some(Boolean),tb=el('tbody'),cs=[];const copia=()=>Array.from(ef(id)||[],l=>({...l}));
  const grava=v=>{for(let n=0;n<v.length;n++){v[n]={...v[n]};if(fixo)v[n]._=q.r[n]}mudou(id,v)};
  const linha=i=>{const tr=el('tr');q.c.forEach((c,j)=>{if(j===0&&fixo){tr.append(el('td',{className:'n'},q.r[i]));return}
   const a=celula(id+'-'+i+'-'+j,(q.r[i]||'Linha '+(i+1))+', '+c,q.co[j],x=>{const v=copia();while(v.length<=i)v.push({});v[i][c]=x;grava(v)});cs.push([a,i,c]);tr.append(el('td',{'data-l':c},a))});tb.append(tr)};
  let n=q.r.length;for(let i=0;i<n;i++)linha(i);box.append(lab,el('table',{},el('colgroup',{},...q.w.map(w=>{const e=el('col');e.style.width=w+'%';return e})),el('thead',{},el('tr',{},...q.c.map(c=>el('th',{scope:'col'},c)))),tb));
  if(!fixo){const b=el('button',{type:'button',className:'mais'},'Adicionar linha');b.onclick=()=>{linha(n++);cs[cs.length-q.c.length][0].focus()};box.append(b)}
  else if(q.r[0]==='Segunda'){const b=el('button',{type:'button',className:'mais'},'Repetir a primeira linha preenchida nos dias em branco');b.onclick=()=>{const v=copia(),m=v.find(l=>!vazio(l));if(!m)return;grava(q.r.map((_,i)=>vazio(v[i])?{...m}:v[i]))};box.append(b)}
  ui[id]=()=>{const v=ef(id)||[];while(!fixo&&n<v.length)linha(n++);cs.forEach(([a,i,c])=>poe(a,(v[i]||{})[c]))}}
 return box}
// Cofre: a senha é criptografada no aparelho; o banco só recebe o texto embaralhado
const cofre={},enc=new TextEncoder(),dec=new TextDecoder(),b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let meta=null,cofrePronto=false,chave=null,claras={},relogio;
const deriva=async(s,m)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:un(m.sal),iterations:m.voltas},await crypto.subtle.importKey('raw',enc.encode(s),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const cifra=async(k,id,t)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return{iv:b64(iv),ct:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(id)},k,enc.encode(t)))}};
const decifra=async(k,id,d)=>dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(d.iv),additionalData:enc.encode(id)},k,un(d.ct)));
const tranca=()=>{if(!chave)return;chave=null;claras={};if(LG&&conta===LG.id)tela()};
const mexeu=()=>{clearTimeout(relogio);if(chave)relogio=setTimeout(tranca,600000)};['pointerdown','keydown'].forEach(e=>addEventListener(e,mexeu));addEventListener('pagehide',tranca);
async function abreClaras(){for(const id in cofre)if(chave&&claras[id]?.ct!==cofre[id].ct){const d=cofre[id];try{const t=await decifra(chave,id,d);if(chave)claras[id]={ct:d.ct,t}}catch{claras[id]={ct:d.ct,erro:1}}}for(const id in claras)if(!cofre[id])delete claras[id]}
const lista=()=>[...LG.s[0].i.map(q=>q.id),...Object.keys(Q).filter(i=>Q[i].x&&!vazio(val[i])).sort((a,b)=>(val[a].criado||0)-(val[b].criado||0))];
function caixaCofre(){const b=el('div',{className:'cofre'}),msg=el('p',{className:'msg',role:'alert'});const inp=(id,ph)=>el('input',{type:'password',id,placeholder:ph,'aria-label':ph,autocomplete:'new-password'});
 if(!globalThis.crypto?.subtle){b.append(el('strong',{},'Este navegador não consegue abrir o cofre.'));return b}
 if(chave){const t=el('button',{type:'button',className:'bt'},'Trancar cofre');t.onclick=tranca;b.append(el('p',{},el('strong',{},'Cofre aberto. '),'Ele se tranca sozinho depois de 10 minutos sem uso.'),t);return b}
 if(!cofrePronto){b.append(el('strong',{},'Abrindo o cofre...'));return b}
 const novo=!meta,a=inp('cofre1',novo?'Crie a senha do cofre':'Senha do cofre'),c=novo?inp('cofre2','Repita a senha'):null,ok=el('button',{type:'submit',className:'bt'},novo?'Criar cofre':'Abrir cofre');
 const f=el('form',{className:'lin'},a,...(c?[c]:[]),ok);
 f.onsubmit=async e=>{e.preventDefault();const s=a.value;if(novo&&s.length<12)return msg.textContent='Use pelo menos 12 caracteres.';if(novo&&s!==c.value)return msg.textContent='As duas senhas estão diferentes.';ok.disabled=true;ok.textContent='Abrindo...';
  try{if(novo){const m={sal:b64(crypto.getRandomValues(new Uint8Array(16))),voltas:600000},k=await deriva(s,m);if(meta)throw{ja:1};const t=await cifra(k,'meta','bon');await db.doc('cofre/meta').set({...m,...t});meta={...m,...t};chave=k}else{const k=await deriva(s,meta);await decifra(k,'meta',meta);chave=k}await abreClaras();mexeu();tela()}
  catch(x){msg.textContent=x.ja?'O cofre já foi criado em outro aparelho. Abra com a senha dele.':novo?'Não foi possível criar agora. Tente de novo.':'Senha incorreta.';ok.disabled=false;ok.textContent=novo?'Criar cofre':'Abrir cofre'}};
 b.append(el('strong',{},novo?'Crie o cofre das senhas':'Cofre trancado'),el('p',{},novo?'Só quem souber esta senha consegue ver as outras. Anote em lugar seguro: se esquecer, não há como recuperar.':'Digite a senha do cofre para ver e guardar senhas.'),f,msg);return b}
const doisToques=(b,t,f)=>{b.onclick=()=>{if(b.dataset.ok){f();return}const o=b.textContent;b.dataset.ok=1;b.textContent=t;setTimeout(()=>{delete b.dataset.ok;b.textContent=o},4000)}};
function login(id){const q=Q[id],v0=()=>({...q.base,...(val[id]||{})}),b=el('div',{className:'lg'}),h=LG.herda;b.dataset.q=id;const cs=[];
 const c=(k,r,t='text')=>{const i=el('input',{type:t,autocomplete:'off',autocapitalize:'none',spellcheck:false,id:id+'-'+k});i.oninput=()=>mudou(id,{...v0(),[k]:i.value});cs.push([i,k]);return el('label',{},r,i)};
 const s=el('input',{type:'password',id:id+'-senha',autocomplete:'new-password',autocapitalize:'none',spellcheck:false}),ve=el('button',{type:'button',className:'lk'},'Mostrar'),cp=el('button',{type:'button',className:'lk'},'Copiar');
 s.onchange=async()=>{const t=s.value;if(!chave)return;if(!t){s.value=claras[id]?.t||'';return}st('Guardando senha...');try{const d=await cifra(chave,id,t);await db.doc('cofre/'+id).set({...d,em:Date.now()});cofre[id]=d;claras[id]={ct:d.ct,t};numeros();st('Senha guardada')}catch{st('A senha não foi guardada. Tente de novo.',1)}};
 ve.onclick=()=>{const m=s.type==='password';s.type=m?'text':'password';ve.textContent=m?'Ocultar':'Mostrar'};cp.onclick=async()=>{try{await navigator.clipboard.writeText(s.value);cp.textContent='Copiada'}catch{cp.textContent='Não copiou'}setTimeout(()=>cp.textContent='Copiar',1500)};
 const op=['Senha recebida','Primeiro acesso feito','Senha trocada','Verificação em duas etapas ligada'].map(o=>{const x=el('button',{type:'button'},o);x.onclick=()=>{const v=v0(),f=v.feito||[];mudou(id,{...v,feito:f.includes(o)?f.filter(y=>y!==o):[...f,o]})};return x});
 const v=v0(),mais=el('details',{},el('summary',{},'Telefone, responsável e andamento'),el('div',{className:'c3'},c('telefone','Telefone da conta','tel'),c('administra','Quem administra?'),c('codigo','Quem recebe o código?')),el('div',{className:'op'},...op));
 b.append(el('h3',{},v.casa+' · '+v.plataforma),el('div',{className:'c3'},c('usuario','@ ou usuário'),c('email','E-mail','email'),el('div',{},el('label',{},'Senha',s),el('div',{className:'sen'},ve,cp))),mais);
 if(q.x){const r=el('button',{type:'button',className:'lk'},'Remover');doisToques(r,'Remover login e senha?',async()=>{try{if(cofre[id])await db.doc('cofre/'+id).delete();delete cofre[id];mudou(id,null);tela()}catch{st('Não removeu. Tente de novo.',1)}});b.append(r)}
 ui[id]=()=>{const v=v0();cs.forEach(([i,k])=>poe(i,v[k]||(h[k]?texto(val[h[k]]):'')));op.forEach(x=>x.setAttribute('aria-pressed',(v.feito||[]).includes(x.textContent)));s.disabled=ve.disabled=cp.disabled=!chave;s.placeholder=chave?(claras[id]?.erro?'Não foi possível abrir':'Digite a senha'):cofre[id]?'Guardada no cofre':'Abra o cofre';poe(s,chave?claras[id]?.t:'')};return b}
function telaLogins(m){m.append(caixaCofre());const s=el('section',{});lista().forEach(id=>s.append(login(id)));
 const op=o=>o.map(value=>el('option',{value},value)),ca=el('select',{'aria-label':'De qual casa?'},...op(LG.casas)),pl=el('select',{'aria-label':'Plataforma'},...op(LG.plataformas)),b=el('button',{type:'button',className:'bt'},'Adicionar login');pl.value='Facebook';
 b.onclick=()=>{const id='logins--x-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);extra(id);mudou(id,{casa:ca.value,plataforma:pl.value,criado:Date.now()});tela();$(id+'-usuario').focus()};
 m.append(s,el('section',{},el('h2',{},'Outra conta ou plataforma'),el('div',{className:'lin'},ca,pl,b)))}
const secIdeias=el('div');
function pintaIdeias(){const c=DADOS.find(x=>x.id===conta);const l=ideias.filter(i=>i.conta===c.n).sort((a,b)=>(b.em||0)-(a.em||0));secIdeias.replaceChildren(...(l.length?l.map(i=>{const b=el('button',{type:'button'},'Apagar');doisToques(b,'Confirmar',async()=>{try{await db.doc('ideias/'+i.id).delete()}catch{st('Não apagou. Tente de novo.',1)}});return el('div',{className:'id'},el('div',{},el('p',{},String(i.texto||'')),el('small',{},String(i.de||'B.on')+(i.em?' · '+new Date(i.em).toLocaleDateString('pt-BR'):''))),b)}):[el('p',{className:'sub'},'Nenhuma ideia anotada nesta conta ainda.')]))}
function tela(){const c=DADOS.find(x=>x.id===conta),m=$('main');for(const k in ui)delete ui[k];const t0=el('h2',{className:'tit'},c.n);t0.style.color='inherit';m.replaceChildren(t0,el('p',{className:'sub'},c.d));
 if(c.logins)telaLogins(m);else{c.s.forEach(s=>m.append(el('section',{},el('h2',{},s.t),...(s.nota?[el('p',{className:'nota'},s.nota)]:[]),el('div',{className:'g'},...s.i.map(campo)))));
 const t=el('textarea',{id:'ideia',rows:2,placeholder:'Uma ideia, dúvida ou algo que chamou atenção','aria-label':'Nova ideia'}),b=el('button',{type:'button',className:'bt'},'Guardar ideia');
 b.onclick=async()=>{const x=t.value.trim();if(!x)return;if(!db||!pronto)return st('Ainda sem conexão. Espere um instante.',1);b.disabled=true;try{await db.collection('ideias').add({conta:c.n,texto:x,de:'B.on',em:Date.now()});if(t.value.trim()===x)t.value=''}catch{st('A ideia não foi salva. Tente de novo.',1)}b.disabled=false};
 m.append(el('section',{className:'ideias'},el('h2',{},'Para pensarmos juntos'),t,b,secIdeias))}
 pintaTudo();document.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.c===conta));document.querySelectorAll('[data-f],#copiar').forEach(b=>b.classList.toggle('hid',!!c.logins));pintaIdeias();filtra()}
function filtra(){document.querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===filtro));document.querySelectorAll('#main .q').forEach(e=>{const q=Q[e.dataset.q];e.classList.toggle('hid',filtro==='pri'?!q.p:filtro==='vazio'?!vazio(ef(q.id)):false)});document.querySelectorAll('#main .g').forEach(g=>g.parentNode.classList.toggle('hid',!g.querySelector('.q:not(.hid)')))}
const vai=(c,h)=>{conta=c;tela();if(h)history.replaceState(null,'','#'+c);const y=$('bar').offsetTop;if(scrollY>y)scrollTo(0,y)};
DADOS.forEach(c=>{const b=el('button',{type:'button',role:'tab'},c.n,el('small',{}));b.dataset.c=c.id;b.onclick=()=>{vai(c.id,1);b.scrollIntoView({block:'nearest',inline:'center'})};$('tabs').append(b)});
document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filtro=b.dataset.f;filtra()});
const txt=v=>Array.isArray(v)?v.filter(x=>!vazio(x)).map(x=>Object.entries(x).filter(([k,y])=>y).map(([k,y])=>k==='_'?y:k+': '+y).join(' | ')).join('\n  '):typeof v==='object'&&v?('encontramos'in v?[v.encontramos,v.certo?'confirmado':'',v.correcao?'correção: '+v.correcao:''].filter(Boolean).join(' · '):texto(v)):v;
$('copiar').onclick=async()=>{const c=DADOS.find(x=>x.id===conta);const t=c.n+'\n\n'+c.s.map(s=>{const l=s.i.filter(q=>!vazio(ef(q.id)));return l.length?s.t+'\n'+l.map(q=>'- '+q.t+': '+txt(ef(q.id))).join('\n'):''}).filter(Boolean).join('\n\n');try{await navigator.clipboard.writeText(t);$('copiar').textContent='Copiado'}catch{$('copiar').textContent='Não copiou'}setTimeout(()=>$('copiar').textContent='Copiar respostas',2000)};
const hash=()=>{const h=location.hash.slice(1);return DADOS.some(c=>c.id===h)&&h};addEventListener('hashchange',()=>{if(hash()&&hash()!==conta)vai(hash())});
for(const id in ras){extra(id);if(Q[id])val[id]=ras[id].v;else delete ras[id]}
conta=hash()||conta;tela();numeros();{const b=document.querySelector('#tabs [aria-selected=true]');$('tabs').scrollLeft=b.offsetLeft-20}
const erro=()=>{morto=true;estado()};
(async()=>{const t=setTimeout(()=>{if(!pronto)st('O banco está demorando. O que você digitar fica guardado neste aparelho.',1)},10000);
 db=abreDb?await abreDb():window.claude?.use?await window.claude.use('db'):null;if(!db){clearTimeout(t);return erro()}
 db.collection('respostas').onSnapshot(s=>{const vivos=new Set(),n0=lista().join();s.docs.forEach(d=>{const x=d.data(),id=d.id;extra(id);if(!Q[id])return;vivos.add(id);const r=ras[id];if(r&&(s.metadata.fromCache||r.em>=(x.em||0)))return;if(r){delete ras[id];guarda()}val[id]=x.resposta});
  if(!s.metadata.fromCache){for(const id in val)if(!vivos.has(id)&&!ras[id])delete val[id];clearTimeout(t);const antes=pronto;pronto=true;if(!antes)Object.keys(ras).forEach(envia);estado()}
  if(conta===LG.id&&lista().join()!==n0)tela();else pintaTudo();numeros()},erro);
 db.collection('ideias').onSnapshot(s=>{ideias=s.docs.map(d=>({...d.data(),id:d.id}));pintaIdeias()},()=>{});
 db.collection('cofre').onSnapshot(async s=>{const antes=!!meta+'|'+cofrePronto;const vivos=new Set();s.docs.forEach(d=>{if(d.id==='meta')meta=d.data();else{cofre[d.id]=d.data();vivos.add(d.id)}});if(!s.metadata.fromCache){for(const i in cofre)if(!vivos.has(i))delete cofre[i];cofrePronto=true}await abreClaras();numeros();if(conta===LG.id&&antes!==!!meta+'|'+cofrePronto&&!document.activeElement?.closest?.('.cofre'))tela();else pintaTudo()},()=>{});
})();
}
