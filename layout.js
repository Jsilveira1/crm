/* ============================ layout 2.0: casca, camadas, busca global, automações ============================
   Carregado DEPOIS de app.js e emails.js. Não muda regras de negócio: só "embrulha" funções de tela
   (irAba, abrirModal, fecharModal, modalCliente, irAbaFicha, renderAgenda, renderEmails...) para:
   - menu lateral (pc), trilho de ícones (tablet), gaveta + barra inferior (celular);
   - trilha de camadas (Relacionamento › Clientes › Cliente X › Licenças);
   - ficha do cliente como painel lateral deslizante;
   - busca global (Ctrl+K ou "/"): clientes, propostas, contatos e ações;
   - contadores no menu; seções recolhíveis na Agenda;
   - aba E-mails dividida em segmentos + painel "Automações" (liga/desliga regras, prazos). */
(() => {
  "use strict";
  const MENU = {
    agenda: ["Painel", "Agenda"], proposta: ["Vendas", "Nova proposta"], propostas: ["Vendas", "Propostas"], renovacoes: ["Vendas", "Renovações"],
    clientes: ["Relacionamento", "Clientes"], emails: ["Relacionamento", "E-mails e automações"], produtos: ["Catálogo", "Produtos"],
    descritivos: ["Catálogo", "Descritivos"], config: ["Sistema", "Configurações"],
  };
  const LS_RECOLHIDO = "ska-menu-recolhido", LS_RECENTES = "ska-recentes", LS_CARDS = "ska-cards-recolhidos";
  const lateral = $("#lateral"), body = document.body;
  let abaAtual = "agenda", fichaNome = null, fichaCliId = null;
  const ehMobile = () => matchMedia("(max-width: 767px)").matches;
  const ehTablet = () => matchMedia("(min-width: 768px) and (max-width: 1199px)").matches;
  const lsJson = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };

  /* ---------- menu lateral ---------- */
  if (localStorage.getItem(LS_RECOLHIDO) === "1") body.classList.add("recolhido");
  const fecharMenu = () => lateral.classList.remove("aberta");
  $("#btnRecolher").addEventListener("click", () => {
    if (ehTablet()) return lateral.classList.toggle("aberta");
    body.classList.toggle("recolhido");
    localStorage.setItem(LS_RECOLHIDO, body.classList.contains("recolhido") ? "1" : "0");
  });
  $("#btnMenu").addEventListener("click", () => lateral.classList.add("aberta"));
  $("#lateralFundo").addEventListener("click", fecharMenu);
  $(".lateral-rodape").addEventListener("click", () => { fecharMenu(); irAba("config"); });
  $("#navInf").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.mais) return lateral.classList.add("aberta");
    irAba(b.dataset.aba);
  });

  /* ---------- trilha de camadas ---------- */
  function rotFichaAba() {
    const b = $("#fichaAbas [data-fa].ativo"); if (!b) return "";
    const c = b.cloneNode(true); c.querySelectorAll("small").forEach(s => s.remove()); return c.textContent.trim();
  }
  function htmlMigalhas(itens) {
    return itens.map((it, i) => {
      const ult = i === itens.length - 1;
      return (i ? '<span class="sep">›</span>' : "") + (ult ? `<span class="atual">${esc(it.t)}</span>` : `<button data-mg="${i}" title="Voltar para ${esc(it.t)}">${esc(it.t)}</button>`);
    }).join("");
  }
  let itensMig = [];
  function atualizarMigalhas() {
    const [grupo, nome] = MENU[abaAtual] || ["", ""];
    itensMig = [{ t: grupo, f: () => irAba(abaAtual) }, { t: nome, f: () => { if (fichaNome) fecharModal(); } }];
    if (fichaNome) {
      itensMig.push({ t: fichaNome, f: () => irAbaFicha("resumo") });
      const fa = rotFichaAba(); if (fa && fa !== "Resumo") itensMig.push({ t: fa });
    }
    $("#migalhas").innerHTML = htmlMigalhas(itensMig);
    const gt = $("#gavetaTopo");
    if (gt) gt.innerHTML = `<button class="ico-btn" data-gv="voltar" title="Voltar (Esc)" aria-label="Voltar"><svg class="ic" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button>
      <div class="migalhas">${htmlMigalhas(itensMig.slice(1))}</div>
      <button class="ico-btn" data-gv="buscar" title="Buscar outro cliente (Ctrl+K)" aria-label="Buscar"><svg class="ic" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg></button>
      <button class="ico-btn" data-gv="fechar" title="Fechar (Esc)" aria-label="Fechar"><svg class="ic" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
    document.title = (fichaNome || nome) + " · Propostas SKA";
  }
  $("#migalhas").addEventListener("click", e => { const b = e.target.closest("[data-mg]"); if (b && itensMig[+b.dataset.mg].f) itensMig[+b.dataset.mg].f(); });
  $("#modal").addEventListener("click", e => {
    const g = e.target.closest("[data-gv]");
    if (g) {
      if (g.dataset.gv === "buscar") return abrirPaleta();
      if (g.dataset.gv === "voltar" && fichaAbaAtual() !== "resumo") return irAbaFicha("resumo");
      return fecharModal();
    }
    const m = e.target.closest("#gavetaTopo [data-mg]");
    if (m) { const it = itensMig.slice(1)[+m.dataset.mg]; if (it && it.f) it.f(); }
  });
  const fichaAbaAtual = () => { const b = $("#fichaAbas [data-fa].ativo"); return b ? b.dataset.fa : "resumo"; };

  /* ---------- embrulhos das funções de tela do app.js ---------- */
  // a ficha (gaveta) entra no histórico: o botão Voltar do celular/navegador fecha a camada em vez de sair do sistema
  let gavetaNoHistorico = false, voltandoSozinho = false, primeiraAba = true;
  window.addEventListener("popstate", () => {
    // volta disparada pelo próprio sistema ao fechar a gaveta: só corrige o endereço (#aba), não troca de tela
    if (voltandoSozinho) { voltandoSozinho = false; if (location.hash !== "#" + abaAtual) history.replaceState(null, "", "#" + abaAtual); return; }
    if ($("#modalBg").classList.contains("on")) { gavetaNoHistorico = false; fecharModal(); }
  });
  const _irAba = irAba;
  irAba = function (a) {
    if (primeiraAba && a === "agenda") { primeiraAba = false; const h = location.hash.slice(1); if (MENU[h]) a = h; } // 1ª abertura: respeita link #aba
    if (!MENU[a]) a = "agenda";
    if ($("#modalBg").classList.contains("on")) fecharModal();
    _irAba(a); abaAtual = a; body.dataset.aba = a;
    $$("#navInf [data-aba]").forEach(b => b.classList.toggle("ativo", b.dataset.aba === a));
    fecharMenu(); fecharMenuNovo(); $("#barraAcao").classList.remove("mais");
    atualizarMigalhas();
    if (location.hash !== "#" + a) history.replaceState(null, "", "#" + a);
  };
  window.irAba = irAba;

  const _abrirModal = abrirModal;
  abrirModal = function (html) { $("#modalBg").classList.remove("gaveta"); fichaNome = null; _abrirModal(html); atualizarMigalhas(); };
  const _fecharModal = fecharModal;
  fecharModal = function () {
    _fecharModal(); $("#modalBg").classList.remove("gaveta"); fichaNome = null; fichaCliId = null; atualizarMigalhas();
    if (gavetaNoHistorico) { gavetaNoHistorico = false; voltandoSozinho = true; history.back(); }
  };
  window.fecharModal = fecharModal;

  const _modalCliente = modalCliente;
  modalCliente = function (c, focar) {
    _modalCliente(c, focar);
    $("#modalBg").classList.add("gaveta");
    fichaNome = c ? (c.nome_fantasia || c.razao_social || "Cliente") : "Novo cliente";
    fichaCliId = c ? c.id : null;
    if (!gavetaNoHistorico) { history.pushState({ gaveta: 1 }, "", location.hash || "#" + abaAtual); gavetaNoHistorico = true; }
    const f = $("#fichaCli"); if (f && !$("#gavetaTopo")) f.insertAdjacentHTML("afterbegin", '<div class="gaveta-topo" id="gavetaTopo"></div>');
    if (c && c.id) { const r = lsJson(LS_RECENTES, []).filter(x => x !== c.id); r.unshift(c.id); localStorage.setItem(LS_RECENTES, JSON.stringify(r.slice(0, 6))); }
    atualizarMigalhas();
  };
  const _irAbaFicha = irAbaFicha;
  irAbaFicha = function (a) { _irAbaFicha(a); atualizarMigalhas(); const m = $("#modal"); if (m && m.scrollTop > 200) m.scrollTop = 0; };

  const _renderAgenda = renderAgenda;
  renderAgenda = function () { _renderAgenda(); posAgenda(); contadores(); };
  const _renderTudo = renderTudo;
  renderTudo = function () { _renderTudo(); contadores(); avatar(); };
  if (typeof renderEmails === "function") {
    const _renderEmails = renderEmails;
    renderEmails = function () { _renderEmails(); renderAutomacoes(); contadores(); };
  }
  if (typeof renderPendentesEmail === "function") {
    const _rpe = renderPendentesEmail;
    renderPendentesEmail = function () { _rpe(); const b = $("#emPend"); const n = b && b._todos ? b._todos.length : 0; $("#emSegN").textContent = n || ""; };
  }
  if (typeof emailDaPropostaAtual === "function") {
    const _edp = emailDaPropostaAtual;
    emailDaPropostaAtual = function () { const r = _edp.apply(this, arguments); emSecao("compor"); return r; };
  }

  /* ---------- Agenda: saudação, contagens e seções recolhíveis ---------- */
  function posAgenda() {
    const nome = String((db.config && db.config.vendedorNome) || "").trim().split(/\s+/)[0];
    const t = $("#aba-agenda .pag-tit"); if (t) t.textContent = (typeof saudacao === "function" ? saudacao() : "Olá") + (nome ? ", " + nome : "") + "!";
    const rec = lsJson(LS_CARDS, {});
    $$("#aba-agenda .ag-grade > .card").forEach(card => {
      const k = [...card.classList].find(c => c.startsWith("ag-")); const h = card.querySelector("h2");
      card.classList.add("recolhivel"); card.classList.toggle("recolhido", !!rec[k]);
      const n = card.querySelectorAll("tr[data-cli], tr[data-prop]").length;
      let s = h.querySelector(".cont-h"); if (!s) { s = document.createElement("span"); s.className = "cont-h"; h.insertBefore(s, h.querySelector("small")); }
      s.textContent = n || ""; s.style.display = n ? "" : "none";
      s.classList.toggle("urg", k === "ag-ret" && !!card.querySelector(".badge.b-vermelho"));
    });
  }
  $("#aba-agenda").addEventListener("click", e => {
    const h = e.target.closest(".ag-grade > .card > h2"); if (!h) return;
    const card = h.parentElement, k = [...card.classList].find(c => c.startsWith("ag-"));
    card.classList.toggle("recolhido");
    const rec = lsJson(LS_CARDS, {}); rec[k] = card.classList.contains("recolhido"); localStorage.setItem(LS_CARDS, JSON.stringify(rec));
  });
  // o KPI rola até a seção; se ela estiver recolhida, abre
  $("#agKpis").addEventListener("click", e => { const ir = e.target.closest("[data-ag-ir]"); if (!ir) return; const c = $("#" + ir.dataset.agIr); const card = c && c.closest(".card"); if (card && card.classList.contains("recolhido")) card.querySelector("h2").click(); }, true);

  /* ---------- contadores do menu ---------- */
  function contadores() {
    try {
      const hoje = hojeISO(), ats = db.atividades || [];
      const atras = ats.filter(a => a.proximo_data && !a.concluido && a.proximo_data < hoje).length;
      const ret = ats.filter(a => a.proximo_data && !a.concluido && a.proximo_data <= hoje).length;
      const lics = db.licencas.filter(l => !licInativa(l) && l.validade && cliPorId(l.cliente_id));
      const ren = lics.filter(l => l.validade <= addDias(hoje, 30) && l.validade >= addDias(hoje, -90)).length;
      const prop = db.propostas.filter(p => ["Enviada", "Em negociação"].includes(p.situacao)).length;
      let em = 0; try { em = typeof pendentesEmail === "function" ? pendentesEmail().length : 0; } catch { }
      const set = (k, n, urg, tit) => $$(`[data-cont="${k}"]`).forEach(el => { el.textContent = n ? (n > 99 ? "99+" : n) : ""; el.classList.toggle("urg", !!urg); el.title = tit || ""; });
      set("agenda", ret, atras > 0, `${ret} retorno(s) atrasado(s) ou para hoje`);
      set("renovacoes", ren, false, `${ren} licença(s) vencendo em 30 dias ou vencidas há até 90`);
      set("propostas", prop, false, `${prop} proposta(s) aguardando resposta`);
      set("emails", em, false, `${em} e-mail(s) sugerido(s) pelas automações`);
    } catch (e) { console.warn("contadores", e); }
  }
  function avatar() {
    const n = (db.config && db.config.vendedorNome) || (usuario && usuario.email) || "?";
    $("#avatar").textContent = n.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("") || "?";
  }

  /* ---------- menu "+ Novo" ---------- */
  const menuNovo = $("#menuNovo");
  function fecharMenuNovo() { menuNovo.classList.remove("on"); }
  $("#btnNovoRapido").addEventListener("click", e => { e.stopPropagation(); menuNovo.classList.toggle("on"); });
  document.addEventListener("click", e => { if (!e.target.closest(".novo-wrap")) fecharMenuNovo(); });
  menuNovo.addEventListener("click", e => {
    const b = e.target.closest("[data-novo]"); if (!b) return; fecharMenuNovo();
    executarAcao(b.dataset.novo);
  });
  function executarAcao(a) {
    if (a === "proposta") irAba("proposta");
    if (a === "cliente") modalCliente(null);
    if (a === "email") { irAba("emails"); emSecao("compor"); }
    if (a === "produto") { irAba("produtos"); const b = $("#btnNovoProd"); if (b) b.click(); }
    if (a === "automacoes") { irAba("emails"); emSecao("auto"); }
    if (a === "receita") { irAba("clientes"); const b = $("#btnReceitaLote"); if (b) b.click(); }
    if (a === "sair") { const b = $("#btnSair"); if (b) b.click(); }
    if (a && a.startsWith("aba:")) irAba(a.slice(4));
  }

  /* ---------- barra da proposta no celular ---------- */
  $("#btnBarraMais").addEventListener("click", () => $("#barraAcao").classList.toggle("mais"));

  /* ---------- E-mails: segmentos ---------- */
  function emSecao(s) {
    if (!$("#emSeg")) return;
    $$("#emSeg [data-seg]").forEach(b => b.classList.toggle("ativo", b.dataset.seg === s));
    $$("#aba-emails [data-sec]").forEach(c => c.style.display = c.dataset.sec === s ? "" : "none");
    if (abaAtual === "emails") window.scrollTo({ top: 0 });
  }
  window.emSecao = emSecao;
  if ($("#emSeg")) {
    emSecao("pend");
    $("#emSeg").addEventListener("click", e => { const b = e.target.closest("[data-seg]"); if (b) emSecao(b.dataset.seg); });
    // "Preparar" na lista e "Usar" nos modelos levam ao segmento "Escrever"
    document.addEventListener("click", e => { if (e.target.closest("#emPend [data-ep='preparar'], #emModelos [data-em='usar']")) emSecao("compor"); });
  }

  /* ---------- Automações (regras dos modelos de e-mail) ---------- */
  function renderAutomacoes() {
    const box = $("#emAuto"); if (!box || typeof modelosEmail !== "function") return;
    let pend = []; try { pend = pendentesEmail(); } catch { }
    box.innerHTML = `<div class="auto-grade">${modelosEmail().map(m => {
      const g = m.gatilho || { tipo: "nenhum", dias: 0 }, auto = g.tipo && g.tipo !== "nenhum", n = pend.filter(x => x.m.id === m.id).length;
      const regra = auto ? esc(GATILHOS_EMAIL[g.tipo] || g.tipo).replace(/\bN\b/, `<input type="number" min="0" data-au="dias" value="${+g.dias || 0}" aria-label="dias">`) : "";
      return `<div class="auto-card ${m.ativo === false ? "off" : ""}" data-mid="${esc(m.id)}">
        <div class="auto-cab"><span class="pill">${esc(m.categoria || "Outros")}</span>
          <label class="switch" title="${m.ativo === false ? "Desligado — clique para ligar" : "Ligado — clique para desligar"}"><input type="checkbox" data-au="ativo" ${m.ativo !== false ? "checked" : ""}><span></span></label></div>
        <b class="auto-nome">${esc(m.nome)}</b>
        <div class="auto-regra">${auto ? `<span>Sugere quando:</span> ${regra}` : '<span>Uso manual — não entra na lista "Para enviar".</span>'}</div>
        <div class="auto-regra"><span>Ao enviar:</span> retorno na agenda em <input type="number" min="0" data-au="ret" value="${+m.retornoDias || 0}" aria-label="dias para o retorno"> dia(s)${m.destino === "fixo" ? `<br><span>Para:</span> ${esc(m.para || "(definir)")}` : "<br><span>Para:</span> contato do cliente"}</div>
        <div class="auto-rod"><span class="${n ? "badge b-amarelo" : "dica"}" style="margin:0">${m.ativo === false ? "desligada" : auto ? (n ? `${n} para enviar` : "nada pendente 👍") : "manual"}</span>
          <span><button class="btn peq" data-au="ver" ${n ? "" : "disabled"}>Ver lista</button> <button class="btn peq" data-au="usar">Usar</button> <button class="btn peq" data-au="edit">Editar</button></span></div>
      </div>`;
    }).join("")}</div>`;
  }
  if ($("#emAuto")) {
    const modeloDe = el => modeloPorId(el.closest("[data-mid]").dataset.mid);
    const salvar = () => tentar(async () => { await salvarModelosEmail(); renderEmails(); toast("Automação atualizada."); });
    $("#emAuto").addEventListener("change", e => {
      const k = e.target.dataset.au; if (!k) return; const m = modeloDe(e.target); if (!m) return;
      if (k === "ativo") m.ativo = e.target.checked;
      if (k === "dias") m.gatilho = { ...(m.gatilho || {}), dias: Math.max(0, +e.target.value || 0) };
      if (k === "ret") m.retornoDias = Math.max(0, +e.target.value || 0);
      salvar();
    });
    $("#emAuto").addEventListener("click", e => {
      const b = e.target.closest("button[data-au]"); if (!b) return; const m = modeloDe(b); if (!m) return;
      if (b.dataset.au === "edit") modalModeloEmail(m, false);
      if (b.dataset.au === "usar") { prepararEmail({ modeloId: m.id }); emSecao("compor"); }
      if (b.dataset.au === "ver") { emSecao("pend"); const f = $("#emFiltro"); f.value = m.id; f.dispatchEvent(new Event("change")); }
    });
  }

  /* ---------- busca global (Ctrl+K) ---------- */
  const paleta = $("#paletaBg"), pIn = $("#paletaTxt"), pRes = $("#paletaRes");
  let pItens = [], pSel = 0;
  function abrirPaleta() { paleta.classList.add("on"); pIn.value = ""; montarPaleta(""); pIn.focus(); }
  function fecharPaleta() { paleta.classList.remove("on"); }
  window.abrirPaleta = abrirPaleta;
  const ACOES = [
    ["Nova proposta", "proposta", "abre o editor de proposta"], ["Novo cliente", "cliente", "cadastro com busca na Receita"],
    ["Escrever e-mail", "email", "a partir de um modelo"], ["Automações de e-mail", "automacoes", "ligar/desligar regras e prazos"],
    ["Novo produto", "produto", "catálogo"], ["Atualizar clientes pela Receita", "receita", "revisão antes de gravar"],
    ...Object.entries(MENU).map(([k, [g, n]]) => ["Ir para " + n, "aba:" + k, g]),
  ];
  function abrirPropostaSalva(p) {
    cur = Object.assign(novaProposta(), clone(p.dados || {})); cur.id = p.id; cur.situacao = p.situacao; cur.origem = p.origem || cur.origem;
    salvarRascunho(); irAba("proposta"); renderProposta(); toast("Proposta " + (p.numero || "") + " aberta.");
  }
  function montarPaleta(q) {
    const nq = norm(q).trim(), dq = soDig(q), itens = [];
    const ini = s => esc(String(s || "?").trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase());
    if (!nq) {
      const rec = lsJson(LS_RECENTES, []).map(cliPorId).filter(Boolean);
      rec.forEach(c => itens.push({ g: "Abertos recentemente", ic: ini(c.nome_fantasia), t: c.nome_fantasia || c.razao_social, s: [c.cnpj_cpf, [c.cidade, c.uf].filter(Boolean).join(" - ")].filter(Boolean).join(" · "), f: () => modalCliente(c) }));
      ACOES.slice(0, 6).forEach(([t, a, s]) => itens.push({ g: "Ações rápidas", ic: "↵", t, s, f: () => executarAcao(a) }));
    } else {
      const contatoCli = new Map(); for (const k of db.contatos) if (norm(k.nome + " " + (k.email || "")).includes(nq)) contatoCli.set(k.cliente_id, k);
      const cls = db.clientes.map(c => {
        const nome = norm(c.nome_fantasia), raz = norm(c.razao_social);
        let p = 0;
        if (nome.startsWith(nq)) p = 100; else if (nome.includes(nq)) p = 80; else if (raz.includes(nq)) p = 60;
        else if (dq.length >= 3 && soDig(c.cnpj_cpf).includes(dq)) p = 90; else if (String(c.codigo_crm || "") === q.trim()) p = 85;
        else if (norm([c.cidade, c.uf].join(" ")).includes(nq)) p = 20; else if (contatoCli.has(c.id)) p = 40;
        if (c.ativo === false) p -= 5;
        return { c, p };
      }).filter(x => x.p > 0).sort((a, b) => b.p - a.p || (a.c.nome_fantasia || "").localeCompare(b.c.nome_fantasia || "")).slice(0, 8);
      cls.forEach(({ c }) => { const r = resumoLicencasCliente(c.id), k = contatoCli.get(c.id);
        itens.push({ g: "Clientes", ic: ini(c.nome_fantasia), t: c.nome_fantasia || c.razao_social, s: [c.cnpj_cpf, [c.cidade, c.uf].filter(Boolean).join(" - "), k && "contato: " + k.nome].filter(Boolean).join(" · "),
          d: r.venc ? `${r.venc} vencida(s)` : r.ativas ? `${r.ativas} licença(s)` : "", f: () => modalCliente(c) }); });
      const ps = db.propostas.filter(p => norm([p.numero, p.cliente_id ? nomeCli(p.cliente_id) : (p.dados && p.dados.cliente && p.dados.cliente.empresa)].join(" ")).includes(nq)).slice(0, 6);
      ps.forEach(p => itens.push({ g: "Propostas", ic: "P", t: `${p.numero || "(sem nº)"} — ${p.cliente_id ? nomeCli(p.cliente_id) : (p.dados && p.dados.cliente && p.dados.cliente.empresa) || ""}`, s: `${p.situacao || ""} · ${dataBR(p.data)}`, d: fmtBRL(p.total), f: () => abrirPropostaSalva(p) }));
      ACOES.filter(([t, , s]) => norm(t + " " + s).includes(nq)).slice(0, 5).forEach(([t, a, s]) => itens.push({ g: "Ações", ic: "↵", t, s, f: () => executarAcao(a) }));
      if (dq.length === 14 && !cls.length) itens.push({ g: "Receita", ic: "R", t: "Cadastrar CNPJ " + fmtCNPJ(dq), s: "abre um cliente novo para buscar os dados na Receita", f: () => { modalCliente(null); const i = $("#mCnpjBusca"); if (i) { i.value = fmtCNPJ(dq); $("#mBusca").click(); } } });
    }
    pItens = itens; pSel = 0;
    let g = ""; pRes.innerHTML = itens.length ? itens.map((it, i) => (it.g !== g ? `<div class="pl-g">${esc(g = it.g)}</div>` : "") +
      `<div class="pl-it ${i === 0 ? "sel" : ""}" data-pi="${i}"><span class="pl-ic">${it.ic}</span><span class="pl-t"><b>${esc(it.t)}</b>${it.s ? `<small>${esc(it.s)}</small>` : ""}</span>${it.d ? `<span class="pl-d">${esc(it.d)}</span>` : ""}</div>`).join("")
      : `<div class="pl-vazio">Nada encontrado para “${esc(q)}”.</div>`;
  }
  function marcar(i) {
    if (!pItens.length) return; pSel = (i + pItens.length) % pItens.length;
    $$("#paletaRes .pl-it").forEach(el => el.classList.toggle("sel", +el.dataset.pi === pSel));
    const el = $(`#paletaRes [data-pi="${pSel}"]`); if (el) el.scrollIntoView({ block: "nearest" });
  }
  function escolher(i) { const it = pItens[i]; if (!it) return; fecharPaleta(); it.f(); }
  pIn.addEventListener("input", () => montarPaleta(pIn.value));
  pIn.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); marcar(pSel + 1); }
    if (e.key === "ArrowUp") { e.preventDefault(); marcar(pSel - 1); }
    if (e.key === "Enter") { e.preventDefault(); escolher(pSel); }
  });
  pRes.addEventListener("mousemove", e => { const it = e.target.closest("[data-pi]"); if (it && +it.dataset.pi !== pSel) marcar(+it.dataset.pi); });
  pRes.addEventListener("click", e => { const it = e.target.closest("[data-pi]"); if (it) escolher(+it.dataset.pi); });
  paleta.addEventListener("mousedown", e => { if (e.target === paleta) fecharPaleta(); });
  $("#btnBuscaGlobal").addEventListener("click", abrirPaleta);
  // captura: roda antes do Esc do app.js (que fecharia a ficha que está por baixo)
  window.addEventListener("keydown", e => {
    if ($("#app").style.display === "none") return;
    const digitando = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName) || (document.activeElement && document.activeElement.isContentEditable);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); e.stopImmediatePropagation(); return paleta.classList.contains("on") ? fecharPaleta() : abrirPaleta(); }
    if (e.key === "/" && !digitando && !paleta.classList.contains("on")) { e.preventDefault(); return abrirPaleta(); }
    if (e.key === "Escape") {
      if (paleta.classList.contains("on")) { e.stopImmediatePropagation(); return fecharPaleta(); }
      if (menuNovo.classList.contains("on")) { e.stopImmediatePropagation(); return fecharMenuNovo(); }
      if (lateral.classList.contains("aberta")) { e.stopImmediatePropagation(); return fecharMenu(); }
    }
  }, true);

  /* ---------- link direto para uma aba (#clientes, #renovacoes...) e botão Voltar do navegador/celular ---------- */
  window.addEventListener("hashchange", () => { const a = location.hash.slice(1); if (MENU[a] && a !== abaAtual) irAba(a); });

  /* ---------- se o app já tiver iniciado antes deste arquivo carregar ---------- */
  if ($("#app").style.display !== "none") {
    const ativa = ($(".aba.ativa") || {}).id; abaAtual = ativa ? ativa.replace("aba-", "") : "agenda";
    body.dataset.aba = abaAtual; atualizarMigalhas(); try { posAgenda(); renderAutomacoes(); } catch { } contadores(); avatar();
    // se o app já terminou de iniciar (agenda desenhada), aplica agora o link #aba; senão o embrulho de irAba aplica
    if ($("#agKpis").innerHTML.trim()) { primeiraAba = false; const h = location.hash.slice(1); if (MENU[h] && h !== abaAtual) irAba(h); }
  } else atualizarMigalhas();
})();
