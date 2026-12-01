/* ============================ aba E-mails: modelos, lista automática e composição ============================ */
// O sistema só PREPARA os e-mails (Outlook via mailto / copiar formatado). Quem envia é sempre o usuário.
// Modelos ficam em configuracoes, chave "email_modelos" ({ lista: [...] }).
const CATEGORIAS_EMAIL = ["Consulta", "Renovação", "Acompanhamento", "Prospecção", "Outros"];
const GATILHOS_EMAIL = {
  nenhum: "Manual (não entra na lista automática)",
  vence_em: "Licença vai vencer em até N dias",
  vencida: "Licença venceu há até N dias",
  proposta_enviada: "Proposta enviada há N dias ou mais, sem contato desde então",
  sem_contato: "Cliente com licença ativa sem contato há N dias",
};
const CAMPOS_EMAIL = [
  ["saudacao", "Bom dia / Boa tarde (pela hora)"], ["contato", "primeiro nome do contato"], ["contato_nome", "nome completo do contato"],
  ["nome_fantasia", "nome do cliente"], ["razao_social", "razão social"], ["cnpj", "CNPJ"], ["cidade", "cidade"], ["uf", "estado"],
  ["base", "base (Grupo SKA)"], ["negociacao", "negociação"], ["obs", "observação"],
  ["licencas", "lista dos nºs de série escolhidos"], ["validade", "validade mais próxima"], ["dias", "dias até / desde a validade"], ["meses_vencidos", "meses vencidos (regra SKA)"],
  ["proposta_numero", "nº da proposta"], ["proposta_total", "valor total"], ["proposta_data", "data da proposta"], ["proposta_validade", "validade da proposta"],
  ["tabelas", "tabelas de investimento da proposta (numa linha sozinha)"],
  ["vendedor", "seu nome"], ["vendedor_fone", "seu telefone"], ["vendedor_email", "seu e-mail"],
];
// campos que o usuário pode ajustar na tela antes de enviar (aparecem só se o modelo usa)
const CAMPOS_EDITAVEIS = [["razao_social", "Razão Social", "span2"], ["cnpj", "CNPJ"], ["base", "Base"], ["cidade", "Cidade"], ["uf", "Estado"], ["negociacao", "Negociação", "span2"], ["obs", "Obs.", "span4"]];

function modelosPadraoEmail() {
  const lc = db.emailLc || {}, se = db.emailSerasa || {}, ln = { ...LC_PADRAO.novas, ...(lc.novas || {}) }, lr = { ...LC_PADRAO.renovacao, ...(lc.renovacao || {}) };
  const assin = "\n\nAtenciosamente,\n{vendedor}\n{vendedor_fone}\n{vendedor_email}";
  const base = { cc: "", negociacoes: [], prioridade: false, comprovante: false, precisaProposta: false, soSW: true, ativo: true, gatilho: { tipo: "nenhum", dias: 0 } };
  return [
    { ...base, id: "lc_novas", sistema: true, nome: "Consulta LC – Novas licenças (New Booking)", categoria: "Consulta", destino: "fixo", para: lc.para ?? LC_PADRAO.para, cc: lc.cc ?? "",
      assunto: ln.assunto, corpo: ln.corpo, negociacoes: ln.negociacoes, prioridade: true, comprovante: true, tipoNegociacao: "novas", retornoDias: 3, proximoPasso: "Cobrar retorno da consulta LC (3DS)" },
    { ...base, id: "lc_renov", sistema: true, nome: "Consulta LC – Renovação (Renewal)", categoria: "Consulta", destino: "fixo", para: lc.para ?? LC_PADRAO.para, cc: lc.cc ?? "",
      assunto: lr.assunto, corpo: lr.corpo, negociacoes: lr.negociacoes, comprovante: true, tipoNegociacao: "renovacao", retornoDias: 3, proximoPasso: "Cobrar retorno da consulta LC (3DS)" },
    { ...base, id: "serasa", sistema: true, nome: "Consulta Serasa (financeiro)", categoria: "Consulta", destino: "fixo", para: se.para || "", cc: se.cc || "",
      assunto: se.assunto || SERASA_PADRAO.assunto, corpo: se.corpo || SERASA_PADRAO.corpo, negociacoes: [...ln.negociacoes, ...lr.negociacoes], precisaProposta: true, tipoNegociacao: "proposta", retornoDias: 2, proximoPasso: "Ver retorno da consulta Serasa" },
    { ...base, id: "renov_aviso", nome: "Renovação – aviso de vencimento", categoria: "Renovação", destino: "contato",
      assunto: "Renovação da subscription SOLIDWORKS – {nome_fantasia}",
      corpo: "{saudacao}, {contato}!\n\nTudo bem?\n\nPassando para lembrar que a subscription das licenças SOLIDWORKS da **{nome_fantasia}** vence em **{validade}**:\n\n{licencas}\n\nCom a subscription em dia vocês continuam com acesso às novas versões e ao suporte técnico da SKA, e evitam a cobrança de retroatividade depois do vencimento.\n\nPosso preparar a proposta de renovação? Se preferir, me diga o melhor horário para conversarmos." + assin,
      gatilho: { tipo: "vence_em", dias: 60 }, retornoDias: 5, proximoPasso: "Retorno do aviso de renovação" },
    { ...base, id: "renov_vencida", nome: "Renovação – licença vencida", categoria: "Renovação", destino: "contato",
      assunto: "Subscription SOLIDWORKS vencida – {nome_fantasia}",
      corpo: "{saudacao}, {contato}!\n\nA subscription das licenças SOLIDWORKS da **{nome_fantasia}** venceu em **{validade}**:\n\n{licencas}\n\nPara voltar a ter acesso às atualizações e ao suporte técnico é preciso renovar, incluindo a retroatividade dos meses em aberto — quanto antes a renovação, menor esse valor.\n\nPosso preparar a proposta de renovação para vocês?" + assin,
      gatilho: { tipo: "vencida", dias: 90 }, retornoDias: 5, proximoPasso: "Retorno da renovação vencida" },
    { ...base, id: "acomp_proposta", nome: "Acompanhamento – proposta enviada", categoria: "Acompanhamento", destino: "contato", precisaProposta: true,
      assunto: "Proposta {proposta_numero} – {nome_fantasia}",
      corpo: "{saudacao}, {contato}!\n\nConseguiu analisar a proposta **{proposta_numero}** que enviei em {proposta_data}? O investimento é de **{proposta_total}** e a proposta é válida até {proposta_validade}.\n\nFico à disposição para tirar dúvidas ou ajustar alguma condição." + assin,
      gatilho: { tipo: "proposta_enviada", dias: 5 }, soSW: false, retornoDias: 5, proximoPasso: "Retorno da proposta" },
    { ...base, id: "acomp_periodico", nome: "Acompanhamento periódico – relacionamento", categoria: "Acompanhamento", destino: "contato",
      assunto: "SKA – como estão os projetos da {nome_fantasia}?",
      corpo: "{saudacao}, {contato}!\n\nTudo bem? Faz um tempo que não conversamos e queria saber como estão os projetos aí na {nome_fantasia}.\n\nAs licenças estão atendendo bem a equipe? Se houver novos projetos, aumento de equipe ou necessidade de treinamento, conte com a SKA.\n\nSe fizer sentido, podemos marcar uma conversa rápida." + assin,
      gatilho: { tipo: "sem_contato", dias: 90 }, retornoDias: 15, proximoPasso: "Retorno do contato periódico" },
    { ...base, id: "prospeccao", nome: "Prospecção – apresentação da SKA", categoria: "Prospecção", destino: "contato", soSW: false,
      assunto: "SKA – soluções SOLIDWORKS para a {nome_fantasia}",
      corpo: "{saudacao}, {contato}!\n\nMeu nome é {vendedor}, sou consultor da SKA, revenda SOLIDWORKS / Dassault Systèmes.\n\nTrabalhamos com software de projeto 3D, simulação, gestão de dados (PDM) e treinamentos, com suporte técnico local.\n\nPodemos agendar uma conversa rápida para eu entender os projetos da {nome_fantasia} e ver como podemos ajudar?" + assin,
      retornoDias: 7, proximoPasso: "Retorno da prospecção" },
  ];
}
function modelosEmail() { if (!db.emailModelos) db.emailModelos = modelosPadraoEmail(); return db.emailModelos; }
const modeloPorId = id => modelosEmail().find(m => m.id === id);
async function salvarModelosEmail() { await gravarConfig("email_modelos", { lista: db.emailModelos }); }
const marcaModelo = m => `E-mail: ${m.nome}`;
const usaCampo = (m, k) => new RegExp("\\{" + k + "\\}").test((m.assunto || "") + "\n" + (m.corpo || ""));
const primeiroNome = n => titleCase(String(n || "").trim().split(/\s+/)[0] || "");
function linhaLicEmail(l) {
  const s = situacaoLicenca(l);
  return `• S/N ${l.numero_serie || "—"} — ${l.quantidade || 1}x ${produtoDaLicenca(l) || "licença"}${l.tipo_licenca && l.tipo_licenca !== "Nenhum" ? " (" + l.tipo_licenca + ")" : ""} — validade ${dataBR(l.validade)}${s.cod === "vencida" ? ` (vencida há ${s.meses} ${s.meses > 1 ? "meses" : "mês"})` : ""}`;
}
function contatoPadraoEmail(c, contatoId) {
  const cts = contatosDe(c.id).filter(x => x.ativo !== false);
  return cts.find(x => x.id === contatoId && x.email) || cts.find(x => x.decisor && x.email) || cts.find(x => x.email) || cts[0] || null;
}

/* ---------- lista automática ("Para enviar") ---------- */
function pendentesEmail() {
  const hoje = hojeISO(), out = [], ativs = db.atividades || [];
  const ultimo = {}; for (const a of ativs) if (!ultimo[a.cliente_id] || a.data > ultimo[a.cliente_id]) ultimo[a.cliente_id] = a.data;
  const enviado = (m, cid, desde) => ativs.some(a => a.cliente_id === cid && a.tipo === "E-mail" && String(a.descricao || "").startsWith(marcaModelo(m)) && a.data >= desde);
  for (const m of modelosEmail()) {
    const g = m.gatilho || {}, N = +g.dias || 0; if (m.ativo === false || !g.tipo || g.tipo === "nenhum") continue;
    const licOk = l => !licInativa(l) && l.validade && cliPorId(l.cliente_id) && cliPorId(l.cliente_id).ativo !== false && (!m.soSW || ehSW(l));
    if (g.tipo === "vence_em" || g.tipo === "vencida") {
      const porCli = new Map();
      for (const l of db.licencas) {
        if (!licOk(l)) continue;
        const ok = g.tipo === "vence_em" ? l.validade >= hoje && l.validade <= addDias(hoje, N) : l.validade < hoje && l.validade >= addDias(hoje, -N);
        if (ok) { if (!porCli.has(l.cliente_id)) porCli.set(l.cliente_id, []); porCli.get(l.cliente_id).push(l); }
      }
      for (const [cid, ls] of porCli) {
        const v = ls.map(l => l.validade).sort()[0], desde = g.tipo === "vence_em" ? addDias(v, -N) : v;
        if (enviado(m, cid, desde)) continue;
        out.push({ m, cliId: cid, licIds: ls.map(l => l.id), quando: v, motivo: `${ls.length} nº de série ${g.tipo === "vence_em" ? "vence" : "venceu"}${ls.length > 1 ? "m" : ""} em ${dataBR(v)} — ${situacaoLicenca(ls[0]).txt.toLowerCase()}` });
      }
    }
    if (g.tipo === "proposta_enviada") {
      for (const p of db.propostas) {
        if (!["Enviada", "Em negociação"].includes(p.situacao) || !p.cliente_id || !cliPorId(p.cliente_id) || !p.data || p.data > addDias(hoje, -N)) continue;
        if (p.validade && p.validade < addDias(hoje, -30)) continue;
        if (enviado(m, p.cliente_id, p.data) || (ultimo[p.cliente_id] && ultimo[p.cliente_id] > p.data)) continue;
        out.push({ m, cliId: p.cliente_id, propId: p.id, contatoId: p.contato_id, quando: p.data, motivo: `Proposta ${p.numero || "(sem nº)"} (${p.situacao.toLowerCase()}) de ${dataBR(p.data)} — ${fmtBRL(p.total)}` });
      }
    }
    if (g.tipo === "sem_contato" && db.atividades) {
      const comLic = new Set(db.licencas.filter(l => licOk(l) && l.validade >= hoje).map(l => l.cliente_id));
      for (const c of db.clientes) {
        if (c.ativo === false || !comLic.has(c.id) || (ultimo[c.id] && ultimo[c.id] >= addDias(hoje, -N))) continue;
        out.push({ m, cliId: c.id, quando: ultimo[c.id] || "", motivo: ultimo[c.id] ? `último contato em ${dataBR(ultimo[c.id])}` : "nenhum contato registrado" });
      }
    }
  }
  return out;
}
let emMostrarTudo = false;
function renderPendentesEmail() {
  const box = $("#emPend"); if (!box) return;
  const todos = pendentesEmail(), f = $("#emFiltro").value;
  const usados = modelosEmail().filter(m => m.ativo !== false && m.gatilho && m.gatilho.tipo !== "nenhum");
  $("#emFiltro").innerHTML = `<option value="">Todos os modelos (${todos.length})</option>` + usados.map(m => `<option value="${esc(m.id)}" ${m.id === f ? "selected" : ""}>${esc(m.nome)} (${todos.filter(x => x.m.id === m.id).length})</option>`).join("");
  const lista = todos.filter(x => !f || x.m.id === f), mostrar = emMostrarTudo ? lista : lista.slice(0, 40);
  const semAtiv = !db.atividades ? `<div class="aviso" style="display:block">A tabela de atividades não está disponível — sem ela os e-mails enviados não saem da lista.</div>` : "";
  box.innerHTML = semAtiv + (lista.length ? `<div class="rolar"><table class="lista"><tbody>${mostrar.map((x, i) => {
    const c = cliPorId(x.cliId), ct = contatoPadraoEmail(c, x.contatoId);
    return `<tr data-pi="${todos.indexOf(x)}"><td><span class="pill">${esc(x.m.categoria || "")}</span><div class="dica" style="margin:2px 0 0">${esc(x.m.nome)}</div></td>
      <td><b>${esc(c.nome_fantasia || c.razao_social)}</b> ${badgeNivel(c.nivel)} ${typeof badgeComercial === "function" && ehConcorrencia(c) ? badgeComercial(c) : ""}<div class="dica" style="margin:0">${ct ? esc(ct.nome) + (ct.email ? " · " + esc(ct.email) : ' · <span style="color:var(--erro)">sem e-mail</span>') : '<span style="color:var(--erro)">sem contato cadastrado</span>'}</div></td>
      <td>${esc(x.motivo)}</td>
      <td style="white-space:nowrap;text-align:right"><button class="btn peq pri" data-ep="preparar">Preparar</button> <button class="btn peq" data-ep="ficha">Ficha</button></td></tr>`;
  }).join("")}</tbody></table></div>${lista.length > mostrar.length ? `<div class="dica">Mostrando ${mostrar.length} de ${lista.length}. <button class="btn peq" id="emVerTudo">Mostrar todos</button></div>` : ""}`
    : `<div class="vazio">Nada pendente${f ? " para este modelo" : ""}. 👍</div>`);
  box._todos = todos;
}

/* ---------- composição ---------- */
let em = { modeloId: "lc_novas", cliId: null, receita: null, contatoId: null, licIds: [], propId: "", campos: {}, para: "", cc: "" };
const modeloAtual = () => modeloPorId(em.modeloId) || modelosEmail()[0];
function propostaDoEmail() {
  if (em.propId === "atual") {
    const total = cur.modo === "somatoria" ? totalGeral() : (cur.tabelas[0] ? calcTabela(cur.tabelas[0]).total : 0);
    return { numero: cur.numero, total, data: cur.data, validade: cur.validade, origem: cur.origem, contato_id: cur.cliente.contatoId, dados: cur };
  }
  const p = em.propId && db.propostas.find(x => x.id === em.propId); if (!p) return null;
  const d = Object.assign(novaProposta(), clone(p.dados || {})); d.numero = d.numero || p.numero;
  return { numero: p.numero || d.numero, total: p.total, data: p.data, validade: p.validade, origem: p.origem || d.origem, contato_id: p.contato_id, dados: d };
}
function negociacaoSugerida(m, c) {
  const t = m.tipoNegociacao; if (!t) return m.negociacoes && m.negociacoes[0] || "";
  if (t === "proposta") { const p = propostaDoEmail(); return sugestaoLc(c || null, p && /renova|vencid/i.test(p.origem || "") ? "renovacao" : "novas"); }
  return sugestaoLc(c || null, t);
}
// define cliente / modelo e recalcula o que é automático (contato, licenças, proposta, campos)
function prepararEmail({ modeloId, cliId, receita, licIds, propId, contatoId } = {}) {
  if (modeloId) em.modeloId = modeloId;
  const m = modeloAtual();
  if (cliId !== undefined) { em.cliId = cliId; em.receita = receita || null; }
  const c = em.cliId && cliPorId(em.cliId);
  // licenças: as informadas ou, para modelos de renovação, as vencidas/a vencer do cliente
  const ls = c ? licencasDe(c.id).filter(l => !licInativa(l) && (!m.soSW || ehSW(l))) : [];
  em.licIds = licIds || ls.filter(l => ["vencida", "avencer"].includes(situacaoLicenca(l).cod)).map(l => l.id);
  // proposta: a informada, a em edição (se é deste cliente) ou a mais recente do cliente
  if (propId !== undefined) em.propId = propId;
  else if (em.propId === "atual" && (!c || cur.cliente.id === c.id)) { /* mantém */ }
  else { const ps = c ? db.propostas.filter(p => p.cliente_id === c.id).sort((a, b) => String(b.data || "").localeCompare(String(a.data || ""))) : []; em.propId = ps[0] ? ps[0].id : (cur.cliente.id && c && cur.cliente.id === c.id ? "atual" : ""); }
  const p = propostaDoEmail();
  const ct = c ? contatoPadraoEmail(c, contatoId || (p && p.contato_id)) : null; em.contatoId = ct ? ct.id : null;
  const end = c ? enderecosDe(c.id)[0] || {} : {}, r = em.receita || {};
  em.campos = {
    razao_social: (c ? c.razao_social || c.nome_fantasia : r.razao || "").toUpperCase(), cnpj: fmtCNPJ(c ? c.cnpj_cpf || "" : r.cnpj || ""),
    cidade: titleCase(c ? c.cidade || end.cidade || "" : r.cidade || ""), uf: String(c ? c.uf || end.uf || "" : r.uf || "").toUpperCase(),
    base: (db.emailLc && db.emailLc.base) || "Grupo SKA", negociacao: negociacaoSugerida(m, c), obs: "",
  };
  em.para = m.destino === "contato" ? (ct && ct.email) || "" : m.para || ""; em.cc = m.cc || "";
  renderComporEmail();
}
function varsEmail() {
  const c = em.cliId && cliPorId(em.cliId), ct = em.contatoId && db.contatos.find(x => x.id === em.contatoId), p = propostaDoEmail();
  const lics = em.licIds.map(id => db.licencas.find(l => l.id === id)).filter(Boolean).sort((a, b) => String(a.validade || "").localeCompare(String(b.validade || "")));
  const val = lics.map(l => l.validade).filter(Boolean)[0];
  return {
    saudacao: saudacao(), contato: ct ? primeiroNome(ct.nome) : "", contato_nome: ct ? ct.nome : "",
    nome_fantasia: c ? c.nome_fantasia || c.razao_social : titleCase(em.campos.razao_social || ""), ...em.campos,
    licencas: lics.map(linhaLicEmail).join("\n"), validade: val ? dataBR(val) : "", dias: val ? String(Math.abs(difDias(val, hojeISO()))) : "",
    meses_vencidos: val && val < hojeISO() ? String(mesesVencidos(val)) : "",
    proposta_numero: p ? p.numero || "" : "", proposta_total: p ? fmtBRL(p.total) : "", proposta_data: p ? dataBR(p.data) : "", proposta_validade: p ? dataBR(p.validade) : "",
    vendedor: db.config.vendedorNome || "", vendedor_fone: db.config.vendedorFone || "", vendedor_email: db.config.vendedorEmail || "",
  };
}
function montarEmail() {
  const m = modeloAtual(), v = varsEmail();
  const limpa = t => t.replace(/\*\*\*\*/g, "").replace(/\n{3,}/g, "\n\n").replace(/\s+$/, "");
  return { m, assunto: preencherLc(m.assunto, v).replace(/\s+/g, " ").trim(), corpo: limpa(preencherLc(m.corpo, { ...v, tabelas: "{tabelas}" })) };
}
function htmlEmail(e) { const p = propostaDoEmail(); return p ? htmlCorpoComTabelas(e.corpo, p.dados) : corpoLcHtml(e.corpo.replace("{tabelas}", "")); }
function textoEmail(e) { const p = propostaDoEmail(); return corpoLcTexto(e.corpo).replace("{tabelas}", p ? textoTabelasProposta(p.dados) : ""); }

function renderComporEmail() {
  const box = $("#emDet"); if (!box) return;
  const m = modeloAtual(), c = em.cliId && cliPorId(em.cliId);
  $("#emModelo").innerHTML = CATEGORIAS_EMAIL.map(cat => { const ms = modelosEmail().filter(x => (x.categoria || "Outros") === cat && x.ativo !== false); return ms.length ? `<optgroup label="${esc(cat)}">${ms.map(x => `<option value="${esc(x.id)}" ${x.id === m.id ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</optgroup>` : ""; }).join("");
  $("#emCliente").value = c ? rotuloCliente(c) : em.receita ? em.receita.cnpj || "" : $("#emCliente").value;
  const cts = c ? contatosDe(c.id).filter(x => x.ativo !== false) : [];
  const ls = c ? licencasDe(c.id).filter(l => !licInativa(l)).sort((a, b) => String(a.validade || "").localeCompare(String(b.validade || ""))) : [];
  const ps = c ? db.propostas.filter(p => p.cliente_id === c.id).sort((a, b) => String(b.data || "").localeCompare(String(a.data || ""))) : [];
  const usaLic = usaCampo(m, "licencas") || usaCampo(m, "validade") || usaCampo(m, "meses_vencidos") || usaCampo(m, "dias");
  const usaProp = m.precisaProposta || usaCampo(m, "tabelas") || /\{proposta_/.test(m.assunto + m.corpo);
  const podeAtual = cur && cur.tabelas && cur.tabelas.some(t => t.itens.length) && (!c || !cur.cliente.id || cur.cliente.id === c.id);
  box.innerHTML = `
    ${c ? `<div class="dica" style="margin:8px 0 0"><b>${esc(c.nome_fantasia || c.razao_social)}</b>${c.codigo_crm ? " · CRM " + esc(c.codigo_crm) : ""} ${badgeNivel(c.nivel)} <button class="btn peq" id="emFicha">Ficha</button></div>`
      : em.receita ? `<div class="aviso" style="display:block;margin-top:8px">Empresa não cadastrada — dados da Receita. O e-mail não será registrado em ficha.</div>` : `<div class="dica" style="margin-top:8px">Escolha o cliente acima (ou digite um CNPJ e clique em Buscar).</div>`}
    <div class="grid g4" style="margin-top:10px">
      ${m.destino === "contato" ? `<div class="span2"><label>Contato</label><select id="emContato">${cts.length ? cts.map(x => `<option value="${esc(x.id)}" ${x.id === em.contatoId ? "selected" : ""}>${esc(x.nome)}${x.decisor ? " ★" : ""}${x.email ? " — " + esc(x.email) : " (sem e-mail)"}</option>`).join("") : `<option value="">${c ? "nenhum contato cadastrado" : "—"}</option>`}</select></div>` : ""}
      <div class="span2"><label>Para</label><input id="emPara" value="${esc(em.para)}" placeholder="${m.destino === "fixo" ? "e-mail do destinatário (fica salvo no modelo)" : "e-mail do contato"}"></div>
      <div class="span2"><label>Cc</label><input id="emCc" value="${esc(em.cc)}"></div>
      ${CAMPOS_EDITAVEIS.filter(([k]) => usaCampo(m, k)).map(([k, rot, cl]) => `<div class="${cl || ""}"><label>${rot}</label><input data-emc="${k}" value="${esc(em.campos[k] || "")}" ${k === "negociacao" ? 'list="dlEmNeg"' : ""}${k === "uf" ? ' maxlength="2"' : ""}></div>`).join("")}
      <datalist id="dlEmNeg">${(m.negociacoes || []).map(n => `<option value="${esc(n)}">`).join("")}</datalist>
    </div>
    ${usaLic && c ? `<div style="margin-top:10px"><label>Números de série no e-mail</label>${ls.length ? ls.map(l => { const s = situacaoLicenca(l); return `<label class="chk" style="display:flex;margin:2px 0"><input type="checkbox" data-eml="${l.id}" ${em.licIds.includes(l.id) ? "checked" : ""}> <code>${esc(l.numero_serie || "")}</code>&nbsp;${esc(produtoDaLicenca(l) || l.fornecedor || "")} · ${esc(l.quantidade)}x · <span class="badge ${s.cls}">${esc(s.txt)}</span></label>`; }).join("") : `<div class="dica">Nenhum nº de série ativo.</div>`}</div>` : ""}
    ${usaProp ? `<div style="margin-top:10px"><label>Proposta</label><select id="emProp"><option value="">— nenhuma —</option>${podeAtual ? `<option value="atual" ${em.propId === "atual" ? "selected" : ""}>Proposta em edição${cur.numero ? " (" + esc(cur.numero) + ")" : ""}</option>` : ""}${ps.map(p => `<option value="${p.id}" ${p.id === em.propId ? "selected" : ""}>${esc(p.numero || "sem nº")} · ${dataBR(p.data)} · ${esc(p.situacao)} · ${fmtBRL(p.total)}</option>`).join("")}</select></div>` : ""}
    <div class="card-mini" style="margin-top:12px;max-height:60vh;overflow:auto"><div class="dica" style="margin:0 0 4px" id="emCab"></div><b id="emAssunto"></b><div id="emPrev" style="margin-top:8px"></div></div>
    ${m.comprovante ? `<div class="dica" style="margin-top:8px">Seu padrão inclui o <b>Comprovante de Inscrição do CNPJ</b>: <button class="btn peq" id="emComprovante">Abrir comprovante na Receita ↗</button> — tire o print e cole abaixo do texto.</div>` : ""}
    <label class="chk" style="margin-top:10px"><input type="checkbox" id="emAtiv" ${c && db.atividades ? "checked" : "disabled"}> Registrar na ficha do cliente (atividade "E-mail"${+m.retornoDias ? `, retorno em ${+m.retornoDias} dia(s)` : ""})</label>
    <div class="linha" style="margin-top:10px;justify-content:flex-end">
      <button class="btn" id="emCopiar">Copiar e-mail</button>
      <button class="btn" id="emTexto" title="Abre o Outlook com o corpo em texto simples">Abrir no Outlook (só texto)</button>
      <button class="btn pri" id="emOutlook" title="Abre o Outlook com destinatário e assunto; o corpo formatado fica copiado — clique no corpo e Ctrl+V">Abrir no Outlook + colar formatado</button>
    </div>`;
  previaEmail();
}
function previaEmail() {
  const e = montarEmail();
  $("#emCab").innerHTML = `Para: ${esc(em.para || "—")}${em.cc ? " · Cc: " + esc(em.cc) : ""}${e.m.prioridade ? ' · <span class="badge b-vermelho">marcar Alta prioridade no Outlook</span>' : ""}`;
  $("#emAssunto").textContent = "Assunto: " + e.assunto; $("#emPrev").innerHTML = htmlEmail(e);
}
async function registrarEmail(e) {
  const c = em.cliId && cliPorId(em.cliId);
  if (!$("#emAtiv").checked || !c || !db.atividades) return;
  const n = +e.m.retornoDias || 0;
  const r = await tentar(() => gravar("atividades", { id: uuid(), cliente_id: c.id, contato_id: em.contatoId || null, data: hojeISO(), tipo: "E-mail",
    descricao: `${marcaModelo(e.m)} — Assunto: ${e.assunto}${em.campos.negociacao && usaCampo(e.m, "negociacao") ? " — " + em.campos.negociacao : ""}`,
    proximo_passo: n ? e.m.proximoPasso || "Retorno do e-mail" : null, proximo_data: n ? addDias(hojeISO(), n) : null, concluido: !n }));
  if (r) { db.atividades.push(r); try { renderAgenda(); } catch { } renderPendentesEmail(); }
}
async function prontoParaEnviar() {
  const e = montarEmail();
  if (!/@/.test(em.para)) { toast("Informe o e-mail do destinatário.", true); $("#emPara").focus(); return null; }
  if (usaCampo(e.m, "tabelas") && !propostaDoEmail()) { toast("Escolha a proposta (as tabelas de investimento vão no e-mail).", true); return null; }
  if (usaCampo(e.m, "cnpj") && soDig(em.campos.cnpj).length < 11) { toast("Preencha o CNPJ.", true); return null; }
  // destinatário fixo digitado pela 1ª vez (ex.: e-mail da Aline) fica salvo no modelo
  if (e.m.destino === "fixo" && (em.para !== e.m.para || em.cc !== (e.m.cc || "")) && confirm("Salvar estes destinatários no modelo para as próximas vezes?")) {
    e.m.para = em.para; e.m.cc = em.cc; await tentar(salvarModelosEmail);
  }
  return e;
}
function emailDaPropostaAtual() {
  irAba("emails");
  const c = cur.cliente.id && cliPorId(cur.cliente.id);
  prepararEmail({ modeloId: "serasa", cliId: c ? c.id : null, propId: "atual" });
  if (!c && soDig(cur.cliente.cnpj).length === 14) { $("#emCliente").value = cur.cliente.cnpj; buscarClienteEmail(); }
  $("#emCompor").scrollIntoView({ behavior: "smooth" });
}
async function buscarClienteEmail() {
  const txt = $("#emCliente").value.trim(); if (!txt) return;
  const d = soDig(txt);
  let cl = d.length >= 11 ? db.clientes.find(x => soDig(x.cnpj_cpf) === d) : null;
  if (!cl) cl = acharClientePorTexto(txt);
  if (cl) return prepararEmail({ cliId: cl.id });
  if (d.length !== 14) return toast("Cliente não encontrado. Digite o CNPJ com 14 dígitos para buscar na Receita.", true);
  const b = $("#emBuscar"); b.disabled = true; b.innerHTML = '<span class="spin"></span> Buscando';
  try { const r = await buscarCNPJ(d); prepararEmail({ cliId: null, receita: { razao: r.empresa, cnpj: r.cnpj, cidade: r.cidade, uf: r.uf } }); }
  catch (er) { toast(er.message, true); } finally { b.disabled = false; b.textContent = "Buscar"; }
}

/* ---------- modelos: lista e edição ---------- */
function renderModelosEmail() {
  const box = $("#emModelos"); if (!box) return;
  box.innerHTML = `<div class="rolar"><table class="lista"><thead><tr><th>Modelo</th><th>Para</th><th>Lista automática</th><th></th></tr></thead><tbody>${modelosEmail().map(m => `<tr data-mid="${esc(m.id)}" style="${m.ativo === false ? "opacity:.5" : ""}">
    <td><span class="pill">${esc(m.categoria || "Outros")}</span> <b>${esc(m.nome)}</b>${m.ativo === false ? ' <span class="badge b-cinza">desativado</span>' : ""}<div class="dica" style="margin:0">${esc(m.assunto)}</div></td>
    <td class="dica">${m.destino === "contato" ? "contato do cliente" : esc(m.para || "(definir)")}</td>
    <td class="dica">${m.gatilho && m.gatilho.tipo !== "nenhum" ? esc(GATILHOS_EMAIL[m.gatilho.tipo].replace("N", m.gatilho.dias)) : "manual"}${+m.retornoDias ? `<br>retorno em ${+m.retornoDias} dia(s)` : ""}</td>
    <td style="white-space:nowrap;text-align:right"><button class="btn peq pri" data-em="usar">Usar</button> <button class="btn peq" data-em="edit">Editar</button> <button class="btn peq" data-em="dup">Duplicar</button>${m.sistema ? "" : ' <button class="btn peq perigo" data-em="del">Excluir</button>'}</td></tr>`).join("")}</tbody></table></div>
    <div class="linha" style="margin-top:8px"><button class="btn peq" id="emRestaurar" title="Recoloca os modelos que vêm com o sistema (os seus modelos novos são mantidos)">Restaurar modelos padrão</button></div>`;
}
function modalModeloEmail(m, novo) {
  const g = m.gatilho || { tipo: "nenhum", dias: 0 };
  abrirModal(`<h3 style="margin-top:0">${novo ? "Novo modelo de e-mail" : "Editar modelo"}</h3>
    <div class="grid g4">
      <div class="span2"><label>Nome</label><input id="mdNome" value="${esc(m.nome)}"></div>
      <div><label>Categoria</label><select id="mdCat">${CATEGORIAS_EMAIL.map(c => `<option ${c === m.categoria ? "selected" : ""}>${c}</option>`).join("")}</select></div>
      <div><label>Enviar para</label><select id="mdDestino"><option value="contato" ${m.destino === "contato" ? "selected" : ""}>Contato do cliente</option><option value="fixo" ${m.destino === "fixo" ? "selected" : ""}>Endereço fixo</option></select></div>
      <div class="span2 md-fixo"><label>Para (separe com ;)</label><input id="mdPara" value="${esc(m.para || "")}"></div>
      <div class="span2"><label>Cc</label><input id="mdCc" value="${esc(m.cc || "")}"></div>
      <div class="span4"><label>Assunto</label><input id="mdAssunto" value="${esc(m.assunto)}"></div>
      <div class="span4"><label>Corpo</label><textarea id="mdCorpo" rows="14">${esc(m.corpo)}</textarea></div>
      <div class="span2"><label>Lista automática (quando sugerir)</label><select id="mdGat">${Object.entries(GATILHOS_EMAIL).map(([k, v]) => `<option value="${k}" ${k === g.tipo ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></div>
      <div><label>N (dias)</label><input id="mdDias" type="number" min="0" value="${esc(g.dias || 0)}"></div>
      <div><label>Retorno em (dias, 0 = não)</label><input id="mdRet" type="number" min="0" value="${esc(m.retornoDias || 0)}"></div>
      <div class="span2"><label>Texto do retorno na agenda</label><input id="mdProx" value="${esc(m.proximoPasso || "")}" placeholder="Retorno do e-mail"></div>
      <div class="span2"><label>Opções de negociação (uma por linha)</label><textarea id="mdNeg" rows="3">${esc((m.negociacoes || []).join("\n"))}</textarea></div>
    </div>
    <div class="linha" style="margin-top:8px">
      <label class="chk"><input type="checkbox" id="mdSW" ${m.soSW ? "checked" : ""}> Só licenças SOLIDWORKS / 3DS</label>
      <label class="chk"><input type="checkbox" id="mdProp" ${m.precisaProposta ? "checked" : ""}> Usa proposta</label>
      <label class="chk"><input type="checkbox" id="mdPrio" ${m.prioridade ? "checked" : ""}> Lembrar Alta prioridade</label>
      <label class="chk"><input type="checkbox" id="mdComp" ${m.comprovante ? "checked" : ""}> Botão do comprovante CNPJ</label>
      <label class="chk"><input type="checkbox" id="mdAtivo" ${m.ativo !== false ? "checked" : ""}> Ativo</label>
    </div>
    <details style="margin-top:8px"><summary class="dica" style="cursor:pointer">Campos que você pode usar no assunto e no corpo</summary><div class="dica">${CAMPOS_EMAIL.map(([k, d]) => `<code>{${k}}</code> ${esc(d)}`).join(" · ")}</div></details>
    <div class="rodape"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="mdSalvar">Salvar modelo</button></div>`);
  $("#modal").style.maxWidth = "900px";
  const vis = () => $$(".md-fixo").forEach(el => el.style.display = $("#mdDestino").value === "fixo" ? "" : "none"); vis(); $("#mdDestino").onchange = vis;
  $("#mdSalvar").onclick = () => tentar(async () => {
    const nome = $("#mdNome").value.trim(); if (!nome) return toast("Dê um nome ao modelo.", true);
    if (modelosEmail().some(x => x.id !== m.id && norm(x.nome) === norm(nome))) return toast("Já existe um modelo com esse nome.", true);
    Object.assign(m, { nome, categoria: $("#mdCat").value, destino: $("#mdDestino").value, para: $("#mdPara").value.trim(), cc: $("#mdCc").value.trim(),
      assunto: $("#mdAssunto").value, corpo: $("#mdCorpo").value, gatilho: { tipo: $("#mdGat").value, dias: +$("#mdDias").value || 0 },
      retornoDias: +$("#mdRet").value || 0, proximoPasso: $("#mdProx").value.trim(), negociacoes: $("#mdNeg").value.split("\n").map(x => x.trim()).filter(Boolean),
      soSW: $("#mdSW").checked, precisaProposta: $("#mdProp").checked, prioridade: $("#mdPrio").checked, comprovante: $("#mdComp").checked, ativo: $("#mdAtivo").checked });
    if (novo) modelosEmail().push(m);
    await salvarModelosEmail(); fecharModal(); renderEmails(); toast("Modelo salvo.");
  });
}

/* ---------- render / eventos da aba ---------- */
let emIniciado = false;
function renderEmails() { if (!$("#aba-emails")) return; renderPendentesEmail(); if (emIniciado) renderComporEmail(); else { emIniciado = true; prepararEmail({}); } renderModelosEmail(); }
function ligarEmails() {
  $("#emFiltro").addEventListener("change", () => { emMostrarTudo = false; renderPendentesEmail(); });
  $("#emPend").addEventListener("click", e => {
    if (e.target.id === "emVerTudo") { emMostrarTudo = true; return renderPendentesEmail(); }
    const b = e.target.closest("button[data-ep]"); if (!b) return;
    const x = $("#emPend")._todos[+b.closest("tr").dataset.pi]; if (!x) return;
    if (b.dataset.ep === "ficha") return modalCliente(cliPorId(x.cliId));
    prepararEmail({ modeloId: x.m.id, cliId: x.cliId, licIds: x.licIds, propId: x.propId, contatoId: x.contatoId });
    $("#emCompor").scrollIntoView({ behavior: "smooth" });
  });
  $("#emModelo").addEventListener("change", () => prepararEmail({ modeloId: $("#emModelo").value }));
  $("#emBuscar").addEventListener("click", buscarClienteEmail);
  $("#emCliente").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); buscarClienteEmail(); } });
  $("#emCliente").addEventListener("change", () => { const cl = acharClientePorTexto($("#emCliente").value); if (cl) prepararEmail({ cliId: cl.id }); });
  $("#emLimpar").addEventListener("click", () => { $("#emCliente").value = ""; em.propId = ""; prepararEmail({ cliId: null }); });
  const det = $("#emDet");
  det.addEventListener("input", e => {
    const k = e.target.dataset.emc; if (k) { em.campos[k] = e.target.value; return previaEmail(); }
    if (e.target.id === "emPara") { em.para = e.target.value.trim(); previaEmail(); }
    if (e.target.id === "emCc") { em.cc = e.target.value.trim(); previaEmail(); }
  });
  det.addEventListener("change", e => {
    const t = e.target;
    if (t.id === "emContato") { em.contatoId = t.value || null; const ct = db.contatos.find(x => x.id === em.contatoId); em.para = (ct && ct.email) || ""; $("#emPara").value = em.para; previaEmail(); }
    if (t.dataset.eml) { em.licIds = $$("#emDet [data-eml]:checked").map(x => x.dataset.eml); previaEmail(); }
    if (t.id === "emProp") { em.propId = t.value; const m = modeloAtual(); if (m.tipoNegociacao === "proposta") { em.campos.negociacao = negociacaoSugerida(m, em.cliId && cliPorId(em.cliId)); const i = $('#emDet [data-emc="negociacao"]'); if (i) i.value = em.campos.negociacao; } previaEmail(); }
  });
  det.addEventListener("click", async e => {
    const id = e.target.id;
    if (id === "emFicha") return modalCliente(cliPorId(em.cliId));
    if (id === "emComprovante") return abrirComprovanteCnpj(em.campos.cnpj);
    if (id === "emCopiar") { const m = montarEmail(); const ok = await copiarHtml(htmlEmail(m), textoEmail(m)); return toast(ok ? "E-mail copiado (formatado)." : "E-mail copiado como texto."); }
    if (id === "emOutlook" || id === "emTexto") {
      const m = await prontoParaEnviar(); if (!m) return;
      let ok = true;
      if (id === "emOutlook") ok = await copiarHtml(htmlEmail(m), textoEmail(m));
      location.href = mailtoLc(em.para, em.cc, m.assunto, id === "emTexto" ? textoEmail(m) : "");
      await registrarEmail(m);
      toast((id === "emTexto" ? "E-mail aberto no Outlook — revise e envie." : ok ? "Outlook aberto. Clique no corpo do e-mail e cole (Ctrl+V) — já está formatado." : "Outlook aberto. O texto foi copiado sem formatação — cole com Ctrl+V.") + (m.m.prioridade ? " Lembre de marcar Alta prioridade." : ""));
    }
  });
  $("#emNovoModelo").addEventListener("click", () => modalModeloEmail({ id: uuid(), nome: "", categoria: "Acompanhamento", destino: "contato", para: "", cc: "", assunto: "", corpo: "{saudacao}, {contato}!\n\n\n\nAtenciosamente,\n{vendedor}\n{vendedor_fone}\n{vendedor_email}", gatilho: { tipo: "nenhum", dias: 0 }, retornoDias: 5, soSW: true, ativo: true, negociacoes: [] }, true));
  $("#emModelos").addEventListener("click", e => {
    if (e.target.id === "emRestaurar") {
      if (!confirm("Recolocar os modelos padrão do sistema? Os modelos padrão que você editou voltam ao texto original; os modelos que você criou são mantidos.")) return;
      const meus = modelosEmail().filter(m => !modelosPadraoEmail().some(p => p.id === m.id));
      db.emailModelos = [...modelosPadraoEmail(), ...meus];
      return tentar(async () => { await salvarModelosEmail(); renderEmails(); toast("Modelos padrão restaurados."); });
    }
    const b = e.target.closest("button[data-em]"); if (!b) return;
    const m = modeloPorId(b.closest("tr").dataset.mid); if (!m) return;
    if (b.dataset.em === "usar") { prepararEmail({ modeloId: m.id }); $("#emCompor").scrollIntoView({ behavior: "smooth" }); }
    if (b.dataset.em === "edit") modalModeloEmail(m, false);
    if (b.dataset.em === "dup") { const n = clone(m); n.id = uuid(); n.nome = m.nome + " (cópia)"; delete n.sistema; modalModeloEmail(n, true); }
    if (b.dataset.em === "del" && confirm(`Excluir o modelo "${m.nome}"?`)) { db.emailModelos = modelosEmail().filter(x => x.id !== m.id); tentar(async () => { await salvarModelosEmail(); renderEmails(); toast("Modelo excluído."); }); }
  });
}
