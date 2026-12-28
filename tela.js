// Telas do sistema de briefing. Todo valor do banco entra por textContent ou value, nunca como HTML.
function inicia(DADOS, abreDb) {
  const n = criaNucleo(DADOS, abreDb ? { abreDb, abreUsuario: null } : {});
  const $ = i => document.getElementById(i), W = window;

  // ---------- ferramentas ----------
  function el(tag, p = {}, ...filhos) {
    const e = document.createElement(tag);
    for (const k in p) if (p[k] != null) k in e && k !== 'list' && k !== 'role' ? (e[k] = p[k]) : e.setAttribute(k, p[k]);
    e.append(...filhos.flat().filter(x => x != null && x !== false)); return e;
  }
  const bot = (className, texto, onclick, p = {}) => el('button', { type: 'button', className, onclick, ...p }, texto);
  const TRACOS = {
    inicio: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', reuniao: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
    contas: 'M4 7h16M4 12h16M4 17h10', logins: 'M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12l8-8M16 7l3 3', busca: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2L21 21',
    desfaz: 'M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3', fecha: 'M6 6l12 12M18 6L6 18', baixo: 'M6 9l6 6 6-6', vai: 'M9 6l6 6-6 6', pontos: 'M5 11v2M12 11v2M19 11v2',
    copia: 'M9 9h10v11H9zM15 9V4H5v11h4', olho: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', cobre: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM4 20L20 4', ok: 'M5 12l5 5 9-10', ideia: 'M9.5 21h5M9 18h6M12 3a6 6 0 0 0-4 10.4c.7.7 1 1.5 1 2.6h6c0-1.1.3-1.9 1-2.6A6 6 0 0 0 12 3z',
  };
  function ic(nome) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', TRACOS[nome]); s.append(p); return s;
  }
  const icone = (nome, rotulo, onclick, p = {}) => bot('ico', ic(nome), onclick, { 'aria-label': rotulo, title: rotulo, ...p });
  const troca = (e, nome) => e.replaceChildren(ic(nome));
  // O botão da marca, usado como medidor
  function chave(classe = '') {
    const e = el('span', { className: 'chave ' + classe, 'aria-hidden': 'true' }, el('i', { className: 'f' }), ...[1, 2, 3, 4].map(i => el('i', { className: 'n n' + i })));
    e.poe = p => { const x = p.total ? p.feitas / p.total : 0; e.style.setProperty('--p', x.toFixed(3)); e.classList.toggle('zero', !x) }; return e;
  }
  // Logo da casa, que vem junto com as perguntas. Sem logo, usa o ícone
  const logo = (c, i = 'contas') => (c?.img ? el('img', { className: 'marca-casa', src: c.img, alt: '' }) : i && ic(i));
  const pl = (q, um, varios) => q + ' ' + (q === 1 ? um : varios);
  const junta = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
  const guarda = { le(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, poe(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
  // Reservas para um núcleo anterior a 28/12
  const faltaLinhas = id => n.faltaLinhas?.(id) || [], marcadaNao = id => n.marcaDe(id)?.tipo === 'nao-se-aplica', dispensada = id => (n.dispensada ? !!n.dispensada(id) : marcadaNao(id));
  // Dispensada pela resposta de outra pergunta, sem ninguém marcar
  const porResposta = id => dispensada(id) && !marcadaNao(id), motivo = id => { const o = n.pergunta(n.pergunta(id).dp?.de); return 'Não se aplica' + (o ? ', pela resposta em “' + o.t + '”' : '') };
  const mensagens = conta => (n.partesMensagem ? Array.from({ length: n.partesMensagem(conta) }, (_, i) => n.mensagem(conta, i + 1)) : [n.mensagem(conta)]).filter(Boolean);
  const visita = () => n.estado().tipo === 'visitante';
  const CONTAS = DADOS.filter(c => !c.logins), GERAL = CONTAS[0], LG = DADOS.find(c => c.logins), curto = c => c.n.split(' ')[0];
  const mouse = () => matchMedia('(pointer:fine)').matches, calmo = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const digitavel = e => !!e?.matches?.('textarea,select,input,[contenteditable]');
  // Datas sem fuso: sempre AAAA-MM-DD local
  const dia = (mais = 0) => { const d = new Date(); d.setDate(d.getDate() + mais); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-') };
  const dataBoa = s => { if (!s) return 'Sem data'; if (s === dia()) return 'Hoje'; if (s === dia(1)) return 'Amanhã'; if (s === dia(-1)) return 'Ontem'; const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '') };

  let relogioAviso;
  function avisa(texto, acao, faz) {
    clearTimeout(relogioAviso);
    $('avisos').replaceChildren(el('div', {}, el('span', {}, texto), acao && bot('lk', acao, () => { $('avisos').replaceChildren(); faz() })));
    relogioAviso = setTimeout(() => $('avisos').replaceChildren(), acao ? 6000 : 2600);
  }
  // <dialog> prende o foco, fecha com Esc e devolve o foco sozinho
  function janela(classe, rotulo, ...f) {
    const d = el('dialog', { className: classe, 'aria-label': rotulo }, ...f);
    d.addEventListener('close', () => d.remove()); d.addEventListener('mousedown', e => { if (e.target === d) d.close() });
    document.body.append(d); d.showModal(); return d;
  }
  async function copia(texto, feito = 'Copiado') {
    let ok = false; const foco = document.activeElement;
    try { await navigator.clipboard.writeText(texto); ok = true } catch {
      const t = el('textarea', { value: texto, className: 'sr', readOnly: true }); (foco?.closest?.('dialog') || document.body).append(t); t.select(); try { ok = document.execCommand('copy') } catch {} t.remove(); foco?.focus?.({ preventScroll: true });
    }
    avisa(ok ? feito : 'Não foi possível copiar. Selecione o texto e copie.'); return ok;
  }
  function doisToques(b, confirma, f) {
    const antes = b.textContent; let t;
    b.onclick = () => { if (t) { clearTimeout(t); t = 0; b.textContent = antes; return f() } b.textContent = confirma; t = setTimeout(() => { t = 0; b.textContent = antes }, 4000) }; return b;
  }
  const poe = (e, v, forca) => { v = v ?? ''; if ((forca || document.activeElement !== e) && e.value !== v) e.value = v };

  // ---------- campos ----------
  let nid = 0; const listas = {};
  function sugestoes(o) { const k = o.join('|'); if (!listas[k]) { listas[k] = 'dl' + nid++; document.body.append(el('datalist', { id: listas[k] }, o.map(value => el('option', { value })))) } return listas[k] }
  const seletor = (o, rotulo) => el('select', { 'aria-label': rotulo }, o.map(x => (Array.isArray(x) ? el('option', { value: x[0] }, x[1]) : el('option', { value: x }, x))));
  const opcao = (o, onclick, tecla) => bot('opc', [tecla && el('kbd', { 'aria-hidden': 'true' }, tecla), el('span', {}, o)], onclick, { 'aria-pressed': 'false' });

  // Cada tipo devolve {no, pinta(força), foca, opcoes, avanca?}. g = modo reunião (grande)
  function controle(q, g, aoEscolher = () => {}) {
    return q.k === 'q' ? cTexto(q, g) : q.k === 'c' ? cOpcoes(q, g, aoEscolher) : q.k === 'v' ? cConfere(q, g, aoEscolher) : cTabela(q, g);
  }
  function cTexto(q, g) {
    const a = el('textarea', { id: 'c-' + q.id, rows: g ? Math.max(3, q.n || 1) : q.n || 1, 'aria-label': q.t, placeholder: g ? 'Escreva a resposta' : '' });
    if (g) a.enterKeyHint = 'next'; a.oninput = () => n.responde(q.id, a.value);
    return { no: a, pinta: f => poe(a, n.valor(q.id), f), foca: () => a.focus() };
  }
  function cOpcoes(q, g, aoEscolher) {
    const v0 = () => ({ op: [], txt: '', ...n.valor(q.id) }), sobra = v0().op.filter(o => !q.o.includes(o));
    const marca = o => { const v = v0(), tem = v.op.includes(o); v.op = q.u ? (tem ? [] : [o]) : tem ? v.op.filter(x => x !== o) : [...v.op, o]; const nova = !n.respondida(q.id); n.responde(q.id, v); if (q.u && !tem && pede()) { pinta(); return t.focus() } if (q.u && !tem) aoEscolher(nova && !v.txt && det.classList.contains('hid')) };
    const todas = [...q.o, ...sobra], bs = todas.map((o, i) => opcao(o, () => marca(o), g && i < 10 && String((i + 1) % 10)));
    const pede = () => !!q.dt && v0().op.some(o => !/^não( faz)?$/i.test(o)), t = el('input', { type: 'text', id: 'c-' + q.id, autocomplete: 'off' }), det = el('div', { className: 'det hid' }, t);
    const mais = bot('opc mais', 'Outra ou detalhe', () => { det.classList.remove('hid'); mais.classList.add('hid'); t.focus() });
    t.oninput = () => n.responde(q.id, { ...v0(), txt: t.value });
    t.onblur = () => { if (!t.value) setTimeout(() => { if (document.activeElement !== t && !t.value && !pede()) { det.classList.add('hid'); mais.classList.remove('hid') } }, 200) };
    function pinta(f) {
      const v = v0(), p = pede(), ajuda = p ? q.dt : 'Detalhe ou outra resposta'; bs.forEach((b, i) => b.setAttribute('aria-pressed', v.op.includes(todas[i]))); poe(t, v.txt, f);
      if (t.placeholder !== ajuda) { t.placeholder = ajuda; t.setAttribute('aria-label', (p ? q.dt : 'Detalhe') + ': ' + q.t) }
      if (v.txt || p || document.activeElement === t) { det.classList.remove('hid'); mais.classList.add('hid') } else if (f || q.dt) { det.classList.add('hid'); mais.classList.remove('hid') }
    }
    return { no: el('div', {}, el('div', { className: 'op', role: 'group', 'aria-label': q.t }, bs, mais), det), opcoes: bs, foca: () => bs[0].focus(), pinta };
  }
  function cConfere(q, g, aoEscolher) {
    let mudou = false; const v0 = () => ({ encontramos: q.e, certo: false, correcao: '', ...n.valor(q.id) });
    const sim = opcao('Está certo', () => { const v = v0(), nova = !n.respondida(q.id); mudou = false; n.responde(q.id, { ...v, certo: !v.certo, encontramos: q.e }); pinta(); if (!v.certo) aoEscolher(nova) }, g && '1');
    const nao = opcao('Precisa corrigir', () => { mudou = !mudou || !!v0().correcao; if (v0().certo) n.responde(q.id, { ...v0(), certo: false }); pinta(); if (mudou) a.focus() }, g && '2');
    const a = el('textarea', { id: 'c-' + q.id, rows: 1, placeholder: 'Como é o certo?', 'aria-label': 'Correção de ' + q.t }), det = el('div', { className: 'det hid' }, a);
    a.oninput = () => n.responde(q.id, { ...v0(), encontramos: q.e, correcao: a.value });
    const pinta = f => { const v = v0(); if (f) mudou = false; sim.setAttribute('aria-pressed', !!v.certo); nao.setAttribute('aria-pressed', !v.certo && (mudou || !!v.correcao)); det.classList.toggle('hid', !(v.correcao || mudou || (document.activeElement === a && !f))); poe(a, v.correcao, f) };
    return { no: el('div', {}, el('p', { className: 'achado' }, q.e), el('div', { className: 'op', role: 'group', 'aria-label': q.t }, sim, nao), det), opcoes: [sim, nao], foca: () => sim.focus(), pinta };
  }
  const vazia = l => !l || !Object.entries(l).some(([k, v]) => k !== '_' && v);
  function cTabela(q, g) {
    const fixo = q.r.some(Boolean), ini = fixo ? 1 : 0, cols = q.c.slice(ini), le = () => Array.from(n.valor(q.id) || [], l => ({ ...l }));
    const grava = v => { for (let i = 0; i < v.length; i++) { v[i] = { ...v[i] }; if (fixo) v[i]._ = q.r[i] } n.responde(q.id, v) };
    const muda = (i, c, x) => { espera = false; const v = le(); while (v.length <= i) v.push({}); v[i][c] = x; grava(v) };
    const nome = i => q.r[i] || (le()[i] || {})[q.c[0]] || 'Item ' + (i + 1);
    let linhas = Math.max(q.r.length, le().length), espera = false;
    // Uma célula: lista fechada curta vira botões, longa vira seletor, o resto é texto
    function celula(i, c, botoes) {
      const co = q.co[q.c.indexOf(c)], rot = nome(i) + ', ' + c, val = () => (le()[i] || {})[c] || '';
      if (co?.fixo && botoes && co.o.length <= 7) {
        const bs = co.o.map(o => opcao(o, () => muda(i, c, val() === o ? '' : o)));
        return { no: el('div', { className: 'op', role: 'group', 'aria-label': rot }, bs), foca: () => bs[0].focus(), pinta: () => bs.forEach((b, k) => b.setAttribute('aria-pressed', val() === co.o[k])) };
      }
      // Sugestões à vista: o botão preenche, o campo aceita qualquer outra resposta. O valor é um texto só
      if (co && !co.fixo && botoes && co.o.length <= 7) {
        const a = el('input', { type: 'text', autocomplete: 'off', placeholder: c === 'Até que dia' ? 'Outra data' : 'Outra', 'aria-label': rot + (c === 'Até que dia' ? ', outra data' : ', outra resposta') }), bs = co.o.map(o => opcao(o, () => { a.value = ''; muda(i, c, val() === o ? '' : o) })); a.oninput = () => muda(i, c, a.value);
        return { no: el('div', { className: 'sugere' }, el('div', { className: 'op', role: 'group', 'aria-label': rot }, bs), a), foca: () => bs[0].focus(), larga: true, pinta: f => { const v = val(); bs.forEach((b, k) => b.setAttribute('aria-pressed', v === co.o[k])); poe(a, co.o.includes(v) ? '' : v, f) } };
      }
      if (co?.fixo) {
        const s = seletor([['', botoes ? 'Escolher' : ''], ...co.o], rot); s.onchange = () => muda(i, c, s.value);
        return { no: s, foca: () => s.focus(), pinta: f => { const v = val(); if (v && ![...s.options].some(o => o.value === v)) s.append(el('option', { value: v }, v)); poe(s, v, f) } };
      }
      const a = co ? el('input', { type: 'text', autocomplete: 'off', 'aria-label': rot, list: sugestoes(co.o) }) : el('textarea', { rows: 1, 'aria-label': rot });
      a.oninput = () => muda(i, c, a.value); return { no: a, foca: () => a.focus(), pinta: f => poe(a, val(), f) };
    }
    const falta = fixo && el('p', { className: 'falta', role: 'status' }), pintaFalta = () => { if (!falta) return; const l = faltaLinhas(q.id), t = l.length ? 'Falta preencher: ' + junta(l) : ''; if (falta.textContent !== t) falta.textContent = t };
    const dias = q.r[0] === 'Segunda';
    const repete = i => { const v = le(), m = v[i]; if (vazia(m)) return avisa('Preencha ' + nome(i) + ' primeiro.'); grava(q.r.map((_, k) => (vazia(v[k]) ? { ...m } : v[k]))); avisa('Dias em branco preenchidos', 'Desfazer', desfaz) };

    // Notebook, na tela da conta: tabela inteira
    if (!g && $('main').clientWidth >= 860) {
      let cels = []; const corpo = el('tbody'), sobe = i => { const r = cols.map(c => { const x = celula(i, c); cels.push(x); return el('td', {}, x.no) }); corpo.append(el('tr', {}, fixo && el('th', { scope: 'row' }, q.r[i]), r)) };
      for (let i = 0; i < linhas; i++) sobe(i);
      const larg = q.c.map((_, j) => { const e = el('col'); e.style.width = q.w[j] + '%'; return e });
      return {
        no: el('div', {}, el('div', { className: 'rol' }, el('table', {}, el('colgroup', {}, larg), el('thead', {}, el('tr', {}, q.c.map(c => el('th', { scope: 'col' }, c)))), corpo)),
          !fixo ? bot('lk', 'Adicionar linha', () => { sobe(linhas++); cels[cels.length - cols.length].foca() }) : dias && bot('lk', 'Repetir o primeiro dia preenchido nos dias em branco', () => repete(Math.max(0, le().findIndex(l => !vazia(l))))), falta),
        foca: () => cels[0].foca(), pinta: f => { const t = le().length; while (!fixo && linhas < t) sobe(linhas++); cels.forEach(x => x.pinta(f)); pintaFalta() },
      };
    }
    // Celular e reunião: uma linha por vez
    const primeira = () => { const v = le(); return Math.max(0, Array.from({ length: linhas }, (_, k) => vazia(v[k])).indexOf(true)) };
    // Página recém-aberta: as respostas chegam depois da tabela, e só aí se sabe qual é a primeira linha vazia
    let i = primeira(), cels = []; espera = n.estado().tipo === 'abrindo';
    const passos = el('div', { className: 'passos', role: 'group', 'aria-label': 'Linhas de ' + q.t }), campos = el('div', { className: 'celulas' }), pe = el('div', { className: 'pe' });
    const pintaPassos = () => { const v = le(); [...passos.children].forEach((b, k) => { if (k >= linhas) return; b.classList.toggle('tem', !vazia(v[k])); b.setAttribute('aria-pressed', k === i); b.firstChild.textContent = nome(k) }) };
    function abre(k, foco) {
      if (k !== i) espera = false; i = k; cels = cols.map(c => celula(i, c, true));
      campos.replaceChildren(...cols.map((c, j) => el('div', { className: cels[j].larga || (cols.length % 2 && j === cols.length - 1) || cols.length < 3 ? 'l' : '' }, el('span', { 'aria-hidden': 'true' }, c.replace(' (sim ou não)', '')), cels[j].no)));
      passos.replaceChildren(...Array.from({ length: linhas }, (_, x) => bot('', el('span'), () => abre(x, mouse()))), ...(fixo ? [] : [bot('', '+ Outro', () => abre(linhas++, true))]));
      pe.replaceChildren(...[i + 1 < linhas && bot('lk', ['Ir para ' + nome(i + 1), ic('vai')], () => abre(i + 1, mouse())), dias && bot('lk', 'Repetir ' + nome(i) + ' nos dias em branco', () => repete(i))].filter(Boolean));
      pinta(); passos.children[i]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); if (foco) cels[0].foca();
    }
    const pinta = f => { const t = le().length; if (!fixo && linhas < t) { linhas = t; return abre(i) } if (espera && le().length) { espera = false; const k = primeira(); if (k !== i) return abre(k, campos.contains(document.activeElement)) } cels.forEach(x => x.pinta(f)); pintaPassos(); pintaFalta() };
    abre(i);
    return {
      no: el('div', {}, passos, campos, pe, falta), pinta, foca: () => cels[0].foca(),
      // Enter: próximo campo, depois próxima linha; false quando acabou
      avanca() { const j = cels.findIndex(x => x.no.contains(document.activeElement)); if (j < 0) { const a = document.activeElement; if (a && a !== document.body && a.tagName !== 'H2') return false; cels[0].foca(); return true } if (j + 1 < cels.length) { cels[j + 1].foca(); return true } if (i + 1 < linhas) { abre(i + 1, true); return true } return false },
    };
  }

  // ---------- cobrar depois e ideia ----------
  const textoCobrar = m => 'Cobrar' + (m.quem ? ' de ' + m.quem : '') + (m.ate ? ', ' + dataBoa(m.ate).toLowerCase() : '');
  let ultimoQuem = '', ultimoAte = '';
  function pessoas() { const l = n.pendencias().map(p => p.quem); const t = CONTAS.flatMap(c => c.s.flatMap(s => s.i)).filter(q => q.k === 't' && q.c.includes('Nome e cargo')); t.forEach(q => (n.valor(q.id) || []).forEach(x => l.push(x?.['Nome e cargo']))); return [...new Set([ultimoQuem, ...l].map(x => (x || '').trim()).filter(Boolean))].slice(0, 5) }
  function abreCobrar(id, feito) {
    const q = n.pergunta(id), m = n.marcaDe(id), quem = el('input', { type: 'text', id: 'cob-quem', autocomplete: 'off', placeholder: 'Nome de quem vai responder', value: m?.quem || '' }), ate = el('input', { type: 'date', id: 'cob-ate', value: m?.ate || ultimoAte || dia(1) });
    const datas = [['Hoje', dia()], ['Amanhã', dia(1)], ['Em 3 dias', dia(3)], ['Em 1 semana', dia(7)]].map(([t, v]) => { const b = opcao(t, () => { ate.value = v; pinta() }); b.v = v; return b }), pinta = () => datas.forEach(b => b.setAttribute('aria-pressed', b.v === ate.value)); ate.oninput = pinta; pinta();
    const f = el('form', {}, el('div', {}, el('label', { htmlFor: 'cob-quem' }, 'Quem vai responder?'), quem, el('div', { className: 'op' }, pessoas().map(p => opcao(p, () => { quem.value = p; quem.focus() })))), el('div', {}, el('label', { htmlFor: 'cob-ate' }, 'Até quando?'), ate, el('div', { className: 'op' }, datas)), el('div', { className: 'rod' }, el('button', { type: 'submit', className: 'bt' }, 'Cobrar depois'), bot('bt b2', 'Cancelar', () => d.close())));
    const d = janela('', 'Cobrar depois', el('h2', {}, 'Cobrar depois'), el('p', { className: 'sub' }, q.t), f);
    f.onsubmit = e => { e.preventDefault(); ultimoQuem = quem.value.trim(); ultimoAte = ate.value; n.marca(id, { tipo: 'cobrar', quem: ultimoQuem, ate: ate.value }); d.close(); feito?.() }; quem.focus();
  }
  function formIdeia(conta, feito) {
    const t = el('textarea', { rows: 3, placeholder: 'Uma ideia, dúvida ou algo que chamou atenção', 'aria-label': 'Nova ideia' }), b = el('button', { type: 'submit', className: 'bt' }, 'Guardar ideia'), msg = el('p', { className: 'msg', role: 'alert' });
    const f = el('form', { className: 'nova' }, t, msg, b);
    f.onsubmit = async e => { e.preventDefault(); const x = t.value.trim(); if (!x) return t.focus(); b.disabled = true; msg.textContent = ''; try { await n.criaIdeia(conta, x); if (t.value.trim() === x) t.value = ''; feito?.(); avisa('Ideia guardada em ' + n.conta(conta).n) } catch { msg.textContent = 'A ideia não foi salva. Tente de novo.' } b.disabled = false }; f.foca = () => t.focus(); return f;
  }

  // ---------- pergunta na tela da conta ----------
  const ui = {}, soAqui = new Set();
  function cartao(id) {
    const q = n.pergunta(id), caixa = el('div', { className: 'q' + (q.k === 'q' && q.m ? '' : ' l') }), corpo = el('div'), acoes = el('div', { className: 'acoes hid' }), extra = el('div'); caixa.dataset.q = id;
    const mais = icone('pontos', 'Mais ações: ' + q.t, () => { const abre = acoes.classList.toggle('hid'); mais.setAttribute('aria-expanded', !abre); if (!abre) pintaAcoes() }, { 'aria-expanded': 'false' });
    const fecha = () => { acoes.classList.add('hid'); mais.setAttribute('aria-expanded', 'false') };
    const casas = q.vale && q.contaId === GERAL.id ? (q.vale.length === CONTAS.length - 1 ? 'Vale para todas as contas' : 'Vale para ' + junta(q.vale)) : '';
    caixa.append(el('div', { className: 'lab' }, el(q.k === 'q' ? 'label' : 'span', q.k === 'q' ? { htmlFor: 'c-' + id } : {}, q.p ? el('span', { className: 'pri', role: 'img', 'aria-label': 'Prioridade', title: 'Prioridade' }) : null, q.t), visita() ? null : mais, casas && el('span', { className: 'alc' }, casas)), acoes, corpo, extra);
    if (visita()) return { no: caixa, pinta() {} };
    const pintaAcoes = () => acoes.replaceChildren(...[
      bot('lk', n.marcaDe(id)?.tipo === 'cobrar' ? 'Mudar cobrança' : 'Cobrar depois', () => { fecha(); abreCobrar(id) }),
      n.marcaDe(id)?.tipo !== 'nao-se-aplica' && bot('lk', 'Não se aplica', () => { fecha(); n.marca(id, { tipo: 'nao-se-aplica' }) }),
      n.proprio(id) != null && bot('lk', 'Limpar resposta', () => { fecha(); soAqui.delete(id); const antes = n.proprio(id); n.limpa(id); avisa('Resposta apagada', 'Desfazer', () => n.responde(id, antes)) })].filter(Boolean));
    let modo = '', c = null;
    function pinta(f) {
      const m = n.marcaDe(id), h = n.herdado(id), foco = corpo.contains(document.activeElement), novo = marcadaNao(id) ? 'nsa' : porResposta(id) && !(foco && modo === 'campo') ? 'dp' : h && !soAqui.has(id) && !(foco && modo === 'campo') ? 'geral' : 'campo';
      if (novo !== modo) {
        modo = novo; c = null;
        if (modo === 'nsa') corpo.replaceChildren(el('div', { className: 'veio' }, el('p', {}, 'Não se aplica'), bot('lk', 'Voltar a perguntar', () => { n.marca(id, null); foca(id) })));
        else if (modo === 'dp') corpo.replaceChildren(el('div', { className: 'veio' }, el('p', {}, motivo(id))));
        else if (modo === 'geral') corpo.replaceChildren(el('div', { className: 'veio' }, el('div', {}, el('small', {}, 'Veio do Geral'), el('p')), bot('lk', 'Mudar só aqui', () => { soAqui.add(id); pinta(); c.foca() })));
        else { c = controle(q, false); corpo.replaceChildren(c.no) }
      }
      mais.classList.toggle('hid', modo === 'dp'); if (modo === 'dp') fecha();
      if (modo === 'geral') corpo.querySelector('p').textContent = n.texto(id);
      c?.pinta(f);
      const l = [];
      if (modo === 'campo' && q.h && n.valor(q.h.de) != null && (h || n.proprio(id) != null)) {
        const vazioAqui = n.proprio(id) == null;
        l.push(el('p', { className: 'dif' }, vazioAqui ? 'Enquanto você não mudar, vale a resposta do Geral.' : 'Diferente do Geral, só nesta conta.', bot('lk', vazioAqui ? 'Manter o Geral' : 'Voltar ao Geral', () => { soAqui.delete(id); const antes = n.proprio(id), tinha = n.limpa(id); document.activeElement?.blur(); pinta(true); if (tinha) avisa('Voltou para a resposta do Geral', 'Desfazer', () => n.responde(id, antes)) })));
      }
      if (m?.tipo === 'cobrar' && modo !== 'dp' && !n.respondida(id)) l.push(el('p', { className: 'marcada' + (m.ate && m.ate < dia() ? ' tarde' : '') }, textoCobrar(m), bot('lk', 'Tirar cobrança', () => n.marca(id, null))));
      const chaveExtra = l.map(x => x.textContent).join(); if (extra.dataset.k !== chaveExtra) { extra.dataset.k = chaveExtra; extra.replaceChildren(...l) }
      if (!acoes.classList.contains('hid') && !acoes.contains(document.activeElement)) pintaAcoes();
    }
    pinta(); return { no: caixa, pinta };
  }
  const foca = id => setTimeout(() => $('c-' + id)?.focus({ preventScroll: true }));

  // ---------- moldura ----------
  let vista = '', aba = 'perguntas', filtro = 'tudo', ultimaConta = GERAL.id, aoMudar = {}; const rolagem = {}, abertas = {}, nav = {};
  const NAV = [['inicio', 'Início', 'Início', 'inicio'], ['reuniao', 'Reunião', 'Reunião', 'reuniao'], 0, ...CONTAS.map(c => [c.id, c.n, curto(c)]), 0, ['contas', 'Contas', 'Contas', 'contas'], ...(LG ? [[LG.id, LG.n, LG.n, 'logins']] : [])];
  function montaMoldura() {
    $('menu').replaceChildren(...NAV.map(x => {
      if (!x) return el('hr'); const [id, longo, breve, i] = x, s = el('small');
      const b = bot((i ? '' : 'conta') + (id === 'contas' ? ' cel' : ''), [i ? ic(i) : logo(n.conta(id)), el('span', { className: 'longo' }, longo), el('span', { className: 'curto' }, breve), s], () => vai(id === 'contas' ? ultimaConta : id)); b.dataset.v = id; nav[id] = { b, s }; return b;
    }));
    $('ferramentas').replaceChildren(icone('desfaz', 'Desfazer', desfaz, { id: 'desfaz' }), bot('procura', [ic('busca'), el('span', {}, 'Buscar'), el('kbd', {}, /Mac|iP/.test(navigator.platform) ? '⌘K' : 'Ctrl K')], abreBusca, { 'aria-label': 'Buscar pergunta ou resposta' }));
    $('app').classList.remove('fora');
  }
  function pintaEstado() {
    const e = n.estado(), v = e.tipo === 'visitante', hora = e.tipo === 'salvo' && e.salvoEm ? 'Salvo às ' + new Date(e.salvoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : e.texto;
    document.querySelectorAll('.st').forEach(s => { const t = v ? 'Sem acesso' : hora; if (s.textContent !== t) s.textContent = t; s.title = e.texto; s.classList.toggle('e', /tentando|demora|sem-banco/.test(e.tipo)); s.classList.toggle('vai', /abrindo|salvando/.test(e.tipo) || v) });
    document.querySelectorAll('#desfaz,#p-desfaz').forEach(b => { b.disabled = !n.podeDesfazer(); b.classList.toggle('hid', v) });
  }
  let quadro = 0;
  function pintaNumeros() {
    if (quadro) return; quadro = setTimeout(() => {
      quadro = 0; DADOS.forEach(c => { const x = nav[c.id]; if (!x) return; const p = n.progresso(c.id); x.s.textContent = visita() ? '' : p.feitas + '/' + p.total }); aoMudar.numeros?.(); pintaEstado();
    }, 60);
  }
  function desfaz() {
    document.activeElement?.blur?.(); const r = n.desfaz(); if (!r) return avisa('Nada para desfazer');
    const c = n.pergunta(r.id)?.contaId; if (sess.vivo) { sess.vivo(r.id); return avisa('Desfeito') }
    if (ui[r.id]) ui[r.id].pinta(true); avisa('Desfeito', c && vista !== c ? 'Ver pergunta' : null, () => vai(c, { id: r.id }));
  }

  // ---------- navegação ----------
  const leHash = () => { const [v, a] = decodeURIComponent(location.hash.slice(1)).split('/'); return [v === 'inicio' || v === 'reuniao' || n.conta(v) ? v : 'inicio', a === 'resumo' || a === 'ideias' ? a : 'perguntas'] };
  function vai(v, { a, id, historia = true } = {}) {
    if (vista && vista !== 'reuniao') rolagem[vista + aba] = scrollY;
    const mesma = v === vista; aba = a || (mesma && !id ? aba : 'perguntas'); vista = v; const c = n.conta(v); if (c && !c.logins) ultimaConta = v;
    if (historia) try { const h = '#' + v + (aba !== 'perguntas' ? '/' + aba : ''); if (location.hash !== h) history.pushState(null, '', h) } catch {}
    sess.vivo = null; aoMudar = {}; for (const k in ui) delete ui[k];
    $('palco').classList.toggle('hid', v !== 'reuniao'); $('app').classList.toggle('hid', v === 'reuniao'); $('app').classList.toggle('em-inicio', v === 'inicio'); $('app').classList.toggle('visita', visita());
    for (const k in nav) { const eu = k === v || (k === 'contas' && c && !c.logins); eu ? nav[k].b.setAttribute('aria-current', 'page') : nav[k].b.removeAttribute('aria-current') }
    $('onde').textContent = v === 'inicio' ? 'Início' : c ? c.n : '';
    if (v === 'reuniao') { telaReuniao(); return pintaEstado() }
    $('palco').replaceChildren();
    const aviso = visita() && el('div', { className: 'aviso' }, el('p', {}, el('strong', {}, 'Você está vendo sem acesso. '), 'As respostas não aparecem aqui.'));
    $('main').replaceChildren(...[aviso, ...(v === 'inicio' ? telaInicio() : c.logins ? telaLogins() : telaConta(c, id))].filter(Boolean));
    pintaNumeros(); aoMudar.pronto?.();
    if (id) mostra(id); else scrollTo(0, rolagem[v + aba] || 0);
  }
  function mostra(id) {
    const e = document.querySelector(`#main [data-q="${CSS.escape(id)}"]`); if (!e) return;
    e.scrollIntoView({ block: 'start' }); e.classList.add('acha'); setTimeout(() => e.classList.remove('acha'), 2500);
    e.tabIndex = -1; e.focus({ preventScroll: true });
  }

  // ---------- início ----------
  const pref = { conta: '', pri: true, livre: true }; // livre: ninguém escolheu a conta ainda
  // Reunião rápida: as perguntas com rp, na ordem de rp. As demais prioridades do Geral ficam para depois
  const rapidas = () => n.fila({ conta: GERAL.id }).map(id => n.pergunta(id)).filter(q => q.rp).sort((a, b) => a.rp - b.rp).map(q => q.id);
  function preparo(textoBotao = 'Começar reunião') {
    const caixa = el('div'), sw = bot('liga', [el('b'), 'Só prioridades'], () => { pref.pri = !pref.pri; pinta() }, { role: 'switch' });
    const contas = [['', 'Todas as contas'], ...CONTAS.map(c => [c.id, curto(c)])].map(([id, t]) => { const b = bot('', [logo(n.conta(id)), el('span', {}, t)], () => { pref.conta = id; pref.livre = false; pinta() }); b.v = id; return b });
    const vamos = ligar(textoBotao, () => comeca()), quantas = el('span', { role: 'status' }), rapida = bot('bt b2', '', () => comeca(rapidas(), true)), curta = el('div', { className: 'rapida' }, rapida, el('span', {}, 'Só o essencial para assumir as contas.'));
    const pinta = () => { if (pref.livre) pref.conta = n.fila({ conta: GERAL.id, prioridades: true }).length ? GERAL.id : ''; const f = n.fila({ conta: pref.conta || undefined, prioridades: pref.pri }), r = rapidas().length; curta.classList.toggle('hid', !r || pref.conta !== GERAL.id); rapida.textContent = 'Reunião rápida, ' + pl(r, 'pergunta', 'perguntas'); contas.forEach(b => b.setAttribute('aria-pressed', b.v === pref.conta)); sw.setAttribute('aria-checked', pref.pri); vamos.disabled = !f.length; quantas.textContent = f.length && pref.pri && pref.conta === GERAL.id ? pl(f.length, 'pergunta', 'perguntas') + ' para o dono. O resto vai para cada gerente.' : f.length ? pl(f.length, 'pergunta', 'perguntas') + (pref.pri ? ', só o essencial' : ', do começo ao fim') : pref.pri ? 'Prioridades completas aqui. Desligue "Só prioridades" para ver o resto.' : 'Nada em branco aqui.' };
    caixa.append(el('div', { className: 'preparo' }, el('div', { className: 'escolhe', role: 'group', 'aria-label': 'Quais contas' }, contas), sw), el('div', { className: 'vamos' }, vamos, quantas), curta); pinta(); caixa.pinta = pinta; return caixa;
  }
  function ligar(texto, f) {
    const b = bot('ligar', [...[1, 2, 3, 4].map(() => el('i')), el('span', {}, texto)], () => { if (b.classList.contains('foi')) return; if (calmo()) return f(); b.style.setProperty('--vai', b.offsetWidth - b.offsetHeight - 26 + 'px'); b.classList.add('foi'); setTimeout(f, 300) }); return b;
  }
  function telaInicio() {
    const heroi = el('section', { className: 'heroi' }), contas = el('ul', { className: 'linhas' }), cob = el('section', { className: 'bloco' }), linhas = [];
    const linha = (c, sub) => { const m = chave(), s = el('small'), b = bot('ir', [logo(c, 'logins'), el('span', {}, el('strong', {}, c.n), s), m, ic('vai')], () => vai(c.id)); linhas.push(() => { const p = n.progresso(c.id); m.poe(p); m.classList.toggle('some', visita()); s.textContent = visita() ? c.d : sub(p, c) }); return el('li', {}, b) };
    const falta = (p, c) => { const r = n.progresso(c.id, { prioridades: true }), f = r.total - r.feitas; return !p.feitas ? pl(p.total, 'pergunta', 'perguntas') + ', ' + pl(r.total, 'prioridade', 'prioridades') : p.feitas === p.total ? 'Tudo respondido' : p.feitas + ' de ' + p.total + (f ? ', ' + (f === 1 ? 'falta 1 prioridade' : 'faltam ' + f + ' prioridades') : ', prioridades completas') };
    contas.append(...CONTAS.map(c => linha(c, falta)), ...(LG ? [linha(LG, p => (p.feitas === p.total ? 'Todas as senhas guardadas' : p.feitas + ' de ' + pl(p.total, 'senha guardada', 'senhas guardadas')))] : []));
    let modo = '', prep;
    function pintaHeroi() {
      if (visita()) { if (modo !== 'v') { modo = 'v'; heroi.replaceChildren(el('h2', {}, 'As perguntas da reunião'), el('p', {}, 'Abra uma conta para ler o que vamos conversar.')) } return }
      const p = n.progressoTotal({ prioridades: true }), logins = LG ? n.progresso(LG.id, { prioridades: true }) : { feitas: 0, total: 0 }, f = p.total - p.feitas - (logins.total - logins.feitas), algo = CONTAS.some(c => n.progresso(c.id).feitas), s = sess.guardada(), preenche = CONTAS.flatMap(c => c.s.flatMap(x => x.i)).filter(q => q.h).length;
      const novo = s ? 's' : 'n'; if (novo !== modo) { modo = novo; prep = null; heroi.replaceChildren(el('h2'), el('p')); if (s) heroi.append(el('div', { className: 'vamos solto' }, ligar('Continuar reunião', () => vai('reuniao')), bot('lk', 'Começar outra', () => { sess.apaga(); modo = ''; pintaHeroi() }))); else heroi.append(prep = preparo()) }
      heroi.children[0].textContent = !algo ? 'Tudo pronto para a primeira conversa' : f > 0 ? (f === 1 ? 'Falta 1 prioridade' : 'Faltam ' + f + ' prioridades') : 'Prioridades completas';
      if (s) { const q = n.pergunta(s.ids[s.i]); heroi.children[1].textContent = 'Você parou em “' + q.t + '”, ' + q.conta + '.' } else { heroi.children[1].textContent = !algo ? 'Comece pelo Geral: o que for respondido lá preenche até ' + preenche + ' perguntas das outras contas.' : f > 0 ? 'Uma pergunta por vez, na ordem da conversa. Tudo salva sozinho.' : 'O essencial está respondido. O que ficou em branco pode entrar com calma.'; prep.pinta() }
    }
    function pintaCob() {
      const l = visita() ? [] : n.pendencias(); cob.classList.toggle('hid', visita());
      cob.replaceChildren(el('h2', {}, 'Para cobrar'), l.length ? el('ul', { className: 'linhas' }, l.map(p => el('li', {}, linhaCobrar(p)))) : el('p', { className: 'sub' }, 'Ninguém está devendo resposta. Quando alguém disser “depois eu vejo”, toque em Cobrar depois: a pergunta aparece aqui, com nome e data.'));
    }
    aoMudar = { pronto() { pintaHeroi(); pintaCob() }, numeros() { linhas.forEach(f => f()); pintaHeroi() }, respostas: pintaCob };
    return [heroi, cob, el('section', { className: 'bloco' }, el('h2', {}, 'Contas'), contas)];
  }
  const linhaCobrar = p => bot('cob' + (p.atrasada ? ' tarde' : ''), [el('time', { dateTime: p.ate || null }, (p.atrasada ? 'Atrasada, ' : '') + (p.atrasada ? dataBoa(p.ate).toLowerCase() : dataBoa(p.ate))), el('span', {}, p.pergunta, el('small', {}, [p.quem, p.conta].filter(Boolean).join(' · '))), ic('vai')], () => vai(p.contaId, { id: p.id }));

  // ---------- conta ----------
  function telaConta(c, alvo) {
    const med = chave(), num = el('span'), partes = [], tabs = [['perguntas', 'Perguntas'], ['resumo', 'Resumo'], ['ideias', 'Ideias']];
    const cab = el('header', { className: 'cab' }, el('div', { className: 'nome' }, logo(c, ''), el('div', {}, el('h2', {}, c.n), el('p', { className: 'sub' }, c.d))), !visita() && el('div', { className: 'quanto' }, med, num));
    const trocas = el('nav', { className: 'trocas', 'aria-label': 'Contas' }, CONTAS.map(x => bot('', curto(x), () => vai(x.id, { a: aba }), { 'aria-current': x.id === c.id ? 'page' : null })));
    const abas = el('div', { className: 'abas' }, el('div', { className: 'guias', role: 'tablist', 'aria-label': 'Partes da conta' }, tabs.map(([k, t]) => bot('', t, () => { vai(c.id, { a: k }); document.querySelector('[role=tab][aria-selected=true]')?.focus({ preventScroll: true }) }, { role: 'tab', 'aria-selected': k === aba }))), n.fila({ conta: c.id }).length ? bot('lk', [ic('reuniao'), 'Perguntar'], () => { pref.conta = c.id; pref.livre = false; pref.pri = n.fila({ conta: c.id, prioridades: true }).length > 0; comeca() }, { 'aria-label': 'Perguntar em modo reunião' }) : null);
    aoMudar.pronto = () => { document.querySelector('.trocas [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) };
    const nums = () => { const p = n.progresso(c.id); med.poe(p); num.textContent = p.feitas === p.total ? 'Tudo respondido' : p.feitas + ' de ' + p.total + ' respondidas'; partes.forEach(f => f()) };
    aoMudar.numeros = nums;
    if (visita()) return [trocas, cab, ...c.s.map(s => el('section', { className: 'leitura' }, el('h3', {}, s.t), el('dl', {}, s.i.map(q => el('div', {}, el('dt', {}, q.t))))))];
    const cima = [trocas, cab, abas];
    if (aba === 'resumo') return [...cima, telaResumo(c)]; if (aba === 'ideias') return [...cima, telaIdeias(c)];

    // Seções montadas só quando abrem: a conta aparece na hora mesmo com 80 perguntas
    const ab = (abertas[c.id] = abertas[c.id] || new Set([Math.max(0, c.s.findIndex((_, i) => { const p = n.progresso(c.id, { secao: i }); return p.feitas < p.total }))]));
    if (alvo) { filtro = 'tudo'; ab.add(c.s.findIndex(s => s.i.some(q => q.id === alvo))) }
    const passa = q => (filtro === 'pri' ? !!q.p : filtro === 'vazio' ? !n.respondida(q.id) && !dispensada(q.id) : true);
    const lista = el('div'), indice = el('nav', { className: 'indice', 'aria-label': 'Seções' }), nada = el('p', { className: 'nada hid', role: 'status' });
    const salto = seletor([['', 'Ir para'], ...c.s.map((s, i) => [String(i), s.t])], 'Ir para a seção'); salto.onchange = () => { if (salto.value) pula(+salto.value); salto.value = '' };
    const secs = c.s.map((s, i) => {
      const med = chave('mini'), num = el('small'), g = el('div', { className: 'g' }), dentro = el('div', { className: 'dentro hid', id: 'sec-' + i }, s.nota && el('p', { className: 'nota' }, s.nota), g), atalho = bot('', s.t, () => pula(i));
      const b = bot('', [s.t, num, med, ic('baixo')], () => { abre(!x.on); x.on ? ab.add(i) : ab.delete(i); pintaTudo() }, { 'aria-expanded': 'false', 'aria-controls': 'sec-' + i }), no = el('section', { className: 'sec' }, el('h3', {}, b), dentro); indice.append(atalho);
      const abre = on => { x.on = on; b.setAttribute('aria-expanded', on); dentro.classList.toggle('hid', !on); if (on) for (const q of s.i) if (!ui[q.id] && passa(q)) { const k = cartao(q.id); ui[q.id] = k; const prox = s.i.slice(s.i.indexOf(q) + 1).find(z => ui[z.id]); g.insertBefore(k.no, prox ? ui[prox.id].no : null) } };
      partes.push(() => { const p = n.progresso(c.id, { secao: i }); med.poe(p); num.textContent = p.feitas === p.total ? 'Completa' : p.feitas + ' de ' + p.total; atalho.classList.toggle('ok', p.feitas === p.total) });
      const x = { no, abre, on: false, filtra() { const tem = s.i.some(passa); no.classList.toggle('hid', !tem); atalho.classList.toggle('hid', !tem); salto.options[i + 1].hidden = !tem; abre(tem && (filtro !== 'tudo' || ab.has(i))); s.i.forEach(q => ui[q.id]?.no.classList.toggle('hid', !passa(q))); return tem } }; return x;
    });
    const pula = i => { ab.add(i); secs[i].abre(true); pintaTudo(); secs[i].no.scrollIntoView({ block: 'start' }); secs[i].no.querySelector('button').focus({ preventScroll: true }) };
    const visiveis = () => secs.filter(s => !s.no.classList.contains('hid')), todas = bot('lk', '', () => { const on = !visiveis().every(s => s.on); secs.forEach((s, i) => { if (s.no.classList.contains('hid')) return; s.abre(on); on ? ab.add(i) : ab.delete(i) }); pintaTudo() }), pintaTudo = () => { todas.textContent = visiveis().every(s => s.on) ? 'Recolher tudo' : 'Abrir tudo' };
    const fs = [['tudo', 'Todas'], ['pri', 'Prioridades'], ['vazio', 'Em branco']].map(([k, t]) => { const b = bot('', t, () => { filtro = k; aplica(); if (scrollY > guia.offsetTop) scrollTo(0, guia.offsetTop - 60) }); b.k = k; return b });
    const aplica = () => { fs.forEach(b => b.setAttribute('aria-pressed', b.k === filtro)); const tem = secs.map(s => s.filtra()).some(Boolean); nada.classList.toggle('hid', tem); nada.textContent = filtro === 'vazio' ? 'Nada em branco. Esta conta está completa.' : 'Nenhuma prioridade nesta conta.'; pintaTudo() };
    const guia = el('div', { className: 'guia' }, el('div', { className: 'filtro', role: 'group', 'aria-label': 'Mostrar' }, fs), salto, todas); lista.append(...secs.map(s => s.no), nada); aplica();
    return [...cima, guia, el('div', { className: 'dupla com' }, lista, indice)];
  }

  // ---------- resumo e ideias ----------
  const copiaMsg = (ms, i) => copia(ms[i], (ms.length > 1 ? 'Parte ' + (i + 1) + ' copiada' : 'Mensagem copiada') + '. Cole no WhatsApp.');
  function telaResumo(c) {
    const caixa = el('div', { className: 'leitura' });
    const pinta = () => {
      const r = n.resumo(c.id), ms = mensagens(c.id), y = scrollY;
      caixa.replaceChildren(...[el('div', { className: 'copias' }, ms.length > 1 && el('p', { className: 'sub' }, 'O que falta não cabe em uma mensagem só. Envie as ' + ms.length + ' partes.'), ms.map((m, i) => bot('bt', [ic('copia'), ms.length > 1 ? 'Copiar parte ' + (i + 1) : 'Copiar mensagem do que falta'], () => copiaMsg(ms, i))), r.length ? bot('bt b2', [ic('copia'), 'Copiar resumo'], () => copia(n.resumoTexto(c.id), 'Resumo copiado')) : null),
        ...(r.length ? r.map(s => el('section', {}, el('h3', {}, s.secao), el('dl', {}, s.itens.map(i => el('div', {}, el('dt', {}, i.pergunta), el('dd', {}, i.texto, i.herdado && el('small', {}, 'Veio do Geral'))))))) : [el('p', { className: 'nada' }, 'Ainda não há respostas nesta conta. O que for respondido aparece aqui, pronto para ler e enviar.')]),
        ms.length > 0 && el('section', {}, el('h3', {}, 'Mensagem para enviar'), ms.map(m => el('p', { className: 'conversa' }, m)))].filter(Boolean)); scrollTo(0, y);
    };
    aoMudar.respostas = pinta; pinta(); return caixa;
  }
  function telaIdeias(c) {
    const l = el('div'), pinta = () => { const x = n.ideias(c.id); l.replaceChildren(...(x.length ? x.map(i => el('article', { className: 'ideia' }, el('div', {}, el('p', {}, String(i.texto || '')), el('small', {}, String(i.de || 'B.on') + (i.em ? ', ' + new Date(i.em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : ''))), doisToques(bot('lk', 'Apagar'), 'Confirmar', () => n.apagaIdeia(i.id).then(() => avisa('Ideia apagada'), () => avisa('Não apagou. Tente de novo.'))))) : [el('p', { className: 'nada' }, 'Nenhuma ideia anotada ainda.')])) };
    aoMudar.ideias = pinta; pinta(); return el('section', { className: 'bloco' }, el('h2', {}, 'Para pensarmos juntos'), formIdeia(c.id), l);
  }

  // ---------- logins ----------
  const PASSOS = ['Senha recebida', 'Primeiro acesso feito', 'Senha trocada', 'Verificação em duas etapas ligada'];
  function telaLogins() {
    const topo = el('header', { className: 'cab' }, el('div', {}, el('h2', {}, LG.n), el('p', { className: 'sub' }, LG.d)));
    if (visita()) return [topo, el('p', { className: 'nada' }, 'Os logins só aparecem para quem tem acesso.')];
    const cofre = el('section', { className: 'cofre' }), lista = el('div'); let modo = '', ids = '';
    function pintaCofre() {
      const e = n.cofre.estado(); if (e === modo) return; const tinha = cofre.contains(document.activeElement); modo = e;
      const msg = el('p', { className: 'msg', role: 'alert' }), senha = (id, ph) => el('input', { type: 'password', id, placeholder: ph, 'aria-label': ph, autocomplete: 'new-password' });
      if (e === 'aberto') { cofre.replaceChildren(el('div', {}, el('h3', {}, 'Cofre aberto'), el('p', {}, 'Tranca sozinho depois de 10 minutos sem uso.')), bot('bt', 'Trancar', () => n.cofre.tranca())); return }
      if (e === 'carregando') return cofre.replaceChildren(el('h3', {}, 'Abrindo o cofre...')); if (e === 'indisponivel') return cofre.replaceChildren(el('div', {}, el('h3', {}, 'Cofre indisponível'), el('p', {}, 'Não foi possível abrir o cofre agora. Confira a conexão e recarregue a página.')));
      const novo = e === 'novo', a = senha('cofre1', novo ? 'Crie a senha do cofre' : 'Senha do cofre'), b = novo ? senha('cofre2', 'Repita a senha') : null, nome = novo ? 'Criar cofre' : 'Abrir cofre', ok = el('button', { type: 'submit', className: 'bt' }, nome), f = el('form', {}, a, b, ok);
      f.onsubmit = async ev => {
        ev.preventDefault(); msg.textContent = ''; if (novo && a.value.length < 12) { msg.textContent = 'Use pelo menos 12 caracteres.'; return a.focus() } if (novo && a.value !== b.value) { msg.textContent = 'As duas senhas estão diferentes.'; return b.focus() }
        ok.disabled = true; ok.textContent = novo ? 'Criando...' : 'Abrindo...';
        try { await (novo ? n.cofre.cria(a.value) : n.cofre.abre(a.value)); avisa(novo ? 'Cofre criado e aberto' : 'Cofre aberto') } catch (x) { msg.textContent = { curta: 'Use pelo menos 12 caracteres.', existe: 'O cofre já foi criado em outro aparelho. Abra com a senha dele.', incorreta: 'Senha incorreta.' }[x?.motivo] || 'Não foi possível agora. Tente de novo.'; ok.disabled = false; ok.textContent = nome; a.select() }
      };
      cofre.replaceChildren(el('div', {}, el('h3', {}, novo ? 'Crie o cofre das senhas' : 'Cofre trancado'), el('p', {}, novo ? 'As senhas são embaralhadas neste aparelho e só abrem com a senha do cofre. Anote em lugar seguro: não há como recuperar.' : 'Digite a senha do cofre para ver e guardar as senhas das contas.')), f, msg); if (tinha) a.focus();
    }
    function linha(id) {
      const q = n.pergunta(id), v = n.login(id), cs = [], no = el('article', { className: 'lg' }); no.dataset.q = id;
      const cp = (k, r, type, copiar) => { const i = el('input', { type, id: id + '-' + k, autocomplete: 'off', autocapitalize: 'none', spellcheck: false }); i.oninput = () => n.alteraLogin(id, k, i.value); cs.push([i, k]); return el('div', { className: 'cp' }, el('label', { htmlFor: i.id }, r), el('div', { className: copiar ? 'com1' : '' }, i, copiar && icone('copia', 'Copiar ' + r.toLowerCase(), () => (i.value ? copia(i.value, r + ' copiado') : avisa('Nada para copiar')))) ) };
      const s = el('input', { type: 'password', id: id + '-senha', autocomplete: 'new-password', autocapitalize: 'none', spellcheck: false }); let mostrando = false;
      const ve = icone('olho', 'Mostrar senha', () => { mostrando = !mostrando; pintaOlho() }), cs2 = icone('copia', 'Copiar senha', () => (s.value ? copia(s.value, 'Senha copiada') : avisa('Nenhuma senha guardada'))), pintaOlho = () => { s.type = mostrando ? 'text' : 'password'; troca(ve, mostrando ? 'cobre' : 'olho'); ve.setAttribute('aria-label', mostrando ? 'Ocultar senha' : 'Mostrar senha'); ve.title = ve.getAttribute('aria-label') };
      s.onchange = async () => { const t = s.value; if (!t) { s.value = n.cofre.senha(id) || ''; return } try { await n.cofre.guarda(id, t); avisa('Senha guardada no cofre') } catch (x) { avisa(x?.motivo === 'trancado' ? 'O cofre trancou. Abra e digite de novo.' : 'A senha não foi guardada. Tente de novo.') } };
      const ops = PASSOS.map(o => opcao(o, () => { const f = n.login(id).feito; n.alteraLogin(id, 'feito', f.includes(o) ? f.filter(x => x !== o) : [...f, o]) })), med = chave(), anda = el('span');
      no.append(el('h4', {}, v.plataforma || 'Login'), el('div', { className: 'c3 ver' }, cp('usuario', 'Arroba ou usuário', 'text', 1), cp('email', 'E-mail', 'email', 1), el('div', { className: 'cp' }, el('label', { htmlFor: s.id }, 'Senha'), el('div', { className: 'com2' }, s, ve, cs2))),
        el('details', {}, el('summary', {}, med, anda), el('div', { className: 'c3' }, cp('telefone', 'Telefone da conta', 'tel'), cp('administra', 'Quem administra?', 'text'), cp('codigo', 'Quem recebe o código?', 'text')), el('div', { className: 'op', role: 'group', 'aria-label': 'Andamento' }, ops), q.x && doisToques(bot('lk', 'Remover login'), 'Remover login e senha?', () => n.removeLogin(id).then(() => avisa('Login removido'), () => avisa('Não removeu. Tente de novo.')))));
      return { no, pinta(f) {
        const v = n.login(id); if (!v) return; cs.forEach(([i, k]) => poe(i, v[k], f)); ops.forEach((b, k) => b.setAttribute('aria-pressed', v.feito.includes(PASSOS[k]))); med.poe({ feitas: v.feito.length, total: PASSOS.length }); anda.textContent = v.feito.length ? 'Andamento: ' + v.feito.length + ' de ' + PASSOS.length : 'Andamento e contatos';
        const aberto = n.cofre.estado() === 'aberto', tem = n.cofre.tem(id); if (!aberto && mostrando) { mostrando = false; pintaOlho() }
        s.disabled = ve.disabled = cs2.disabled = !aberto; s.placeholder = aberto ? (n.cofre.ilegivel(id) ? 'Não foi possível abrir' : 'Digite a senha') : tem ? 'Guardada no cofre' : 'Abra o cofre'; poe(s, aberto ? n.cofre.senha(id) : '', !aberto);
      } };
    }
    function pintaLista() {
      const l = n.logins(), novo = l.join(); if (novo === ids) return; ids = novo; l.forEach(id => (ui[id] = ui[id] || linha(id)));
      const foco = document.activeElement, casas = [...new Set(l.map(id => n.login(id).casa || 'Outros'))]; lista.replaceChildren(...casas.map(k => el('section', { className: 'casa' }, el('h3', {}, logo(CONTAS.find(c => c.n === k), ''), k), l.filter(id => (n.login(id).casa || 'Outros') === k).map(id => ui[id].no)))); l.forEach(id => ui[id].pinta()); if (lista.contains(foco)) foco.focus({ preventScroll: true });
    }
    const ca = seletor(LG.casas, 'De qual conta?'), pf = seletor(LG.plataformas, 'Plataforma'); pf.value = LG.plataformas[1] || LG.plataformas[0];
    const add = bot('bt b2', 'Adicionar login', () => { const id = n.criaLogin(ca.value, pf.value); if (!id) return; pintaLista(); mostra(id); $(id + '-usuario')?.focus({ preventScroll: true }) });
    aoMudar = { pronto() { pintaCofre(); pintaLista() }, logins: pintaLista, cofre() { pintaCofre(); Object.values(ui).forEach(x => x.pinta()) } };
    return [topo, cofre, lista, el('section', { className: 'bloco' }, el('h2', {}, 'Outra plataforma'), el('div', { className: 'junta' }, ca, pf, add))];
  }

  // ---------- modo reunião ----------
  // Guarda só os códigos das perguntas e a posição, nunca respostas
  const sess = {
    s: guarda.le('bon-reuniao'), vivo: null,
    guardada() { const s = this.s; return s && Array.isArray(s.ids) && !s.fim && s.ids[s.i] && s.ids.every(id => n.pergunta(id)) ? s : null },
    salva() { guarda.poe('bon-reuniao', this.s) }, apaga() { this.s = null; guarda.poe('bon-reuniao', null) },
  };
  const totalFeitas = () => CONTAS.reduce((a, c) => a + n.progresso(c.id).feitas, 0), resolvida = id => n.respondida(id) || dispensada(id);
  function comeca(ids, rapida = false) {
    ids = ids || n.fila({ conta: pref.conta || undefined, prioridades: pref.pri }); if (!ids.length) return avisa('Nada em branco aqui.');
    sess.s = { conta: rapida ? GERAL.id : pref.conta, pri: pref.pri, rapida, ids, i: 0, ate: 0, antes: totalFeitas(), em: Date.now() }; sess.salva(); vai('reuniao');
  }
  function telaReuniao() {
    const p = $('palco'); if (visita()) return vai('inicio');
    const sair = () => { vai('inicio'); if (sess.guardada()) avisa('Reunião guardada. Continue quando quiser.') };
    if (!sess.guardada() && !sess.s?.fim) {
      const h = el('h2', { tabIndex: -1 }, 'O que vamos perguntar?');
      p.replaceChildren(el('div', { className: 'p-topo' }, bot('lk', [ic('fecha'), 'Sair'], () => vai('inicio')), el('span'), el('span', { className: 'st' })), el('div', { className: 'p-meio' }, el('div', { className: 'p-q heroi' }, h, preparo('Começar'))), el('div')); return h.focus();
    }
    const med = chave(), onde = el('span'), conta = el('span'), meio = el('div', { className: 'p-meio' }), pe = el('div', { className: 'p-pe' });
    const seguro = b => { b.onmousedown = e => e.preventDefault(); return b }; // não fecha o teclado do celular antes do toque
    const prox = seguro(bot('bt', 'Próxima', () => avanca())), volta = seguro(bot('bt b2', 'Voltar', () => recua()));
    const cobrar = bot('lk', 'Cobrar depois', () => { const id = atual(); abreCobrar(id, () => { if (atual() === id) avanca() }) }), nsa = seguro(bot('lk', 'Não se aplica', () => { n.marca(atual(), { tipo: 'nao-se-aplica' }); avanca() }));
    pe.append(volta, el('div', { className: 'meio' }, cobrar, nsa), prox);
    p.replaceChildren(el('div', { className: 'p-topo' }, bot('lk', [ic('fecha'), 'Sair'], sair), med, el('div', { className: 'ferramentas' }, icone('ideia', 'Anotar ideia', () => { const id = n.pergunta(atual() || sess.s.ids[0]).contaId, f = formIdeia(id, () => d.close()), d = janela('', 'Anotar ideia', el('h2', {}, 'Anotar ideia'), el('p', { className: 'sub' }, 'Fica guardada em ' + n.conta(id).n + '.'), f); f.foca() }), icone('desfaz', 'Desfazer', desfaz, { id: 'p-desfaz' })), el('div', { className: 'p-onde' }, onde, conta, el('span', { className: 'st' }))), meio, pe);
    let c = null, relogio = 0; const atual = () => sess.s.ids[sess.s.i];
    const nums = () => { med.poe({ feitas: sess.s.i + (sess.s.fim ? 1 : 0), total: sess.s.ids.length }) };
    function mostraAtual(sentido) {
      clearTimeout(relogio); const s = sess.s; if (s.fim) return fim(); const id = atual(), q = n.pergunta(id); s.ate = Math.max(s.ate || 0, s.i); sess.salva(); nums();
      onde.replaceChildren(el('span', { className: n.conta(q.contaId).img ? 'sr' : '' }, q.conta + ', '), q.secao); conta.textContent = s.i + 1 + ' de ' + s.ids.length; volta.disabled = !s.i; pe.classList.remove('hid');
      const h = el('h2', { tabIndex: -1, className: q.t.length > 60 ? 'longa' : '' }, q.t), nota = el('div'), resp = el('div', { className: 'p-resp' });
      const contexto = q.k === 'v' ? 'Encontramos isto nos perfis. Está certo?' : q.t.length < 28 && !q.t.endsWith('?') ? q.secao + ', ' + q.conta : '';
      const casas = q.vale && q.contaId === GERAL.id && !q.vale.includes(LG?.n) ? (q.vale.length === CONTAS.length - 1 ? 'A resposta vale para todas as contas.' : 'A resposta também preenche ' + junta(q.vale) + '.') : '';
      const marcada = () => { const m = n.marcaDe(id); nota.replaceChildren(...(m ? [el('p', { className: 'marcada' }, m.tipo === 'cobrar' ? textoCobrar(m) : 'Marcada como não se aplica', bot('lk', 'Tirar marca', () => n.marca(id, null)))] : porResposta(id) ? [el('p', { className: 'marcada' }, motivo(id))] : [])) };
      c = controle(q, true, limpa => { if (limpa) { clearTimeout(relogio); relogio = setTimeout(() => { if (atual() === id && !document.querySelector('dialog[open]')) avanca() }, 420) } });
      const dica = q.k === 't' ? 'Enter passa para o próximo campo.' : q.k === 'q' ? 'Enter avança, Shift + Enter quebra a linha.' : q.u || q.k === 'v' ? '' : 'Pode marcar mais de uma.';
      resp.append(c.no); meio.replaceChildren(el('div', { className: 'p-q' + (sentido < 0 ? ' volta' : '') }, logo(n.conta(q.contaId), ''), h, [contexto, casas].map(t => t && el('p', { className: 'ajuda' }, t)), nota, resp, dica && el('p', { className: 'ajuda' + (q.k === 'c' ? '' : ' dica') }, dica))); meio.scrollTop = 0; c.pinta(); marcada();
      sess.vivo = x => { if (x && x !== id) { const k = s.ids.indexOf(x); if (k >= 0) { s.i = k; s.fim = false; return mostraAtual(-1) } } c.pinta(!!x); marcada() };
      if ((q.k === 'q' || q.k === 't') && mouse()) c.foca(); else h.focus({ preventScroll: true });
    }
    function avanca() {
      clearTimeout(relogio); const s = sess.s; let i = s.i + 1; while (i < s.ids.length && (porResposta(s.ids[i]) || (i > s.ate && resolvida(s.ids[i])))) i++; // o Geral já respondeu
      if (i >= s.ids.length) { s.fim = true; sess.salva(); return fim() } s.i = i; mostraAtual(1);
    }
    function recua() { const s = sess.s; if (s.fim) { s.fim = false; return mostraAtual(-1) } let i = s.i - 1; while (i > 0 && porResposta(s.ids[i])) i--; if (i >= 0) { s.i = i; mostraAtual(-1) } }
    function fim() {
      nums(); pe.classList.add('hid'); const s = sess.s, ids = s.ids, feitas = ids.filter(id => n.respondida(id) && !n.herdado(id)), cob = n.pendencias().filter(x => ids.includes(x.id)), nao = ids.filter(dispensada), pulou = ids.filter(id => !resolvida(id) && n.marcaDe(id)?.tipo !== 'cobrar'), daqui = CONTAS.flatMap(k => k.s.flatMap(x => x.i)).filter(q => q.dp && ids.includes(q.dp.de) && !n.herdado(q.dp.de) && !ids.includes(q.id) && porResposta(q.id)).length, outras = Math.max(0, totalFeitas() - (s.antes || 0) - feitas.length - nao.filter(id => !n.respondida(id)).length - daqui), meias = pulou.some(id => faltaLinhas(id).length);
      onde.textContent = 'Fim da reunião'; conta.textContent = ''; const h = el('h2', { tabIndex: -1 }, !pulou.length && !cob.length ? 'Tudo respondido' : feitas.length ? pl(feitas.length, 'resposta anotada', 'respostas anotadas') : 'Nenhuma resposta anotada');
      const frase = [outras > 0 && 'O que veio do Geral resolveu mais ' + pl(outras, 'pergunta', 'perguntas') + ' nas outras contas.', nao.length && pl(nao.length, 'não se aplica.', 'não se aplicam.'), pulou.length && (pulou.length === 1 ? 'Ficou 1 ' + (meias ? 'incompleta.' : 'em branco.') : 'Ficaram ' + pulou.length + (meias ? ' em branco ou incompletas.' : ' em branco.'))].filter(Boolean).join(' ');
      const msgs = CONTAS.filter(k => ids.some(id => n.pergunta(id).contaId === k.id)).map(k => [k, mensagens(k.id)]).filter(x => x[1].length), acessos = el('section'), encerra = f => () => { sess.apaga(); f() }, depois = s.rapida ? n.fila({ conta: GERAL.id, prioridades: true }).filter(id => !n.pergunta(id).rp) : [];
      // Acesso que falta: sem senha no cofre e sem o primeiro acesso feito
      const pintaAcessos = () => { const f = LG ? LG.s.flatMap(x => x.i).filter(q => !n.cofre.tem(q.id) && !n.login(q.id)?.feito.includes(PASSOS[1])).length : 0; acessos.classList.toggle('hid', !f); if (acessos.dataset.f !== String(f)) { acessos.dataset.f = f; acessos.replaceChildren(el('h3', {}, f === 1 ? 'Falta 1 acesso' : 'Faltam ' + f + ' acessos'), el('p', { className: 'sub' }, 'Contas sem senha no cofre e sem o primeiro acesso feito.'), bot('bt b2', [ic('logins'), 'Abrir logins'], () => vai(LG.id))) } };
      pintaAcessos(); aoMudar.cofre = aoMudar.logins = pintaAcessos;
      meio.replaceChildren(el('div', { className: 'fim' }, h, frase && el('p', {}, frase), el('div', { className: 'copias' }, pulou.length ? bot('bt', 'Voltar às que ficaram', () => comeca(pulou, s.rapida)) : null, bot('bt' + (pulou.length ? ' b2' : ''), 'Concluir', encerra(() => vai(s.conta || 'inicio', s.conta ? { a: 'resumo' } : {})))),
        depois.length ? el('section', {}, el('h3', {}, depois.length === 1 ? 'Ficou 1 pergunta para depois' : 'Ficaram ' + depois.length + ' perguntas para depois'), el('p', { className: 'sub' }, 'Se ainda houver tempo com o dono, siga com elas agora.'), bot('bt b2', 'Seguir com as outras', () => { pref.conta = GERAL.id; pref.livre = false; comeca(depois) })) : null, acessos,
        cob.length ? el('section', {}, el('h3', {}, 'Para cobrar'), el('ul', {}, cob.map(x => el('li', {}, bot('cob', [el('span', {}, x.pergunta, el('small', {}, [x.quem, x.ate && dataBoa(x.ate), x.conta].filter(Boolean).join(' · '))), ic('vai')], () => { s.i = ids.indexOf(x.id); s.fim = false; mostraAtual(-1) }))))) : null,
        msgs.length ? el('section', {}, el('h3', {}, 'Enviar o que falta no WhatsApp'), el('ul', {}, msgs.map(([k, ms]) => el('li', {}, ms.length > 1 ? el('div', { className: 'partes' }, el('span', {}, k.n), ms.map((_, i) => bot('bt b2', [ic('copia'), 'Copiar parte ' + (i + 1)], () => copiaMsg(mensagens(k.id), i), { 'aria-label': 'Copiar parte ' + (i + 1) + ', ' + k.n }))) : bot('cob', [el('span', {}, k.n, el('small', {}, 'Copiar mensagem')), ic('copia')], () => copiaMsg(mensagens(k.id), 0)))))) : null)); meio.scrollTop = 0; h.focus({ preventScroll: true });
      sess.vivo = x => { if (x && ids.includes(x)) { s.i = ids.indexOf(x); s.fim = false; mostraAtual(-1) } };
    }
    aoMudar = { respostas: () => sess.vivo?.(), sair, tecla(e, digitando) {
      if (sess.s?.fim) { if (e.key === 'Escape') sair(); return }
      if (e.key === 'Escape') { if (digitando) document.activeElement.blur(); else sair(); return e.preventDefault() }
      if (e.key === 'Enter') { const b = e.target.closest?.('button,a,summary'); if (e.shiftKey || (b && !b.matches('.opc:not(.mais)'))) return; e.preventDefault(); if (c?.avanca?.()) return; return avanca() }
      if (!digitando && /^[0-9]$/.test(e.key) && c?.opcoes) { const b = c.opcoes[(+e.key + 9) % 10]; if (b) { e.preventDefault(); b.click() } }
    } };
    mostraAtual(1);
  }

  // ---------- busca ----------
  function abreBusca() {
    if (document.querySelector('dialog.busca')) return; const i = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'Pergunta, resposta ou conta', role: 'combobox', 'aria-label': 'Buscar', 'aria-expanded': 'true', 'aria-controls': 'achados' }), l = el('ul', { id: 'achados', role: 'listbox', 'aria-label': 'Resultados' }), nada = el('p', { className: 'vazio hid', role: 'status' });
    let itens = [], k = 0; const d = janela('busca', 'Buscar', el('div', { className: 'cx' }, ic('busca'), i, icone('fecha', 'Fechar busca', () => d.close())), l, nada);
    const escolhe = x => { if (!x) return; d.close(); vai(x.contaId, { id: x.id }) }, marca = () => { [...l.children].forEach((e, j) => e.setAttribute('aria-selected', j === k)); const e = l.children[k]; e ? i.setAttribute('aria-activedescendant', e.id) : i.removeAttribute('aria-activedescendant'); e?.scrollIntoView({ block: 'nearest' }) };
    const procura = () => {
      const t = i.value.trim(); k = 0; itens = t ? n.busca(t).map(x => ({ ...x, titulo: x.pergunta, sub: x.conta + ', ' + x.secao + (x.resposta && !visita() ? ': ' + x.resposta.replace(/\s+/g, ' ') : '') })) : [{ contaId: 'inicio', titulo: 'Início', sub: 'O que falta e o que cobrar' }, ...DADOS.map(c => ({ contaId: c.id, titulo: c.n, sub: c.d }))];
      l.replaceChildren(...itens.map((x, j) => el('li', { id: 'r' + j, role: 'option', onclick: () => escolhe(x), onmousemove: () => { if (k !== j) { k = j; marca() } } }, el('strong', {}, x.titulo), el('small', {}, x.sub)))); nada.classList.toggle('hid', !!itens.length); nada.textContent = 'Nada encontrado para “' + t + '”. Tente uma palavra só.'; marca();
    };
    i.oninput = procura; i.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (itens.length) { k = (k + (e.key === 'ArrowDown' ? 1 : itens.length - 1)) % itens.length; marca() } } else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); escolhe(itens[k]) } }; procura(); i.focus();
  }

  // ---------- eventos ----------
  document.addEventListener('keydown', e => {
    n.cofre.mexeu(); if (e.isComposing) return; const dig = digitavel(e.target), cmd = e.metaKey || e.ctrlKey;
    if (cmd && e.key.toLowerCase() === 'k') { e.preventDefault(); return abreBusca() } if (document.querySelector('dialog[open]')) return;
    if (cmd && !e.shiftKey && e.key.toLowerCase() === 'z' && !dig) { e.preventDefault(); return desfaz() }
    if (!cmd && !e.altKey) aoMudar.tecla?.(e, dig);
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.matches?.('[role=tab]')) { const t = [...document.querySelectorAll('[role=tab]')], j = t.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1); t[(j + t.length) % t.length].click() }
  });
  document.addEventListener('pointerdown', () => n.cofre.mexeu()); W.addEventListener('pagehide', () => n.cofre.tranca());
  // Com o teclado do celular aberto, a barra de baixo sai da frente
  let solta; const caixas = () => [$('app'), $('palco')];
  document.addEventListener('focusin', e => { if (!e.target.matches?.('textarea,input:not([type=date])')) return; clearTimeout(solta); if (!mouse() || innerWidth <= 640) caixas().forEach(x => x.classList.add('digita')) });
  document.addEventListener('focusout', () => { clearTimeout(solta); solta = setTimeout(() => caixas().forEach(x => x.classList.remove('digita')), 180) });
  const vv = W.visualViewport, mede = () => { const p = $('palco'); p.style.setProperty('--alt', vv.height + 'px'); p.style.top = vv.offsetTop + 'px'; const a = document.activeElement; if (digitavel(a) && p.contains(a)) a.scrollIntoView({ block: 'nearest' }) }; if (vv) { vv.addEventListener('resize', mede); vv.addEventListener('scroll', mede); mede() }
  const chegou = () => { const [v, a] = leHash(); if (v !== vista || a !== aba) vai(v, { a, historia: false }) }; W.addEventListener('hashchange', chegou); W.addEventListener('popstate', chegou);

  let eraVisita = false;
  n.ouve(e => {
    if (e.tipo === 'estado') { pintaEstado(); if (visita() !== eraVisita) { eraVisita = visita(); document.querySelectorAll('dialog').forEach(d => d.close()); vai(vista === 'reuniao' ? 'inicio' : vista, { a: aba, historia: false }) } return }
    if (e.tipo === 'respostas') { e.ids.forEach(id => ui[id]?.pinta()); aoMudar.respostas?.(e.ids) } else aoMudar[e.tipo]?.(); pintaNumeros();
  });
  montaMoldura(); const [v0, a0] = leHash(); vai(v0, { a: a0, historia: false }); pintaEstado(); n.inicia();
}
