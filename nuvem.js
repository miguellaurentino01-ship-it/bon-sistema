// Site do GitHub: login e banco no Supabase, sem bibliotecas
{const B=window.BANCO,S='bon-sessao',$=i=>document.getElementById(i);let s=null;try{s=JSON.parse(localStorage.getItem(S))}catch{}
const salva=x=>{s=x;try{x?localStorage.setItem(S,JSON.stringify(x)):localStorage.removeItem(S)}catch{}};
const auth=async(g,c)=>{const r=await fetch(B.url+'/auth/v1/token?grant_type='+g,{method:'POST',headers:{apikey:B.chave,'Content-Type':'application/json'},body:JSON.stringify(c)});const j=await r.json().catch(()=>({}));if(!r.ok)throw{status:r.status};salva({a:j.access_token,r:j.refresh_token,ate:Date.now()+j.expires_in*1000})};
let ren=null;const token=async()=>{if(s.ate-Date.now()<60000){ren=ren||auth('refresh_token',{refresh_token:s.r}).finally(()=>ren=null);try{await ren}catch(e){if(e.status>=400&&e.status<500&&e.status!==429){salva(null);entrada('Seu acesso venceu. Entre de novo.')}throw e}}return s.a};
// Cópia no aparelho: abre sem internet e guarda o que ainda não subiu. As senhas só entram aqui já embaralhadas
const le=(k,v)=>{try{return JSON.parse(localStorage.getItem(k))??v}catch{return v}},poe=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
let rede=navigator.onLine!==false;const ouveRede=new Set(),mudaRede=v=>{if(rede===v)return;rede=v;ouveRede.forEach(f=>f());if(v)todas()};
const copia=(c,f)=>{const m=le('bon-copia',{});m[c]=f(m[c]||{});poe('bon-copia',m)},fila=()=>le('bon-fila',{});
const api=async(q,o={})=>{try{const r=await pede(q,o);mudaRede(true);return r}catch(e){if(!e?.status)mudaRede(false);throw e}};
const pede=async(q,o={})=>{if(!s)throw{status:401};const r=await fetch(B.url+'/rest/v1/sistema_docs'+q,{...o,signal:AbortSignal.timeout(15000),headers:{apikey:B.chave,Authorization:'Bearer '+await token(),'Content-Type':'application/json',...o.headers}});if(!r.ok)throw{status:r.status};return r.status===200?r.json():null};
const ouve={};let mexe=0;
const entrega=(c,m,cache)=>{const x={...m},f=fila();for(const p in f)if(p.startsWith(c+'/')){const id=p.slice(c.length+1);f[p].d?x[id]=f[p].d:delete x[id]}
 ouve[c]?.({docs:Object.keys(x).map(id=>({id,exists:true,data:()=>x[id]})),metadata:{fromCache:cache}})};
const busca=async c=>{const n=mexe;const l=await api('?select=id,dados&colecao=eq.'+c+'&limit=2000');if(n!==mexe)return;const m=Object.fromEntries(l.map(x=>[x.id,x.dados]));copia(c,()=>m);entrega(c,m,false)};
let indo=null;const todas=()=>indo=indo||(async()=>{try{await sobe();await Promise.all(Object.keys(ouve).map(c=>busca(c).catch(()=>{})))}catch{}finally{indo=null}})();
const envia=(c,id,d)=>d?api('?on_conflict=colecao,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({colecao:c,id,dados:d,atualizado_em:new Date().toISOString()})}):api('?colecao=eq.'+c+'&id=eq.'+encodeURIComponent(id),{method:'DELETE'});
const pega=async(c,id)=>(await api('?select=dados&colecao=eq.'+c+'&id=eq.'+encodeURIComponent(id)))[0]?.dados;
const naCopia=(c,id,d)=>copia(c,m=>{d?m[id]=d:delete m[id];return m});
// Ideias e senhas feitas sem internet sobem na volta. Se outro aparelho gravou depois, vale a mais nova
async function sobe(){const f=fila();if(!Object.keys(f).length)return;let sal;
 for(const p in f){const[c,id]=p.split('/'),x=f[p];try{let vai=true;if(c==='cofre'){sal=sal??((await pega('cofre','meta'))?.sal||'');if(sal!==x.sal)vai=false;else{const la=await pega(c,id);vai=!la||(la.em||0)<=x.em}}
   if(vai){mexe++;await envia(c,id,x.d);naCopia(c,id,x.d)}
  }catch(e){if(e?.status!==400)throw e}
  const g=fila();if(g[p]?.em===x.em){delete g[p];poe('bon-fila',Object.keys(g).length?g:null)}}
 ouveRede.forEach(f=>f())}
const guarda=async(c,id,d)=>{mexe++;try{await envia(c,id,d);naCopia(c,id,d)}catch(e){
  // Respostas têm rascunho próprio no núcleo. O cofre novo só nasce com internet, para não apagar o de outro aparelho
  if(e?.status||c==='respostas'||c==='config'||id==='meta')throw e;const f=fila();f[c+'/'+id]={d,em:Date.now(),sal:c==='cofre'?le('bon-copia',{}).cofre?.meta?.sal||'':undefined};if(!poe('bon-fila',f))throw e;setTimeout(()=>entrega(c,le('bon-copia',{})[c]||{},true))}
 finally{mexe++;if(rede)busca(c).catch(()=>{})}};
const db={semRede:()=>!rede,naFila:()=>Object.keys(fila()).length,ouveRede:f=>ouveRede.add(f),doc:p=>{const[c,id]=p.split('/');return{get:async()=>{const x=await pega(c,id);return{id,exists:!!x,data:()=>x,metadata:{fromCache:false}}},set:d=>guarda(c,id,d),delete:()=>guarda(c,id,null)}},
 collection:c=>({add:d=>db.doc(c+'/'+crypto.randomUUID()).set(d),onSnapshot:f=>{ouve[c]=f;const m=le('bon-copia',{})[c];if(m)entrega(c,m,true);busca(c).catch(()=>{})}})};
const fora=()=>{document.title='B.on Marketing';$('app').classList.add('fora');$('app').classList.remove('hid');$('palco').classList.add('hid')};fora();
let aberto=false;
async function abre(){if(aberto)return location.reload();$('st').textContent='Abrindo...';const baixa=()=>pega('config','formulario').then(x=>{if(x)poe('bon-form',x);return x});let form=le('bon-form',null);if(form)baixa().catch(()=>{});else form=await baixa();if(!form)return primeira();
 $('main').replaceChildren();$('titulo').textContent=form.titulo;$('sair').classList.remove('hid');$('sair').onclick=()=>{if(Object.keys(le('bon-rascunhos',{})).length||db.naFila())return diz(rede?'Espere terminar de salvar para sair.':'Há respostas que ainda não subiram. Conecte à internet antes de sair.');salva(null);['bon-rascunhos','bon-reuniao','bon-copia','bon-form','bon-fila','bon-pronto'].forEach(k=>localStorage.removeItem(k));history.replaceState(null,'','#');location.reload()};
 aberto=true;inicia(form.abas,async()=>db);preparaApp();setInterval(()=>{if(!document.hidden)todas()},20000);addEventListener('focus',todas);addEventListener('online',todas);addEventListener('offline',()=>mudaRede(false))}
const diz=t=>{$('avisos').textContent='';const a=document.createElement('div');a.textContent=t;$('avisos').append(a);setTimeout(()=>a.remove(),5000)};
// Avisa uma vez quando este aparelho já consegue abrir sem internet
async function preparaApp(){try{navigator.storage?.persist?.();await navigator.serviceWorker.ready;for(let i=0;i<40&&!le('bon-copia',{}).cofre;i++)await new Promise(r=>setTimeout(r,500));if(le('bon-form')&&le('bon-copia',{}).respostas&&!le('bon-pronto')){poe('bon-pronto',1);diz('Pronto. Este aparelho já abre o sistema sem internet.')}}catch{}}
navigator.serviceWorker?.register('sw.js').catch(()=>{});
function primeira(){fora();const e=(t,p,...f)=>{const x=Object.assign(document.createElement(t),p);x.append(...f);return x};
 const a=e('input',{type:'file',accept:'.json,application/json'}),g=e('p',{className:'msg'}),v=e('button',{type:'button',className:'lk'},'Entrar com outra conta');g.setAttribute('role','alert');v.onclick=()=>{salva(null);entrada()};
 a.onchange=async()=>{g.textContent='Carregando...';let d;try{d=JSON.parse(await a.files[0].text());if(!d.titulo||!Array.isArray(d.abas))throw 0}catch{g.textContent='Este não é o arquivo de perguntas.';return}
  try{await db.doc('config/formulario').set(d);await abre()}catch(x){g.textContent=x.status===403||x.status===401?'Esta conta não tem acesso ao sistema.':'Não carregou agora. Tente de novo.'}};
 $('main').replaceChildren(e('div',{className:'entrar'},e('h2',{},'Primeiro acesso'),e('p',{className:'sub'},'Escolha o arquivo perguntas-do-sistema.json. Isso é feito uma vez só.'),e('label',{},'Arquivo de perguntas',a),g,v))}
function entrada(m){fora();const e=(t,p,...f)=>{const x=Object.assign(document.createElement(t),p);x.append(...f);return x};
 const em=e('input',{type:'email',autocomplete:'username',required:true}),se=e('input',{type:'password',autocomplete:'current-password',required:true}),b=e('button',{className:'bt',type:'submit'},'Entrar'),g=e('p',{className:'msg'},m||'');g.setAttribute('role','alert');
 const f=e('form',{className:'entrar'},e('h2',{},'Entrar'),e('p',{className:'sub'},'Use o seu acesso de administração da B.on.'),e('label',{},'E-mail',em),e('label',{},'Senha',se),b,g);
 f.onsubmit=async ev=>{ev.preventDefault();b.disabled=true;g.textContent='';try{await auth('password',{email:em.value.trim(),password:se.value});await abre()}catch(x){g.textContent=x.status===400?'E-mail ou senha incorretos.':'Não foi possível entrar agora. Tente de novo.'}b.disabled=false};$('main').replaceChildren(f)}
const aviso=t=>{const p=document.createElement('p');p.className='sub';p.setAttribute('role','status');p.textContent=t;$('main').replaceChildren(p)};
const comeca=()=>abre().catch(()=>{if(!s)return;aviso('Sem conexão. Tentando de novo.');setTimeout(comeca,4000)});
s?comeca():entrada()}
