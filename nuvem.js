// Site do GitHub: login e banco no Supabase, sem bibliotecas
{const B=window.BANCO,S='bon-sessao',$=i=>document.getElementById(i);let s=null;try{s=JSON.parse(localStorage.getItem(S))}catch{}
const salva=x=>{s=x;try{x?localStorage.setItem(S,JSON.stringify(x)):localStorage.removeItem(S)}catch{}};
const auth=async(g,c)=>{const r=await fetch(B.url+'/auth/v1/token?grant_type='+g,{method:'POST',headers:{apikey:B.chave,'Content-Type':'application/json'},body:JSON.stringify(c)});const j=await r.json().catch(()=>({}));if(!r.ok)throw{status:r.status};salva({a:j.access_token,r:j.refresh_token,ate:Date.now()+j.expires_in*1000})};
let ren=null;const token=async()=>{if(s.ate-Date.now()<60000){ren=ren||auth('refresh_token',{refresh_token:s.r}).finally(()=>ren=null);try{await ren}catch(e){if(e.status>=400&&e.status<500&&e.status!==429){salva(null);entrada('Seu acesso venceu. Entre de novo.')}throw e}}return s.a};
const api=async(q,o={})=>{const r=await fetch(B.url+'/rest/v1/sistema_docs'+q,{...o,headers:{apikey:B.chave,Authorization:'Bearer '+await token(),'Content-Type':'application/json',...o.headers}});if(!r.ok)throw{status:r.status};return r.status===200?r.json():null};
const ouve={};let mexe=0;
const busca=async c=>{const n=mexe;const l=await api('?select=id,dados&colecao=eq.'+c+'&limit=2000');if(n!==mexe)return;ouve[c]?.({docs:l.map(x=>({id:x.id,exists:true,data:()=>x.dados})),metadata:{fromCache:false}})};
const todas=()=>Object.keys(ouve).forEach(c=>busca(c).catch(()=>{}));
const grava=async(c,f)=>{mexe++;try{return await f()}finally{mexe++;busca(c).catch(()=>{})}};
const db={doc:p=>{const[c,id]=p.split('/');return{set:d=>grava(c,()=>api('?on_conflict=colecao,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({colecao:c,id,dados:d,atualizado_em:new Date().toISOString()})})),delete:()=>grava(c,()=>api('?colecao=eq.'+c+'&id=eq.'+encodeURIComponent(id),{method:'DELETE'}))}},
 collection:c=>({add:d=>db.doc(c+'/'+crypto.randomUUID()).set(d),onSnapshot:f=>{ouve[c]=f;busca(c).catch(()=>{})}})};
async function abre(){$('st').textContent='Abrindo...';const l=await api('?select=dados&colecao=eq.config&id=eq.formulario');if(!l.length)return primeira();
 $('main').replaceChildren();['tabs','ac'].forEach(i=>$(i).classList.remove('hid'));$('titulo').textContent=l[0].dados.titulo;$('sair').classList.remove('hid');$('sair').onclick=()=>{const p=JSON.parse(localStorage.getItem('bon-rascunhos')||'{}');if(Object.keys(p).length){$('st').textContent='Espere terminar de salvar para sair.';return}salva(null);localStorage.removeItem('bon-rascunhos');location.reload()};
 inicia(l[0].dados.abas,async()=>db);setInterval(()=>{if(!document.hidden)todas()},20000);addEventListener('focus',todas);addEventListener('online',todas)}
function primeira(){['tabs','ac'].forEach(i=>$(i).classList.add('hid'));const e=(t,p,...f)=>{const x=Object.assign(document.createElement(t),p);x.append(...f);return x};
 const a=e('input',{type:'file',accept:'.json,application/json'}),g=e('p',{className:'msg'}),v=e('button',{type:'button',className:'lk'},'Entrar com outra conta');g.setAttribute('role','alert');v.onclick=()=>{salva(null);entrada()};
 a.onchange=async()=>{g.textContent='Carregando...';let d;try{d=JSON.parse(await a.files[0].text());if(!d.titulo||!Array.isArray(d.abas))throw 0}catch{g.textContent='Este não é o arquivo de perguntas.';return}
  try{await db.doc('config/formulario').set(d);await abre()}catch(x){g.textContent=x.status===403||x.status===401?'Esta conta não tem acesso ao sistema.':'Não carregou agora. Tente de novo.'}};
 $('main').replaceChildren(e('div',{className:'entrar'},e('h2',{className:'tit'},'Primeiro acesso'),e('p',{className:'sub'},'Escolha o arquivo perguntas-do-sistema.json. Isso é feito uma vez só.'),e('label',{},'Arquivo de perguntas',a),g,v))}
function entrada(m){['tabs','ac'].forEach(i=>$(i).classList.add('hid'));const e=(t,p,...f)=>{const x=Object.assign(document.createElement(t),p);x.append(...f);return x};
 const em=e('input',{type:'email',autocomplete:'username',required:true}),se=e('input',{type:'password',autocomplete:'current-password',required:true}),b=e('button',{className:'bt',type:'submit'},'Entrar'),g=e('p',{className:'msg'},m||'');g.setAttribute('role','alert');
 const f=e('form',{className:'entrar'},e('h2',{className:'tit'},'Entrar'),e('p',{className:'sub'},'Use o seu acesso de administração da B.on.'),e('label',{},'E-mail',em),e('label',{},'Senha',se),b,g);
 f.onsubmit=async ev=>{ev.preventDefault();b.disabled=true;g.textContent='';try{await auth('password',{email:em.value.trim(),password:se.value});await abre()}catch(x){g.textContent=x.status===400?'E-mail ou senha incorretos.':'Não foi possível entrar agora. Tente de novo.'}b.disabled=false};$('main').replaceChildren(f)}
const comeca=()=>abre().catch(()=>{if(!s)return;$('st').textContent='Sem conexão. Tentando de novo.';setTimeout(comeca,4000)});
s?comeca():entrada()}
