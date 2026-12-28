// Núcleo do sistema de briefing: dados, salvamento, herança, busca e cofre. Não toca na tela.
function criaNucleo(DADOS, op = {}) {
  const g = globalThis, CHAVE = 'bon-rascunhos';
  const T = { envia: 700, demora: 10000, usuario: 4000, leitura: 3000, lento: 15000, tenta: 4000, tentaLongo: 30000, protege: 15000, tranca: 600000, ...op.tempos };
  const agora = op.agora || Date.now;
  const abreDb = op.abreDb || (async () => (g.window?.claude?.use ? g.window.claude.use('db') : null));
  const abreUsuario = op.abreUsuario === undefined ? async () => (g.window?.claude?.use ? g.window.claude.use('user') : null) : op.abreUsuario || (async () => null);
  let local = op.local;
  if (local === undefined) try { local = g.localStorage } catch { local = null }
  const relogio = (f, ms) => { const t = setTimeout(f, ms); t?.unref?.(); return t };

  // ---------- valores ----------
  const vazio = v => v == null || v === '' || v === false || (Array.isArray(v) ? v.every(vazio) : typeof v === 'object' && Object.entries(v).every(([k, x]) => k === '_' || k === 'encontramos' || vazio(x)));
  const nulo = v => (vazio(v) ? null : v);
  const copia = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
  // O banco pode devolver os campos em outra ordem; a comparação não depende dela
  const ordena = v => (Array.isArray(v) ? v.map(ordena) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, ordena(v[k])])) : v);
  const igual = (a, b) => JSON.stringify(ordena(a ?? null)) === JSON.stringify(ordena(b ?? null));
  const simples = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // ---------- perguntas ----------
  const Q = Object.create(null), filhos = Object.create(null);
  DADOS.forEach(c => c.s.forEach((s, i) => s.i.forEach(q => {
    Q[q.id] = { ...q, contaId: c.id, conta: c.n, secao: s.t, indice: i };
    for (const l of [q.h, q.dp]) if (l) (filhos[l.de] = filhos[l.de] || []).push(q.id); // quem herda e quem depende da resposta
  })));
  const LG = DADOS.find(c => c.logins);
  const extra = id => { if (LG && !Q[id] && /^logins--x-/.test(id)) Q[id] = { k: 'l', id, t: 'Login', contaId: LG.id, conta: LG.n, secao: LG.s[0].t, indice: 0, base: {}, x: 1 } };
  const contas = () => DADOS, conta = id => DADOS.find(c => c.id === id) || null;

  // ---------- estado ----------
  let ras = Object.create(null); // rascunhos: {v,em,vb} da resposta e {m,mem,mb} da marca (vb e mb: o que havia no banco)
  const srv = Object.create(null); // último conhecido do banco: {doc,em,certo,conf}
  const indo = Object.create(null), timers = Object.create(null), falhas = Object.create(null), daSessao = new Set(), carimbo = Object.create(null), esperando = new Set();
  let nIndo = 0, db = null, comecou = false, pronto = false, morto = false, demorou = false, visitante = false, lento = 0;
  let pode = null, usuarioVisto = false, gravou = false, salvoEm = null, listaIdeias = [], localOk = !!local;

  const ouvintes = new Set();
  const ouve = f => { ouvintes.add(f); return () => ouvintes.delete(f) };
  const avisa = e => [...ouvintes].forEach(f => { try { f(e) } catch (x) { g.reportError?.(x) } });
  const comFilhos = ids => {
    const r = new Set(ids);
    // O conjunto cresce durante a volta: alcança também a dependente da casa quando a mudança foi no Geral
    r.forEach(id => { filhos[id]?.forEach(x => r.add(x)); if (LG && Object.values(LG.herda || {}).includes(id)) logins().forEach(x => r.add(x)) });
    return [...r];
  };
  const avisaRespostas = ids => { if (ids.length) avisa({ tipo: 'respostas', ids: comFilhos(ids) }) };

  function estado() {
    const f = (tipo, texto) => ({ tipo, texto, salvoEm });
    const onde = localOk ? 'O que você digitar fica guardado neste aparelho.' : 'Não feche esta página.';
    if (visitante) return f('visitante', 'Você está vendo sem acesso. As respostas não aparecem aqui.');
    if (morto) return f('sem-banco', 'Sem conexão com o banco. ' + onde);
    const nr = Object.keys(ras).length, nf = db?.naFila?.() || 0;
    if (db?.semRede?.()) return f('sem-rede', nr + nf ? localOk ? 'Guardado, sem internet' : 'Sem internet. ' + onde : 'Sem internet');
    if (!pronto) return demorou ? f('demora', 'O banco está demorando. ' + onde) : f('abrindo', 'Abrindo...');
    if (Object.keys(falhas).length) return f('tentando', 'Não salvou agora. Tentando de novo.');
    if (lento) return f('tentando', 'O banco está demorando para confirmar. ' + (localOk ? 'Está guardado neste aparelho.' : onde));
    return nr + nf ? f('salvando', 'Salvando...') : f('salvo', 'Tudo salvo');
  }
  let ultimoEstado = '';
  const avisaEstado = () => { const e = JSON.stringify(estado()); if (e !== ultimoEstado) { ultimoEstado = e; avisa({ tipo: 'estado' }) } };

  // ---------- rascunho neste aparelho ----------
  const temV = r => !!r && 'em' in r, temM = r => !!r && 'mem' in r;
  const maior = r => Math.max(r?.em || 0, r?.mem || 0);
  const leLocal = () => { try { const m = JSON.parse(local?.getItem(CHAVE) || '{}'); return m && typeof m === 'object' && !Array.isArray(m) ? m : {} } catch { return {} } };
  // Relê antes de gravar: outra aba pode ter rascunhos próprios
  function guardaLocal(id) {
    if (!local) return;
    try {
      const m = leLocal();
      if (ras[id]) { m[id] = ras[id]; carimbo[id] = maior(ras[id]) } else if (m[id] && maior(m[id]) <= (carimbo[id] || 0)) delete m[id];
      if (Object.keys(m).length) local.setItem(CHAVE, JSON.stringify(m)); else local.removeItem(CHAVE);
      localOk = true;
    } catch { localOk = false }
  }
  {
    const m = leLocal(); let sobra = false;
    for (const id in m) {
      extra(id); const r = m[id];
      if (!Q[id] || !r || typeof r !== 'object' || !(temV(r) || temM(r))) { delete m[id]; sobra = true; continue }
      ras[id] = r; carimbo[id] = maior(r);
    }
    if (sobra) try { Object.keys(m).length ? local.setItem(CHAVE, JSON.stringify(m)) : local.removeItem(CHAVE) } catch {}
  }

  // ---------- leitura ----------
  const cru = id => (temV(ras[id]) ? ras[id].v : srv[id]?.doc?.resposta) ?? null;
  const cruMarca = id => (temM(ras[id]) ? ras[id].m : srv[id]?.doc?.marca) ?? null;
  const junta = v => (v == null ? '' : typeof v === 'string' ? v : [...(v.op || []), v.txt].filter(Boolean).join(', '));
  // Vale a resposta da casa ou, se ela não respondeu, a do Geral
  function vale(id) {
    const q = Q[id]; if (!q) return null;
    const p = cru(id); if (!vazio(p) || !q.h) return nulo(p);
    let v = cru(q.h.de); if (vazio(v)) return null;
    if (q.h.c) { const l = (Array.isArray(v) && v[q.h.l]) || {}; if (q.h.se && l[q.h.se] !== 'Sim') return null; v = l[q.h.c] }
    if (vazio(v)) return null;
    if (q.k === 'c' && typeof v === 'string') return q.o.includes(v) ? { op: [v], txt: '' } : { op: [], txt: v };
    return q.k === 'q' ? junta(v) : v;
  }
  const valor = id => copia(vale(id)), proprio = id => copia(nulo(cru(id)));
  const herdado = id => vazio(cru(id)) && !vazio(vale(id));
  const marcaDe = id => copia(cruMarca(id));
  const naoSeAplica = id => cruMarca(id)?.tipo === 'nao-se-aplica';
  // Linhas com nome ainda vazias, só quando a tabela já começou a ser preenchida aqui (a do Geral é cobrada no Geral)
  function faltaLinhas(id) {
    const q = Q[id], v = cru(id); if (q?.k !== 't' || !Array.isArray(v) || vazio(v)) return [];
    return (q.r || []).filter((nome, i) => nome && vazio(v.find(l => l?._ === nome) || (v[i]?._ ? null : v[i])));
  }
  const respondida = id => (Q[id]?.k === 'l' ? cofre.tem(id) : !vazio(vale(id)) && !faltaLinhas(id).length);
  // Dispensada pela marca ou por outra resposta (dp). Nada é gravado: se a outra resposta mudar, a pergunta volta
  function dispensada(id) {
    if (naoSeAplica(id)) return true;
    const dp = Q[id]?.dp; if (!dp || !vazio(cru(id))) return false;
    const v = vale(dp.de); return Array.isArray(v?.op) ? v.op.includes(dp.se) : v === dp.se;
  }
  function login(id) {
    const q = Q[id]; if (!q || q.k !== 'l') return null;
    const v = { casa: '', plataforma: '', usuario: '', email: '', telefone: '', administra: '', codigo: '', ...q.base, ...copia(cru(id)) };
    v.feito = v.feito || []; v.herdados = [];
    for (const k in LG.herda || {}) if (!v[k]) { const t = texto(LG.herda[k]); if (t) { v[k] = t; v.herdados.push(k) } }
    return v;
  }
  function texto(id) {
    const q = Q[id]; if (!q) return '';
    if (q.k === 'l') { const v = login(id); return [v.casa, v.plataforma, v.usuario, v.email, v.telefone].filter(Boolean).join(' · ') }
    const v = vale(id); if (v == null) return '';
    if (q.k === 'v') return [v.encontramos || q.e, v.certo ? 'confirmado' : '', v.correcao ? 'correção: ' + v.correcao : ''].filter(Boolean).join(' · ');
    if (q.k === 't' && Array.isArray(v)) return v.filter(l => !vazio(l)).map(l => [l._, ...q.c.filter(c => !vazio(l[c])).map(c => c + ': ' + l[c])].filter(Boolean).join(' | ')).join('\n');
    return junta(v);
  }
  const titulo = q => { if (!q.x) return q.t; const v = cru(q.id) || {}; return 'Login: ' + [v.casa, v.plataforma].filter(Boolean).join(', ') };
  const pergunta = id => { const q = Q[id]; return q ? { ...q, t: titulo(q) } : null };

  // ---------- edição ----------
  const passos = [];
  // Se só um texto mudou, devolve onde; serve para juntar a digitação seguida em um passo
  function onde(a, b, c = '') {
    if (igual(a, b)) return null;
    const s = x => x == null || typeof x === 'string';
    if (s(a) && s(b)) return c + '.';
    if ([a, b].some(x => Array.isArray(x) && x.some(y => typeof y === 'string'))) return null; // marcar opção é sempre um passo
    if ((a == null || typeof a === 'object') && (b == null || typeof b === 'object')) {
      const difere = [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].filter(k => k !== '_' && k !== 'encontramos' && !igual(nulo(a?.[k]), nulo(b?.[k])));
      return difere.length === 1 ? onde(a?.[difere[0]], b?.[difere[0]], c + '.' + difere[0]) : null;
    }
    return null;
  }
  function muda(id, campo, novo, semPasso) {
    if (!Q[id] || visitante) return false;
    const v = campo === 'v', antes = copia(v ? cru(id) : cruMarca(id)); novo = copia(novo);
    if (igual(antes, novo) || (vazio(antes) && vazio(novo))) return false;
    const t = agora();
    if (!semPasso) {
      const u = passos[passos.length - 1], lugar = v && novo !== null ? onde(vazio(antes) ? vale(id) : antes, novo) : null;
      if (u && lugar && u.id === id && u.campo === campo && u.lugar === lugar && t - u.em < 30000) { u.depois = novo; u.em = t }
      else { passos.push({ id, campo, antes, depois: novo, lugar, em: t }); if (passos.length > 200) passos.shift() }
    }
    const antesLista = logins().join(), s = srv[id], r = { ...ras[id] }, em = Math.max(t, maior(r) + 1, (s?.em || 0) + 1);
    const base = s || pronto ? { b: nulo(v ? s?.doc?.resposta : s?.doc?.marca) } : {};
    if (v) { if (!temV(r) && 'b' in base) r.vb = base.b; r.v = novo; r.em = em }
    else { if (!temM(r) && 'b' in base) r.mb = base.b; r.m = novo; r.mem = em }
    ras[id] = r; daSessao.add(id); guardaLocal(id); agenda(id, T.envia);
    avisaRespostas([id]);
    if (Q[id].k === 'l' && logins().join() !== antesLista) avisa({ tipo: 'logins' });
    avisaEstado();
    return true;
  }
  const CAMPOS = ['casa', 'plataforma', 'usuario', 'email', 'telefone', 'administra', 'codigo', 'feito', 'criado'];
  // Uma senha nunca entra na resposta, mesmo se a tela mandar por engano
  const limpo = (id, v) => (Q[id]?.k === 'l' && v ? Object.fromEntries(CAMPOS.filter(k => k in v).map(k => [k, v[k]])) : v);
  const responde = (id, v) => muda(id, 'v', limpo(id, v));
  const limpa = id => muda(id, 'v', null);
  function marca(id, m) {
    if (m) {
      if (m.tipo !== 'cobrar' && m.tipo !== 'nao-se-aplica') return false;
      const n = { tipo: m.tipo }, quem = String(m.quem || '').trim();
      if (quem) n.quem = quem;
      if (/^\d{4}-\d\d-\d\d$/.test(m.ate || '')) n.ate = m.ate;
      m = n;
    }
    return muda(id, 'm', m || null);
  }
  // Um passo só vale se o valor ainda é o que esta pessoa deixou (outro aparelho pode ter mudado)
  const valido = p => { const a = p.campo === 'v' ? cru(p.id) : cruMarca(p.id); return igual(a, p.depois) || (vazio(a) && vazio(p.depois)) };
  const podeDesfazer = () => !visitante && passos.some(valido);
  function desfaz() {
    if (visitante) return null;
    while (passos.length) { const p = passos.pop(); if (valido(p) && muda(p.id, p.campo, p.antes, true)) return { id: p.id } }
    return null;
  }

  // ---------- gravação: uma por vez em cada documento ----------
  const agenda = (id, ms) => { clearTimeout(timers[id]); timers[id] = relogio(() => envia(id), ms) };
  const podeGravar = () => db && pronto && usuarioVisto && !visitante && !morto;
  const enviaTudo = () => Object.keys(ras).forEach(id => envia(id));
  const perdeu = e => /revoked|not_granted|capability/.test(e?.code || '');
  const prazo = (p, ms) => new Promise((ok, no) => { const t = relogio(() => no(new Error('prazo')), ms); Promise.resolve(p).then(x => { clearTimeout(t); ok(x) }, x => { clearTimeout(t); no(x) }) });
  const recusou = e => { if (e?.code === 'invalid_argument' && pode !== true && !gravou) { viraVisitante(); return true } return false };
  // Mostra que o banco demora, sem repetir a gravação enquanto a primeira não responde
  async function comAviso(p) {
    let conta1 = false; const t = relogio(() => { conta1 = true; lento++; avisaEstado() }, T.lento);
    try { return await p } finally { clearTimeout(t); if (conta1) { lento--; avisaEstado() } }
  }
  // Tira do rascunho só o que foi confirmado; o que mudou durante a gravação fica para a próxima
  function confirma(id, em, mem) {
    const r = ras[id]; if (!r) return;
    if (temV(r)) { if (r.em === em) { delete r.v; delete r.em; delete r.vb } else r.vb = nulo(srv[id]?.doc?.resposta) }
    if (temM(r)) { if (r.mem === mem) { delete r.m; delete r.mem; delete r.mb } else r.mb = nulo(srv[id]?.doc?.marca) }
    if (!temV(r) && !temM(r)) delete ras[id];
    guardaLocal(id);
  }
  async function envia(id) {
    if (!podeGravar() || indo[id] || !ras[id]) return;
    if (nIndo >= 4) { esperando.add(id); return }
    clearTimeout(timers[id]); indo[id] = { em: -1 }; nIndo++;
    let ok = false, espera = 0;
    try {
      const ref = db.doc('respostas/' + id), q = Q[id];
      // set troca o documento inteiro: confere antes se outro aparelho mudou o outro campo
      if (ref.get) try { const s = await prazo(ref.get(), T.leitura); if (s && !s.metadata?.fromCache) { if (recebe(id, s.exists ? s.data() : null, { pend: s.metadata?.hasPendingWrites })) avisaRespostas([id]) } } catch (e) { if (perdeu(e)) throw e }
      const r = ras[id];
      if (r && podeGravar()) {
        const s = srv[id], em = Math.max(maior(r), (s?.em || 0) + 1), v = temV(r) ? r.v : s?.doc?.resposta, m = temM(r) ? r.m : s?.doc?.marca;
        const doc = { ...s?.doc, conta: q.conta, secao: q.secao, pergunta: q.t, prioridade: !!q.p, ...(q.vale ? { vale_para: q.vale } : {}), em };
        delete doc.resposta; delete doc.marca;
        if (!vazio(v)) doc.resposta = v; if (m) doc.marca = m;
        const fica = !vazio(v) || !!m, mesmo = s?.certo && (s.doc ? fica && igual({ ...doc, em: 0 }, { ...s.doc, em: 0 }) : !fica);
        const a = r.em, b = r.mem;
        if (!mesmo) {
          indo[id].em = em;
          await comAviso(fica ? ref.set(copia(doc)) : ref.delete());
          gravou = true; salvoEm = agora();
          // Se uma leitura mais nova chegou durante a gravação, o banco é que decide
          if ((srv[id]?.em || 0) > em) confere(id, 0); else srv[id] = { doc: fica ? doc : null, em, certo: true, conf: agora() };
        }
        confirma(id, a, b);
      }
      ok = true; delete falhas[id];
    } catch (e) {
      if (perdeu(e)) morto = true;
      else if (!recusou(e)) {
        const n = (falhas[id] = (falhas[id] || 0) + 1);
        espera = /invalid_argument|transform_error|quota_exceeded|resource_exhausted/.test(e?.code || '') || e?.status === 403 ? T.tentaLongo : Math.min(T.tenta * 2 ** (n - 1), T.tentaLongo);
      }
    }
    delete indo[id]; nIndo--;
    if (!ras[id]) delete falhas[id];
    else if (!ok && espera) agenda(id, espera);
    else if (ok) envia(id);
    const [prox] = esperando; if (prox) { esperando.delete(prox); envia(prox) }
    avisaEstado();
  }

  // ---------- chegada do banco ----------
  const conferindo = new Set();
  // Uma leitura foi ignorada ou é duvidosa: pergunta de novo ao banco (no Supabase, a busca periódica já resolve)
  function confere(id, ms) {
    if (conferindo.has(id)) return; conferindo.add(id);
    relogio(async () => {
      conferindo.delete(id);
      try {
        const ref = db.doc('respostas/' + id); if (!ref.get || indo[id]) return;
        const s = await ref.get(); if (s.metadata?.fromCache || indo[id]) return;
        if (recebe(id, s.exists ? s.data() : null, {})) avisaRespostas([id]); avisaEstado();
      } catch {}
    }, ms);
  }
  // Um documento lido. Devolve true se o que aparece mudou.
  function recebe(id, x, { cache, pend }) {
    const s = srv[id], em = x?.em || 0, antes = [vale(id), cruMarca(id)];
    if (cache) { if (!x || (s && s.em >= em)) return false }
    else {
      if (x && indo[id]?.em === em) return false; // a própria gravação, ainda sem confirmação
      if (s?.conf && agora() - s.conf < T.protege && (x ? em < s.em : s.doc)) { confere(id, T.protege + 1000); return false }
    }
    if (!x && !s) { if (!ras[id]) return false }
    srv[id] = { doc: x || null, em: x ? em : s?.em || 0, certo: !cache && !pend };
    const r = ras[id];
    if (r && !cache && !pend) {
      let tirou = false;
      for (const [f, fem, fb, lido] of [['v', 'em', 'vb', x?.resposta], ['m', 'mem', 'mb', x?.marca]]) if (fem in r) {
        const l = nulo(lido);
        // O mais novo vence, mas texto digitado aqui não some por causa de um campo vazio
        if (x && em > r[fem] && !(l === null && !vazio(r[f])) && !(fb in r && igual(r[fb], l))) { delete r[f]; delete r[fem]; delete r[fb]; tirou = true }
        else r[fb] = l;
      }
      if (!temV(r) && !temM(r)) delete ras[id];
      if (tirou) guardaLocal(id);
    }
    return !igual(antes, [vale(id), cruMarca(id)]);
  }
  function chegou(s) {
    const cache = !!s.metadata?.fromCache, vivos = new Set(), mudou = [], antes = logins().join();
    s.docs.forEach(d => {
      extra(d.id); if (!Q[d.id]) return; vivos.add(d.id);
      if (recebe(d.id, d.data(), { cache, pend: d.metadata ? d.metadata.hasPendingWrites : s.metadata?.hasPendingWrites })) mudou.push(d.id);
    });
    if (!cache) {
      for (const id in srv) if (!vivos.has(id) && srv[id].doc && recebe(id, null, {})) mudou.push(id);
      if (!pronto) { pronto = true; demorou = false; enviaTudo() }
    }
    avisaRespostas(mudou);
    if (logins().join() !== antes) avisa({ tipo: 'logins' });
    avisaEstado();
  }
  function viraVisitante() {
    if (visitante) return;
    visitante = true; const ids = Object.keys(ras); passos.length = 0; ras = Object.create(null);
    // Some o que foi digitado nesta visita. Rascunho de visita anterior fica no aparelho: pode ser de quem só saiu da conta
    ids.forEach(id => { clearTimeout(timers[id]); delete falhas[id]; if (daSessao.has(id)) guardaLocal(id) });
    esperando.clear(); avisaRespostas(ids); avisa({ tipo: 'logins' }); avisa({ tipo: 'cofre' }); avisaEstado();
  }

  // Assina uma vez; se a assinatura cair por falta de rede, abre outra
  function assina(colecao, f, fatal) {
    let n = 0;
    const abre = () => {
      let caiu = false;
      const erro = e => {
        if (caiu) return; caiu = true;
        if (perdeu(e) || e?.code === 'invalid_argument' || n >= 20) return fatal?.();
        relogio(abre, Math.min(T.tenta * 2 ** n++, T.tentaLongo));
      };
      try { db.collection(colecao).onSnapshot(s => { n = 0; f(s) }, erro) } catch (e) { erro(e) }
    };
    abre();
  }
  function inicia() {
    if (comecou) return; comecou = true;
    relogio(() => { if (!pronto && !morto) { demorou = true; avisaEstado() } }, T.demora);
    const viu = () => { if (!usuarioVisto) { usuarioVisto = true; enviaTudo(); avisaEstado() } };
    relogio(viu, T.usuario);
    (async () => {
      try { const u = await abreUsuario(); pode = u?.can ? (await u.can('data.write')) ?? null : null } catch { pode = null }
      if (pode === false) viraVisitante(); else if (pode === true && visitante) visitante = false;
      viu(); avisaEstado();
    })();
    const fim = () => { morto = true; avisaEstado(); avisa({ tipo: 'cofre' }) };
    (async () => {
      try { db = await abreDb() } catch { db = null }
      if (!db) return fim();
      db.ouveRede?.(() => { avisaEstado(); if (!db.semRede()) enviaTudo() });
      assina('respostas', chegou, fim);
      assina('ideias', s => { listaIdeias = s.docs.map(d => ({ ...d.data(), id: d.id })); avisa({ tipo: 'ideias' }) });
      assina('cofre', chegouCofre);
    })();
  }

  // ---------- progresso, fila, busca ----------
  const perguntas = c => (c.logins ? logins().map(id => Q[id]) : c.s.flatMap(s => s.i));
  const feita = id => respondida(id) || dispensada(id);
  function progresso(contaId, { prioridades, secao } = {}) {
    const c = conta(contaId); if (!c) return { feitas: 0, total: 0 };
    const l = perguntas(c).filter(q => (!prioridades || q.p) && (secao == null || Q[q.id].indice === secao));
    return { feitas: l.filter(q => feita(q.id)).length, total: l.length };
  }
  const progressoTotal = (o = {}) => DADOS.reduce((a, c) => { const p = progresso(c.id, { prioridades: o.prioridades }); return { feitas: a.feitas + p.feitas, total: a.total + p.total } }, { feitas: 0, total: 0 });
  const fila = ({ conta: c, prioridades } = {}) => DADOS.filter(x => !x.logins && (!c || x.id === c)).flatMap(perguntas).filter(q => (!prioridades || q.p) && !feita(q.id)).map(q => q.id);
  function busca(t, limite = 20) {
    const frase = simples(t).trim().replace(/\s+/g, ' '), ps = frase.split(' ').filter(Boolean); if (!ps.length) return [];
    const r = [];
    DADOS.flatMap(perguntas).forEach(({ id }) => {
      const q = Q[id], nome = titulo(q), resposta = texto(id), a = simples(nome), tudo = [a, simples(q.secao), simples(q.conta), simples(resposta)].join('\n');
      if (ps.every(p => tudo.includes(p))) r.push({ nota: a.startsWith(frase) ? 0 : ps.every(p => a.includes(p)) ? 1 : 2, x: { id, contaId: q.contaId, conta: q.conta, secao: q.secao, pergunta: nome, resposta } });
    });
    return r.sort((a, b) => a.nota - b.nota).slice(0, limite).map(l => l.x);
  }

  // ---------- pendências, mensagem, resumo ----------
  const hoje = () => { const d = new Date(agora()), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) };
  function pendencias(contaId) {
    const h = hoje();
    return DADOS.filter(c => !contaId || c.id === contaId).flatMap(perguntas).filter(q => cruMarca(q.id)?.tipo === 'cobrar' && !feita(q.id)).map(({ id }) => {
      const q = Q[id], m = cruMarca(id);
      return { id, contaId: q.contaId, conta: q.conta, pergunta: titulo(q), quem: m.quem || '', ate: m.ate || '', atrasada: !!m.ate && m.ate < h };
    }).sort((a, b) => (a.ate || '9999').localeCompare(b.ate || '9999'));
  }
  const POR_PARTE = 15;
  // Itens da mensagem, já em texto. As conferências sem cobrança viram um item só
  function itensMensagem(contaId) {
    const c = conta(contaId); if (!c || c.logins) return { itens: [], total: 0 };
    const cobra = pendencias(contaId), ja = new Set(cobra.map(p => p.id)), resto = fila({ conta: contaId, prioridades: true }).filter(id => !ja.has(id));
    const nome = q => q.t.trim().replace(/:$/, ''), confere = resto.filter(id => Q[id].k === 'v');
    const linha = ({ id, quem, ate }) => {
      if (id === confere[0]) return 'Confira se está certo: ' + confere.map(x => nome(Q[x]) + ': ' + Q[x].e).join('; ');
      const q = Q[id], t = nome(q), falta = faltaLinhas(id), extras = [quem, ate && 'até ' + ate.slice(8) + '/' + ate.slice(5, 7)].filter(Boolean).join(', ');
      // "Casa A, 5/1" já tem vírgula: nesse caso separa por ponto e vírgula
      const faltam = falta.length ? (/[?!.]$/.test(t) ? ' ' : '. ') + 'Falta: ' + falta.join(falta.some(x => x.includes(',')) ? '; ' : ', ') : '';
      return `${t.length < 28 && !t.endsWith('?') ? q.secao + ': ' : ''}${t}${q.k === 'v' ? `. Encontramos "${q.e}", está certo?` : ''}${faltam}${extras ? ` (${extras})` : ''}`;
    };
    return { itens: [...cobra, ...resto.filter(id => Q[id].k !== 'v' || id === confere[0]).map(id => ({ id }))].map(linha), total: cobra.length + resto.length };
  }
  const partesMensagem = contaId => Math.ceil(itensMensagem(contaId).itens.length / POR_PARTE);
  function mensagem(contaId, parte = 1) {
    const { itens, total } = itensMensagem(contaId), partes = Math.ceil(itens.length / POR_PARTE), de = (parte - 1) * POR_PARTE;
    if (!Number.isInteger(parte) || parte < 1 || parte > partes) return '';
    const lista = itens.slice(de, de + POR_PARTE).map((t, i) => `${de + i + 1}. ${t}`).join('\n');
    return `Oi! Tudo bem? Para seguirmos com o trabalho ${contaId === DADOS[0].id ? 'do grupo' : 'da conta ' + conta(contaId).n}, falta${total > 1 ? 'm estas informações' : ' esta informação'}:\n\n${partes > 1 ? `Parte ${parte} de ${partes}\n\n` : ''}${lista}\n\nPode responder por aqui mesmo, na ordem que for mais fácil. Obrigada!`;
  }
  function resumo(contaId) {
    const c = conta(contaId); if (!c) return [];
    const item = ({ id }) => ({ id, pergunta: titulo(Q[id]), texto: texto(id), herdado: herdado(id) });
    if (c.logins) return [{ secao: c.s[0].t, itens: perguntas(c).map(item) }].filter(s => s.itens.length);
    // "Não se aplica" nesta casa esconde a resposta que veio do Geral
    return c.s.map(s => ({ secao: s.t, itens: s.i.filter(q => !vazio(vale(q.id)) && !(naoSeAplica(q.id) && herdado(q.id))).map(item) })).filter(s => s.itens.length);
  }
  const resumoTexto = contaId => { const r = resumo(contaId); return r.length ? [conta(contaId).n, ...r.map(s => s.secao + '\n' + s.itens.map(i => '- ' + i.pergunta.replace(/:$/, '') + ': ' + i.texto.replace(/\n/g, '\n  ')).join('\n'))].join('\n\n') : '' };

  // ---------- ideias ----------
  const ideias = contaId => { const n = conta(contaId)?.n; return listaIdeias.filter(i => i.conta === n).sort((a, b) => (b.em || 0) - (a.em || 0)).map(i => ({ ...i })) };
  const exige = () => { if (!db || (!pronto && !db.semRede?.()) || morto || visitante) throw { motivo: 'falha' } };
  const grava = async f => { exige(); try { await comAviso(f()); gravou = true; salvoEm = agora(); avisaEstado() } catch (e) { recusou(e); throw { motivo: 'falha' } } };
  async function criaIdeia(contaId, t) {
    const c = conta(contaId); t = String(t || '').trim(); if (!c || !t) throw { motivo: 'vazia' };
    await grava(() => db.collection('ideias').add({ conta: c.n, texto: t, de: 'B.on', em: agora() }));
  }
  const apagaIdeia = id => grava(() => db.doc('ideias/' + id).delete());

  // ---------- logins ----------
  function logins() {
    if (!LG) return [];
    return [...LG.s[0].i.map(q => q.id), ...Object.keys(Q).filter(i => Q[i].x && !vazio(cru(i))).sort((a, b) => (cru(a).criado || 0) - (cru(b).criado || 0) || (a < b ? -1 : 1))];
  }
  function criaLogin(casa, plataforma) {
    if (visitante || !LG) return null;
    const id = 'logins--x-' + agora().toString(36) + Math.random().toString(36).slice(2, 6);
    extra(id); muda(id, 'v', { casa, plataforma, criado: agora() }, true); return id;
  }
  function alteraLogin(id, campo, v) {
    if (Q[id]?.k !== 'l' || !CAMPOS.includes(campo)) return false;
    return muda(id, 'v', { ...Q[id].base, ...copia(cru(id)), [campo]: v });
  }
  async function removeLogin(id) {
    if (!Q[id]?.x) throw { motivo: 'fixo' };
    await cofre.apaga(id); // primeiro a senha: se falhar, o login continua aparecendo
    muda(id, 'v', null, true); muda(id, 'm', null, true);
    for (let i = passos.length; i--;) if (passos[i].id === id) passos.splice(i, 1);
  }

  // ---------- cofre: o banco só recebe a senha embaralhada ----------
  const enc = new TextEncoder(), dec = new TextDecoder(), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const guardadas = Object.create(null), confSenha = Object.create(null), filaSenha = Object.create(null);
  let claras = Object.create(null), meta = null, cofrePronto = false, chave = null, chaveSal = null, criando = false, uso = 0, relogioCofre = null;
  const sutil = () => g.crypto?.subtle;
  const deriva = async (s, m) => sutil().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un(m.sal), iterations: m.voltas }, await sutil().importKey('raw', enc.encode(s), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const cifra = async (k, id, t) => { const iv = g.crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), ct: b64(await sutil().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, k, enc.encode(t))) } };
  const decifra = async (k, id, d) => dec.decode(await sutil().decrypt({ name: 'AES-GCM', iv: un(d.iv), additionalData: enc.encode(id) }, k, un(d.ct)));
  const avisaCofre = () => avisa({ tipo: 'cofre' });
  function tranca() { clearTimeout(relogioCofre); if (!chave) return; chave = null; chaveSal = null; claras = Object.create(null); avisaCofre() }
  function mexeu() { if (!aberto()) return; uso = agora(); clearTimeout(relogioCofre); relogioCofre = relogio(tranca, T.tranca) }
  // O computador pode dormir e atrasar o relógio: confere também pela hora
  function aberto() { if (chave && agora() - uso >= T.tranca) tranca(); return !!chave }
  async function abreClaras() {
    const k = chave; if (!k) return;
    await Promise.all(Object.keys(guardadas).map(async id => {
      const d = guardadas[id]; if (claras[id]?.ct === d.ct) return;
      let c; try { c = { ct: d.ct, t: await decifra(k, id, d) } } catch { c = { ct: d.ct, erro: 1 } }
      if (chave === k && guardadas[id]?.ct === d.ct) claras[id] = c;
    }));
    if (chave === k) for (const id in claras) if (!guardadas[id]) delete claras[id];
  }
  async function chegouCofre(s) {
    const cache = !!s.metadata?.fromCache, vivos = new Set();
    // Logo depois de gravar, uma leitura atrasada não desfaz a senha nova
    const velha = (id, em) => confSenha[id] && (cache || agora() - confSenha[id].conf < T.protege) && em < confSenha[id].em;
    s.docs.forEach(d => {
      const x = d.data();
      if (d.id === 'meta') { if (!(cache && cofrePronto && meta)) meta = x; return }
      vivos.add(d.id);
      if (!velha(d.id, x.em || 0) && !(cache && (guardadas[d.id]?.em || 0) > (x.em || 0))) guardadas[d.id] = x;
    });
    if (!cache) { for (const id in guardadas) if (!vivos.has(id) && !velha(id, 0)) delete guardadas[id]; cofrePronto = true }
    // Outro aparelho recriou o cofre: a chave daqui não serve mais
    if (chave && meta && meta.sal !== chaveSal) tranca();
    await abreClaras(); avisaCofre();
  }
  function abriu(k, m) { chave = k; chaveSal = m.sal; claras = Object.create(null); uso = agora(); mexeu() }
  const cofre = {
    estado() {
      if (!sutil() || morto || (visitante && !meta)) return 'indisponivel';
      if (aberto()) return 'aberto';
      return meta ? 'trancado' : cofrePronto ? 'novo' : 'carregando';
    },
    async cria(senha) {
      if (typeof senha !== 'string' || senha.length < 12) throw { motivo: 'curta' };
      if (meta) throw { motivo: 'existe' };
      if (!sutil() || !cofrePronto || criando) throw { motivo: 'falha' };
      exige(); criando = true;
      try {
        const m = { sal: b64(g.crypto.getRandomValues(new Uint8Array(16))), voltas: 600000 };
        let k, t; try { k = await deriva(senha, m); t = await cifra(k, 'meta', 'bon') } catch { throw { motivo: 'falha' } }
        const ref = db.doc('cofre/meta');
        if (ref.get) { let s; try { s = await prazo(ref.get(), T.leitura) } catch { throw { motivo: 'falha' } } if (s.exists) meta = s.data(); else if (s.metadata?.fromCache) throw { motivo: 'falha' } }
        if (meta) { avisaCofre(); throw { motivo: 'existe' } }
        try { await grava(() => ref.set({ ...m, ...t })) } catch (e) { if (meta?.sal === m.sal) meta = null; throw e }
        if (meta && meta.sal !== m.sal) throw { motivo: 'existe' };
        meta = { ...m, ...t }; abriu(k, m); await abreClaras(); avisaCofre();
      } finally { criando = false }
    },
    async abre(senha) {
      const m = meta; if (!m || !sutil()) throw { motivo: 'falha' };
      let k; try { k = await deriva(String(senha), m) } catch { throw { motivo: 'falha' } }
      try { await decifra(k, 'meta', m) } catch { throw { motivo: 'incorreta' } }
      if (meta.sal !== m.sal) throw { motivo: 'falha' };
      abriu(k, m); await abreClaras(); avisaCofre();
    },
    tranca, mexeu,
    tem: id => !!guardadas[id],
    senha: id => (aberto() ? claras[id]?.t ?? '' : null),
    ilegivel: id => aberto() && !!claras[id]?.erro,
    guarda(id, senha) {
      return naFila(id, async () => {
        if (Q[id]?.k !== 'l' || !senha) throw { motivo: 'vazia' };
        if (!aberto()) throw { motivo: 'trancado' };
        const k = chave, sal = chaveSal; let d; try { d = await cifra(k, id, String(senha)) } catch { throw { motivo: 'falha' } }
        if (meta.sal !== sal) throw { motivo: 'falha' };
        const em = Math.max(agora(), (guardadas[id]?.em || 0) + 1), x = { ...d, em };
        await grava(() => db.doc('cofre/' + id).set(x));
        confSenha[id] = { em, conf: agora() }; guardadas[id] = x; if (chave === k) claras[id] = { ct: d.ct, t: String(senha) };
        avisaCofre();
      });
    },
    apaga(id) {
      return naFila(id, async () => {
        if (Q[id]?.k !== 'l') throw { motivo: 'falha' };
        await grava(() => db.doc('cofre/' + id).delete());
        confSenha[id] = { em: Math.max(agora(), (guardadas[id]?.em || 0) + 1), conf: agora() }; delete guardadas[id]; delete claras[id]; avisaCofre();
      });
    },
  };
  // Uma gravação por vez também para cada senha
  const naFila = (id, f) => { const p = (filaSenha[id] || Promise.resolve()).then(f); filaSenha[id] = p.catch(() => {}); return p };

  return { inicia, ouve, estado, contas, conta, pergunta, valor, proprio, herdado, texto, respondida, faltaLinhas, dispensada, responde, limpa, marca, marcaDe, desfaz, podeDesfazer, progresso, progressoTotal, fila, busca, pendencias, mensagem, partesMensagem, resumo, resumoTexto, ideias, criaIdeia, apagaIdeia, logins, login, criaLogin, alteraLogin, removeLogin, cofre };
}
if (typeof module !== 'undefined') module.exports = { criaNucleo };
