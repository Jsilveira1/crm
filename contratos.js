/* ============================ contrato de 5 anos e aditivo contratual ============================
   Como no Target: na proposta há duas caixas ("Gerar contrato" / "Gerar aditivo"). Ao gerar a proposta, o sistema
   gera também o(s) documento(s) marcado(s), a partir do MODELO WORD da SKA carregado em Configurações
   (chaves configuracoes.modelo_contrato_docx / modelo_aditivo_docx). O sistema NÃO escreve cláusulas: o texto
   jurídico é sempre o do modelo; aqui só entram os dados do cliente e o escopo (itens/valores/prazo).
   Carregado ANTES do app.js (usa as funções dele só em tempo de execução). */
const DOCS_CONTRATO = {
  contrato: { chave: "modelo_contrato_docx", rotulo: "Contrato de 5 anos", arquivo: "Contrato" },
  aditivo: { chave: "modelo_aditivo_docx", rotulo: "Aditivo contratual", arquivo: "Aditivo contratual" },
};
const TAGS_CONTRATO = [
  ["razaoSocial", "razão social do cliente"], ["clienteCnpj", "CNPJ"], ["clienteEndereco", "endereço"], ["clienteCidadeUF", "cidade - UF"],
  ["contato", "contato"], ["numero", "nº da proposta"], ["dataExtenso", "data por extenso"], ["cidadeEmissao", "cidade de emissão"],
  ["prazoAnos", "prazo em anos (5)"], ["prazoExtenso", "prazo por extenso (cinco anos)"], ["dataInicio", "início da vigência"], ["dataFim", "fim da vigência"],
  ["contratoReferencia", "contrato original (aditivo)"], ["#itensContrato", "repetição dos itens: {qtd} {item} {unit} {total} … {/itensContrato}"],
  ["valorTotal", "valor total"], ["valorTotalExtenso", "valor total por extenso"], ["parcelas", "nº de parcelas"], ["valorParcela", "valor da parcela"],
  ["formaPagamento", "forma de pagamento"], ["vendedorNome", "vendedor"], ["vendedorEmail", "e-mail do vendedor"], ["vendedorFone", "telefone do vendedor"],
];

/* ---------- valor por extenso (pt-BR) ---------- */
function extensoInteiro(n) {
  const U = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
  const D = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
  const C = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
  const ate999 = x => {
    if (x === 100) return "cem";
    const c = Math.floor(x / 100), r = x % 100, p = [];
    if (c) p.push(C[c]);
    if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? " e " + U[r % 10] : ""));
    return p.join(" e ");
  };
  if (n === 0) return "zero";
  const grupos = []; while (n > 0) { grupos.push(n % 1000); n = Math.floor(n / 1000); }
  const nomes = [["", ""], ["mil", "mil"], ["milhão", "milhões"], ["bilhão", "bilhões"]];
  const partes = [];
  for (let i = grupos.length - 1; i >= 0; i--) {
    const g = grupos[i]; if (!g) continue;
    const txt = i === 1 && g === 1 ? "mil" : ate999(g) + (i ? " " + nomes[i][g > 1 ? 1 : 0] : "");
    partes.push({ txt, g });
  }
  return partes.map((p, k) => (k && k === partes.length - 1 && (p.g < 100 || p.g % 100 === 0) ? "e " : "") + p.txt).join(" ").replace(/\s+/g, " ").trim();
}
function valorExtenso(v) {
  v = Math.round((+v || 0) * 100); const r = Math.floor(v / 100), c = v % 100;
  const sr = r ? extensoInteiro(r) + (/(ão|ões)$/.test(extensoInteiro(r)) ? " de" : "") + (r === 1 ? " real" : " reais") : "";
  const sc = c ? extensoInteiro(c) + (c === 1 ? " centavo" : " centavos") : "";
  return [sr, sc].filter(Boolean).join(" e ") || "zero real";
}

/* ---------- proposta: o que entra no contrato ---------- */
const anosDoItem = it => { const p = it.prodId && db.produtos.find(x => x.id === it.prodId); return p ? anosDoProduto(p) : +((String(it.nome).match(/\b(\d+)\s*(years?|anos?)\b/i) || [])[1] || 0); };
const tabelaTemPrazo = (t, anos) => t.itens.some(it => anosDoItem(it) === anos);
function tabelasDoDocumento(tipo) {
  const com = cur.tabelas.filter(t => t.itens.length);
  if (tipo === "contrato") { const a = +cur.contratoAnos || 5, so = com.filter(t => tabelaTemPrazo(t, a)); return so.length ? so : com; }
  return com;
}
function dadosContrato(tipo) {
  const base = dadosDocumento(), c = db.config, ts = tabelasDoDocumento(tipo);
  const anos = +cur.contratoAnos || 5, ini = cur.contratoIni || cur.data || hojeISO();
  const fim = (() => { const d = new Date(ini + "T12:00:00"); d.setFullYear(d.getFullYear() + anos); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); })();
  const total = Math.round(ts.reduce((s, t) => s + calcTabela(t).total, 0) * 100) / 100;
  const n = ts.length ? calcTabela(ts[0]).n : 1;
  return {
    ...base, razaoSocial: cur.cliente.empresa, prazoAnos: String(anos), prazoExtenso: extensoInteiro(anos) + (anos > 1 ? " anos" : " ano"),
    dataInicio: dataBR(ini), dataFim: dataBR(fim), dataInicioExtenso: dataExtenso(ini), dataFimExtenso: dataExtenso(fim), contratoReferencia: cur.contratoRef || "",
    itensContrato: ts.flatMap(t => t.itens.map(it => ({ qtd: String(it.qtd ?? ""), item: it.nome, unit: fmtBRL(it.valor), total: it.cortesia ? c.textoCortesia : fmtBRL((+it.qtd || 0) * (+it.valor || 0)) }))),
    tabelasContrato: base.tabelas.filter((_, i) => ts.includes(cur.tabelas[i])),
    valorTotal: fmtBRL(total), valorTotalExtenso: valorExtenso(total), parcelas: String(n), valorParcela: fmtBRL(parcelaDe(total, n)),
  };
}

/* ---------- tela da proposta ---------- */
function renderContrato() {
  if (!$("#pContrato")) return;
  $("#pContrato").checked = !!cur.contrato; $("#pAditivo").checked = !!cur.aditivo;
  $("#pContratoIni").value = cur.contratoIni || ""; $("#pContratoAnos").value = cur.contratoAnos || 5; $("#pContratoRef").value = cur.contratoRef || "";
  dicaContrato();
}
function dicaContrato() {
  if (!$("#pContrato")) return;
  $("#pContratoCampos").style.display = cur.contrato || cur.aditivo ? "" : "none";
  $("#pContratoRefBox").style.display = cur.aditivo ? "" : "none";
  const tem5 = cur.tabelas.some(t => tabelaTemPrazo(t, +cur.contratoAnos || 5));
  const falta = Object.entries(DOCS_CONTRATO).filter(([k, d]) => cur[k] && !db[d.chave]).map(([, d]) => d.rotulo.toLowerCase());
  $("#pContratoDica").innerHTML = (tem5 && !cur.contrato && !cur.aditivo ? `<span class="badge b-amarelo">A proposta tem itens de ${+cur.contratoAnos || 5} anos</span> marque "Gerar contrato" (contrato novo) ou "Gerar aditivo" (licenças a mais num contrato que já existe).` : "")
    + (falta.length ? ` <span class="badge b-vermelho">Falta carregar o modelo do ${falta.join(" e do ")}</span> <button class="btn peq" onclick="irAba('config')">Configurações</button>` : "");
}
function ligarContrato() {
  if (!$("#pContrato")) return;
  const set = (k, v) => { cur[k] = v; salvarRascunho(); dicaContrato(); };
  $("#pContrato").addEventListener("change", e => set("contrato", e.target.checked));
  $("#pAditivo").addEventListener("change", e => set("aditivo", e.target.checked));
  $("#pContratoIni").addEventListener("change", e => set("contratoIni", e.target.value));
  $("#pContratoAnos").addEventListener("change", e => set("contratoAnos", Math.max(1, +e.target.value || 5)));
  $("#pContratoRef").addEventListener("input", e => set("contratoRef", e.target.value));
  ligarConfigContrato();
}
// chamado pelo gerarDocx depois de gerar a proposta
async function gerarDocumentosContrato() {
  const tem5 = cur.tabelas.some(t => tabelaTemPrazo(t, +cur.contratoAnos || 5));
  if (tem5 && !cur.contrato && !cur.aditivo && (db.modelo_contrato_docx || db.modelo_aditivo_docx)) {
    if (confirm(`A proposta tem itens de ${+cur.contratoAnos || 5} anos.\n\nGerar também o CONTRATO de ${+cur.contratoAnos || 5} anos?\n(Cancelar = não gerar agora; para aditivo, marque "Gerar aditivo" na seção 5.)`)) { cur.contrato = true; renderContrato(); }
  }
  for (const [tipo, d] of Object.entries(DOCS_CONTRATO)) {
    if (!cur[tipo]) continue;
    if (!db[d.chave]) { toast(`Não gerado: falta carregar o modelo do ${d.rotulo.toLowerCase()} em Configurações.`, true); continue; }
    if (tipo === "aditivo" && !cur.contratoRef && !confirm("Aditivo sem o nº/data do contrato original. Gerar mesmo assim?")) continue;
    let blob;
    try { blob = montarDocx(db[d.chave].b64, dadosContrato(tipo)); }
    catch (e) { const det = e.properties && e.properties.errors ? e.properties.errors.map(x => x.properties && x.properties.explanation).join("; ") : e.message; toast(`Erro ao montar o ${d.rotulo.toLowerCase()}: ${det}`, true); continue; }
    await salvarDocx(blob, nomeArquivo(`${d.arquivo} ${cur.numero || "sem numero"} - ${cur.cliente.empresa || "cliente"}.docx`));
  }
}

/* ---------- Configurações: modelos Word do contrato e do aditivo ---------- */
function renderConfigContrato() {
  for (const [tipo, d] of Object.entries(DOCS_CONTRATO)) {
    const el = $(`#cfgInfo-${tipo}`); if (!el) continue; const m = db[d.chave];
    el.innerHTML = m ? `<span style="color:var(--ok)">●</span> Carregado: <b>${esc(m.nome)}</b>` : `<span style="color:var(--erro)">●</span> Nenhum modelo carregado.`;
  }
  const t = $("#cfgTagsContrato"); if (t) t.innerHTML = TAGS_CONTRATO.map(([k, d]) => `<code>{${k}}</code> ${esc(d)}`).join(" · ") + ` · <span>e todos os marcadores do modelo da proposta (ex.: <code>{empresa}</code>, <code>{#tabelas}</code>).</span>`;
}
function ligarConfigContrato() {
  for (const [tipo, d] of Object.entries(DOCS_CONTRATO)) {
    const inp = $(`#cfgFile-${tipo}`); if (!inp) continue;
    $(`#cfgCarregar-${tipo}`).addEventListener("click", () => inp.click());
    $(`#cfgBaixar-${tipo}`).addEventListener("click", () => { const m = db[d.chave]; if (!m) return toast("Nenhum modelo carregado.", true); baixarBlob(new Blob([b64ToBuf(m.b64)]), m.nome); });
    inp.addEventListener("change", async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const buf = await f.arrayBuffer();
        const doc = new window.docxtemplater(new PizZip(buf), { paragraphLoop: true, linebreaks: true, nullGetter: () => "" }); doc.render(dadosContrato(tipo));
        carregando(true, "Enviando modelo...");
        const v = { nome: f.name, b64: bufToB64(buf) };
        await gravarConfig(d.chave, v); db[d.chave] = v; renderConfigContrato(); dicaContrato(); toast(`Modelo do ${d.rotulo.toLowerCase()} carregado, testado e guardado no banco.`);
      } catch (er) { const det = er.properties && er.properties.errors ? er.properties.errors.map(x => x.properties && x.properties.explanation).join("; ") : er.message; toast("Modelo com problema: " + det, true); }
      finally { carregando(false); e.target.value = ""; }
    });
  }
}
