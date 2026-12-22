// Interface clicável do Farol (Fase 2).
//
// À esquerda, a figura dinâmica: os pontos dados (vermelhos) se arrastam, e
// as construções são recalculadas. As ferramentas acrescentam linhas de
// construção à demonstração; o painel "Afirmar" monta uma afirmação clicando
// em pontos da figura e em linhas da tabela. À direita, o enunciado e a
// demonstração em duas colunas, verificada a cada mudança. O Cético procura,
// para uma linha recusada, uma posição dos pontos dados em que as hipóteses
// valem e a linha não.

import { lerPharos, comparaIds,                 } from "./nucleo/pharos.js";
import { Biblioteca, verificar,                } from "./nucleo/verificador.js";
import { executar, avaliaTexto, dist, pontosDados, intersecoesNum, circulosImplicitos,                      } from "./nucleo/figura.js";
import { lerJustificativa } from "./nucleo/justificativas.js";
import { lerConstruir } from "./nucleo/construcoes.js";
import { sugerir, insereLinha } from "./nucleo/sugestoes.js";
import { estrutura, casosDoGrupo, proximosCasos, linhaAbsurdo, simetrias } from "./nucleo/estrutura.js";
import { realcaPharos, rotulosDeLinha } from "./nucleo/realce.js";
import { completar,                } from "./nucleo/completar.js";
import { PROPOSICOES, POSICOES, CONFIG } from "./dados.js";

/** Configuração de uma montagem derivada (a Lanterna: ferramentas/web.ts
 *  --lanterna); null no Farol. */
               
                                  
                                              
                                                                                      
                                                                 
                                                                     
                                                                
                                                               
  
const CFG = CONFIG                 ;
/** Prefixo das chaves no navegador: o Farol e a Lanterna não se misturam. */
const PREF = CFG?.prefixo ?? "farol";

                                                                      

const KATEX = {
  throwOnError: false,
  macros: {
    "\\Angle": "\\widehat{#1}",
    "\\Area": "\\text{Área}\\,#1",
    "\\Ret": "\\text{Ret}(#1, #2)",
    "\\prop": "#1 : #2 = #3 : #4",
    "\\entre": "{#1}\\text{–}{#2}\\text{–}{#3}",
    "\\mesmolado": "{#1}, {#2} \\text{ do mesmo lado de } {#3}",
    "\\ladosopostos": "{#1}, {#2} \\text{ em lados opostos de } {#3}",
    "\\tangente": "{#1}\\text{ toca em }{#3}\\text{ o círculo de centro }{#2}",
    "\\tocamfora": "\\text{os círculos de centros }{#1}\\text{ e }{#2}\\text{ tocam-se por fora em }{#3}",
    "\\tocamdentro": "\\text{o círculo de centro }{#2}\\text{ toca por dentro, em }{#3}\\text{, o de centro }{#1}",
  },
};

const $ =                        (id        ) => document.getElementById(id)     ;
const esc = (s        ) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Texto com fórmulas $...$ e **negrito** do Markdown, em HTML. */
function md(s        )         {
  return s.split(/(\$[^$]+\$)/g).map((p) => {
    if (p.startsWith("$") && p.endsWith("$") && p.length > 1) return katex.renderToString(p.slice(1, -1), KATEX);
    return esc(p).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<i>$1</i>");
  }).join("");
}

// ── estado ────────────────────────────────────────────────────────────

const originais = new Map                (); // id → texto do livro
const bib = new Biblioteca();
for (const { texto, arquivo } of PROPOSICOES) {
  try { const p = lerPharos(texto, arquivo); originais.set(p.id, texto); bib.adiciona(p); } catch { /* inválida */ }
}
const ids = CFG
  ? [...CFG.grupos.flatMap((g) => g.ids).filter((i) => originais.has(i)), ...[...originais.keys()].filter((i) => !CFG.grupos.some((g) => g.ids.includes(i))).sort(comparaIds)]
  : [...originais.keys()].sort(comparaIds);
/** "Prop. I.5" para as proposições de Euclides; o próprio título para os
 *  exercícios. Na Lanterna, a numeração própria ("Fato 3", "Proposição 30"). */
const rotulo = (id        ) => (CFG ? CFG.rotulos[id] ?? "" : /^[IVX]+\.\d/.test(id) ? `Prop. ${id}` : "");
/** Como a proposição é citada: "Prop. I.32" no Farol; na Lanterna, "Prop. 11"
 *  ou o nome curto do fato ("LAL"). */
function citacao(id        )         {
  if (!CFG) return `Prop. ${id}`;
  if (CFG.nomes[id]) return CFG.nomes[id];
  const r = CFG.rotulos[id];
  return r ? r.replace(/^Proposição/, "Prop.") : `Prop. ${id}`;
}
/** A coluna das justificativas, com as citações como no livro impresso. */
const mostraJust = (j        ) => (CFG ? j.replace(/Prop\.\s*([IVX]+\.\d+[a-z]*)/g, (_, id) => citacao(id)) : j);
/** a vem antes de b na ordem de leitura (um problema citável em b). */
const antes = (a        , b        ) => (CFG ? ids.indexOf(a) < ids.indexOf(b) : comparaIds(a, b) < 0);

// proposições do usuário: guardadas no navegador, chave farol:<id> (lanterna:<id>)
const CHAVE_NOVAS = `${PREF}:novas`;
const novas           = JSON.parse(localStorage.getItem(CHAVE_NOVAS) ?? "[]");
const guardaNovas = () => localStorage.setItem(CHAVE_NOVAS, JSON.stringify(novas));
for (const id of novas) {
  try { bib.adiciona(lerPharos(localStorage.getItem(`${PREF}:${id}`) ?? "", `${id}.pharos`)); } catch { /* rascunho inválido */ }
}
const modelo = (id        ) => `proposicao ${id}
versao: 1
tipo: teorema
titulo: Nova proposição
protasis: Enuncie aqui a proposição (o texto que o leitor vê).
dado: triangulo ABC
hipotese: $AB=AC$
tese: $\\Angle{ABC}=\\Angle{ACB}$

prova
fim
`;

// começa na proposição pedida no endereço (…/#I.47) ou na primeira demonstrada
const pedida = decodeURIComponent(location.hash.slice(1));
let atual = originais.has(pedida) ? pedida : ids.find((i) => bib.get(i)?.versao === 1 && !bib.get(i)?.primitiva && !i.startsWith("Ex.")) ?? ids[0];
let fonte = "";
let prop                    = null;
let res                   = null;
let fig                = null;
let erroLeitura = "";
const posicoes = new Map            ();
let vista = { x0: 0, y0: 0, escala: 40, alt: 400 };
const realce = new Set        ();
const refsSel = new Set        ();   // linhas citadas
const hipsSel = new Set        ();       // hipóteses citadas
const obrigAbertas = new Set        ();   // linhas com a lista de obrigações aberta
const trocas                     = [];   // trocas do Análogo, escolhidas na figura
let trocaPendente = "";
const ehAnalogo = () => $                   ("regra").value === "Análogo";
/** No Análogo, as linhas clicadas delimitam o trecho (da menor à maior). */
function trechoAnalogo()                          {
  if (!refsSel.size) return null;
  return [Math.min(...refsSel), Math.max(...refsSel)];
}
/** Esquece as citações e as trocas (depois de acrescentar uma linha). */
function limpaCitacoes() {
  refsSel.clear(); hipsSel.clear(); trocas.length = 0; trocaPendente = "";
  $                  ("refs").value = "";
}
/** O campo "linhas citadas": linhas em ordem, depois as hipóteses; no
 *  Análogo, "a-b; X↔Y, …". */
function escreveRefs() {
  if (ehAnalogo()) {
    const t = trechoAnalogo();
    const tr = trocas.map(([a, b]) => `${a}↔${b}`).join(", ");
    $                  ("refs").value = [t ? (t[0] === t[1] ? `${t[0]}` : `${t[0]}-${t[1]}`) : "", tr].filter(Boolean).join("; ");
    return;
  }
  const linhas = [...refsSel].sort((a, b) => a - b).map(String);
  const hips = [...hipsSel].sort((a, b) => a - b).map((n) => `Hip. ${n}`);
  $                  ("refs").value = [...linhas, ...hips].join(", ");
}

                                                                                                                          
let ferramenta             = "mover";
                                                                                                            
let selecao        = [];
let candidatos                               = [];
let propEscolhida = "";

// ── carregar e atualizar ──────────────────────────────────────────────

function carrega(id        ) {
  atual = id;
  fonte = localStorage.getItem(`${PREF}:${id}`) ?? originais.get(id) ?? modelo(id);
  posicoes.clear();
  for (const [n, [x, y]] of Object.entries((POSICOES                                                    )[id] ?? {})) posicoes.set(n, { x, y });
  selecao = []; candidatos = []; refsSel.clear(); hipsSel.clear(); realce.clear();
  mostraDica();
  atualiza(true);
}

function atualiza(reenquadra = false) {
  erroLeitura = "";
  try {
    prop = lerPharos(fonte, `${atual}.pharos`);
    bib.adiciona(prop);
  } catch (e) { prop = null; erroLeitura = (e         ).message; }
  try { res = prop && prop.versao === 1 ? verificar(prop, bib) : null; } catch (e) { res = null; erroLeitura = (e         ).message; }
  refazFigura();
  if (reenquadra) enquadra();
  desenha();
  mostraProva();
  $                     ("fonte").value = fonte;
  realca();
  $("excluir").hidden = !novas.includes(atual);
  if (novas.includes(atual) || fonte !== originais.get(atual)) localStorage.setItem(`${PREF}:${atual}`, fonte);
  else localStorage.removeItem(`${PREF}:${atual}`);
}

function refazFigura() {
  if (!prop) { fig = null; return; }
  fig = executar(prop, bib, posicoes);
  // guarda as posições dos pontos livres (as padrão, na primeira vez)
  for (const n of fig.livres) if (!posicoes.has(n)) posicoes.set(n, fig.pts.get(n) );
}

// ── figura ────────────────────────────────────────────────────────────

const svg = $                             ("figura");
const NS = "http://www.w3.org/2000/svg";

function enquadra() {
  if (!fig) return;
  const xs           = [], ys           = [];
  for (const p of fig.pts.values()) { xs.push(p.x); ys.push(p.y); }
  for (const k of fig.circs.values()) { xs.push(k.c.x - k.r, k.c.x + k.r); ys.push(k.c.y - k.r, k.c.y + k.r); }
  if (prop) for (const ci of circulosImplicitos(prop)) {
    const c = fig.pts.get(ci.centro), q = ci.por.map((n) => fig .pts.get(n)).find(Boolean);
    if (!c || !q) continue;
    const r = dist(c, q);
    xs.push(c.x - r, c.x + r); ys.push(c.y - r, c.y + r);
  }
  if (!xs.length) { xs.push(-3, 3); ys.push(-3, 3); }
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const W = svg.clientWidth || 600, H = svg.clientHeight || 450;
  const escala = Math.min((W - 60) / Math.max(x1 - x0, 1), (H - 60) / Math.max(y1 - y0, 1));
  vista = { x0: (x0 + x1) / 2 - W / 2 / escala, y0: (y0 + y1) / 2 + H / 2 / escala, escala, alt: H };
}
const tela = (p    ) => ({ x: (p.x - vista.x0) * vista.escala, y: (vista.y0 - p.y) * vista.escala });
const mundo = (x        , y        )     => ({ x: x / vista.escala + vista.x0, y: vista.y0 - y / vista.escala });

function el(tag        , attrs                                 , pai          = svg)             {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  pai.appendChild(e);
  return e;
}

function selecionado(s     )          {
  return selecao.some((x) => JSON.stringify(x) === JSON.stringify(s));
}

function desenha() {
  svg.replaceChildren();
  if (!fig) return;
  const P = fig.pts;
  // círculos que o enunciado supõe (raios iguais, tangência, toque), sem
  // repetir os traçados nem os já desenhados: tracejados, acompanham os pontos
  const feitos                         = [...fig.circs.values()].map((k) => ({ c: k.c, r: k.r }));
  if (prop) for (const ci of circulosImplicitos(prop)) {
    const c = P.get(ci.centro), q = ci.por.map((n) => P.get(n)).find(Boolean);
    if (!c || !q) continue;
    const r = dist(c, q);
    if (r < 1e-9 || feitos.some((f) => dist(f.c, c) < 1e-6 * Math.max(1, r) && Math.abs(f.r - r) < 1e-6 * Math.max(1, r))) continue;
    feitos.push({ c, r });
    const t = tela(c);
    el("circle", { cx: t.x, cy: t.y, r: r * vista.escala, class: "circ implicito" });
  }
  for (const t of fig.tracos) {
    if (t.k === "circ") {
      const k = fig.circs.get(t.nome);
      if (!k) continue;
      const c = tela(k.c);
      const cl = ["circ", selecionado({ k: "circ", nome: t.nome }) ? "sel" : "", realce.has(t.nome) ? "realce" : ""].join(" ");
      el("circle", { cx: c.x, cy: c.y, r: k.r * vista.escala, class: cl });
    }
  }
  for (const t of fig.tracos) {
    if (t.k !== "seg") continue;
    const [a, b] = [P.get(t.a), P.get(t.b)];
    if (!a || !b) continue;
    const [p, q] = [tela(a), tela(b)];
    const sel = selecionado({ k: "reta", a: t.a, b: t.b }) || selecionado({ k: "reta", a: t.b, b: t.a });
    const cl = ["seg", t.linha === 0 ? "dado" : "", sel ? "sel" : "", realce.has(t.a) && realce.has(t.b) ? "realce" : ""].join(" ");
    el("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y, class: cl });
  }
  for (const [n, p] of P) {
    const q = tela(p);
    const livre = fig.livres.includes(n);
    el("circle", { cx: q.x, cy: q.y, r: livre ? 6 : 4, class: ["ponto", livre ? "livre" : "", selecionado({ k: "ponto", nome: n }) ? "sel" : ""].join(" "), "data-ponto": n });
    const rot = el("text", { x: q.x + 7, y: q.y - 7, class: realce.has(n) ? "realce" : "" });
    rot.textContent = n;
  }
  for (const c of candidatos) {
    const q = tela(c.p);
    const e = el("circle", { cx: q.x, cy: q.y, r: 9, class: "cand" });
    e.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); c.usa(); });
  }
  avisaHipoteses();
}

function avisaHipoteses() {
  const aviso = $("aviso");
  aviso.textContent = "";
  if (!prop || !fig) return;
  const falsas = prop.hipotese.filter((h) => avaliaTexto(h.conteudo, fig .pts) === false).map((h) => h.conteudo);
  if (falsas.length) aviso.innerHTML = `Nesta posição dos pontos, ${falsas.length > 1 ? "as hipóteses" : "a hipótese"} ${falsas.map(md).join(", ")} não ${falsas.length > 1 ? "valem" : "vale"} (a figura é só uma ilustração).`;
  else if (fig.falhas.length) aviso.textContent = `Construção (${fig.falhas[0].linha}) impossível nesta posição: ${fig.falhas[0].motivo}`;
}

// ── interação com a figura ────────────────────────────────────────────

/** O objeto da figura mais próximo do clique. */
function objetoEm(x        , y        )             {
  if (!fig) return null;
  let melhor             = null, d0 = 12;
  for (const [n, p] of fig.pts) {
    const q = tela(p);
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < d0) { d0 = d; melhor = { k: "ponto", nome: n }; }
  }
  if (melhor) return melhor;
  d0 = 8;
  for (const [nome, k] of fig.circs) {
    const c = tela(k.c);
    const d = Math.abs(Math.hypot(c.x - x, c.y - y) - k.r * vista.escala);
    if (d < d0) { d0 = d; melhor = { k: "circ", nome }; }
  }
  for (const t of fig.tracos) {
    if (t.k !== "seg") continue;
    const [a, b] = [fig.pts.get(t.a), fig.pts.get(t.b)];
    if (!a || !b) continue;
    const [p, q] = [tela(a), tela(b)];
    const L2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 || 1;
    const u = Math.max(0, Math.min(1, ((x - p.x) * (q.x - p.x) + (y - p.y) * (q.y - p.y)) / L2));
    const d = Math.hypot(p.x + u * (q.x - p.x) - x, p.y + u * (q.y - p.y) - y);
    if (d < d0) { d0 = d; melhor = { k: "reta", a: t.a, b: t.b }; }
  }
  return melhor;
}

let arrastando                = null;
svg.addEventListener("pointerdown", (ev) => {
  const r = svg.getBoundingClientRect();
  const [x, y] = [ev.clientX - r.left, ev.clientY - r.top];
  const o = objetoEm(x, y);
  if (ferramenta === "mover") {
    if (o?.k === "ponto" && fig?.livres.includes(o.nome)) { arrastando = o.nome; svg.setPointerCapture(ev.pointerId); }
    return;
  }
  if (!o) return;
  if (ferramenta === "afirmar") {
    if (o.k !== "ponto") return;
    if (!ehAnalogo()) { insereNaFormula(o.nome); return; }
    // Análogo: dois pontos clicados formam uma troca
    if (!trocaPendente) trocaPendente = o.nome;
    else if (trocaPendente !== o.nome) {
      const [a, b] = [trocaPendente, o.nome];
      const k = trocas.findIndex(([x, y]) => [x, y].includes(a) || [x, y].includes(b));
      if (k >= 0) trocas.splice(k, 1);
      trocas.push([a, b]); trocaPendente = "";
    } else trocaPendente = "";
    escreveRefs(); mostraBlocos();
    return;
  }
  clica(o);
});
svg.addEventListener("pointermove", (ev) => {
  if (!arrastando) return;
  const r = svg.getBoundingClientRect();
  posicoes.set(arrastando, mundo(ev.clientX - r.left, ev.clientY - r.top));
  refazFigura();
  desenha();
});
svg.addEventListener("pointerup", () => { arrastando = null; });

// ── ferramentas de construção ─────────────────────────────────────────

const FERRAMENTAS                                                     = [
  { id: "mover", rotulo: "Mover", dica: "Arraste os pontos dados (vermelhos); as construções acompanham." },
  { id: "segmento", rotulo: "Segmento (Post. 1)", dica: "Clique em dois pontos." },
  { id: "prolongar", rotulo: "Prolongar (Post. 2)", dica: "Clique em A e depois em B: o segmento é prolongado além de B." },
  { id: "circulo", rotulo: "Círculo (Post. 3)", dica: "Clique no centro e depois num ponto do círculo." },
  { id: "intersecao", rotulo: "Interseção", dica: "Clique em duas retas ou círculos; depois escolha o ponto (marcado em amarelo)." },
  { id: "pontoSobre", rotulo: "Ponto sobre", dica: "Clique num segmento (ou reta) para marcar um ponto qualquer sobre ele." },
  { id: "proposicao", rotulo: "Proposição…", dica: "Escolha a proposição-problema e clique nos seus dados, na ordem pedida." },
  { id: "afirmar", rotulo: "Afirmar", dica: "Monte a afirmação: clique nos pontos para escrevê-los, nas linhas da tabela para citá-las." },
];

function montaFerramentas() {
  const caixa = $("ferramentas");
  caixa.replaceChildren();
  for (const f of FERRAMENTAS) {
    const b = document.createElement("button");
    b.textContent = f.rotulo;
    b.className = ferramenta === f.id ? "ativo" : "";
    b.onclick = () => escolheFerramenta(f.id);
    caixa.appendChild(b);
  }
  if (ferramenta === "proposicao") {
    const s = document.createElement("select");
    const problemas = ids.filter((i) => bib.get(i)?.tipo === "problema" && bib.get(i)?.versao === 1 && (CFG ? antes(i, atual) || novas.includes(atual) : comparaIds(i, atual) < 0 || !rotulo(atual)));
    s.innerHTML = `<option value="">— problema —</option>` + problemas.map((i) => `<option value="${i}" ${i === propEscolhida ? "selected" : ""}>${CFG ? esc(citacao(i)) : i} ${esc(bib.get(i) .titulo)}</option>`).join("");
    s.onchange = () => { propEscolhida = s.value; selecao = []; mostraDica(); desenha(); };
    caixa.appendChild(s);
  }
}
function escolheFerramenta(f            ) {
  ferramenta = f; selecao = []; candidatos = [];
  $("afirmar").hidden = f !== "afirmar";
  montaFerramentas(); mostraDica(); desenha(); mostraBlocos();
}
function mostraDica(extra = "") {
  let d = FERRAMENTAS.find((f) => f.id === ferramenta) .dica;
  if (ferramenta === "proposicao" && propEscolhida) {
    const p = bib.get(propEscolhida) ;
    d = `${citacao(propEscolhida)}: clique em ${pontosDados(p).join(", ")} (os dados, na ordem: ${p.dado.map((x) => x.conteudo).join("; ")}).`;
  }
  $("dica").innerHTML = md(extra || d);
}

/** Nomes ainda livres para pontos novos: primeiro os pontos que o problema
 *  pede para construir e que ainda não estão na figura. */
function novosNomes(k        )           {
  const naFigura = new Set        (fig?.pts.keys() ?? []);
  const usados = new Set        (naFigura);
  for (const L of prop?.prova ?? []) if (L.tipo === "construcao") for (const n of L.conteudo.match(/[A-Z]'*/g) ?? []) usados.add(n);
  for (const h of [...(prop?.hipotese ?? []), ...(prop?.tese ?? [])]) for (const f of h.conteudo.match(/\$[^$]*\$/g) ?? []) for (const n of f.replace(/\\[a-zA-Z]+/g, "").match(/[A-Z]'*/g) ?? []) usados.add(n);
  const out           = [];
  for (const c of prop?.construir ?? []) {
    try { for (const n of lerConstruir(c.conteudo)) if (!naFigura.has(n) && out.length < k) out.push(n); } catch { /* */ }
  }
  if (out.length === k) return out;
  for (const n of out) usados.add(n);
  for (const base of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    for (const plica of ["", "'", "''"]) {
      const n = base + plica;
      if (!usados.has(n) && !out.includes(n)) { out.push(n); if (out.length === k) return out; }
    }
  }
  return out;
}
function novoCirculo()         {
  let i = 1;
  while (fig?.circs.has(`C${i}`) || fonte.includes(`circulo C${i} `)) i++;
  return `C${i}`;
}

function clica(o     ) {
  if (selecionado(o)) { selecao = selecao.filter((x) => JSON.stringify(x) !== JSON.stringify(o)); desenha(); return; }
  const pontos = () => selecao.filter((s)                                    => s.k === "ponto").map((s) => s.nome);
  switch (ferramenta) {
    case "segmento": case "prolongar": case "circulo": {
      if (o.k !== "ponto") return;
      selecao.push(o);
      const ps = pontos();
      if (ps.length < 2) break;
      const [a, b] = ps;
      if (ferramenta === "segmento") acrescentaLinha(`construcao: segmento ${a}${b} | Post. 1`);
      if (ferramenta === "prolongar") acrescentaLinha(`construcao: prolongar ${a}${b} ate ${novosNomes(1)[0]} | Post. 2`);
      if (ferramenta === "circulo") acrescentaLinha(`construcao: circulo ${novoCirculo()} centro ${a} por ${b} | Post. 3`);
      selecao = [];
      break;
    }
    case "pontoSobre": {
      if (o.k !== "reta") return;
      acrescentaLinha(`construcao: ponto ${novosNomes(1)[0]} em ${o.a}${o.b} | Diagrama`);
      break;
    }
    case "intersecao": {
      if (o.k === "ponto") return;
      selecao.push(o);
      if (selecao.length === 2) preparaIntersecao(selecao[0], selecao[1]);
      break;
    }
    case "proposicao": {
      if (!propEscolhida || o.k !== "ponto") return;
      selecao.push(o);
      const p = bib.get(propEscolhida) ;
      const precisa = pontosDados(p).length;
      if (pontos().length === precisa) {
        const saidas = p.construir.flatMap((c) => { try { return lerConstruir(c.conteudo); } catch { return []; } });
        const nomes = novosNomes(saidas.length);
        acrescentaLinha(`construcao: ${nomes.join(", ")} := ${propEscolhida}(${pontos().join(", ")}) | Prop. ${propEscolhida}`);
        selecao = [];
      }
      break;
    }
  }
  desenha();
}

/** Calcula as interseções possíveis e pede ao usuário que escolha uma. */
function preparaIntersecao(x     , y     ) {
  if (!fig || !prop) return;
  const nome = novosNomes(1)[0];
  const objTxt = (s     ) => (s.k === "circ" ? s.nome : s.k === "reta" ? s.a + s.b : "");
  const base = `ponto ${nome} em ${objTxt(x)} ∩ ${objTxt(y)}`;
  // as variantes possíveis do comando; cada uma é executada na figura atual
  const variantes           = [base];
  const nomeados = [...fig.pts.keys()];
  if (x.k === "circ" && y.k === "circ") {
    const [c1, c2] = [fig.defCirc.get(x.nome) .centro, fig.defCirc.get(y.nome) .centro];
    for (const ref of nomeados) {
      variantes.push(`${base} mesmo lado de ${c1}${c2} que ${ref}`, `${base} lado oposto de ${c1}${c2} a ${ref}`);
    }
  } else if (x.k !== y.k) {
    const r = (x.k === "reta" ? x : y)                               ;
    variantes.push(`${base} na semirreta ${r.a}${r.b}`, `${base} na semirreta ${r.b}${r.a}`, `${base} alem de ${r.a}`, `${base} alem de ${r.b}`, `${base} entre ${r.a} e ${r.b}`);
  }
  // executa cada variante e agrupa pelo ponto obtido
  const achados                             = [];
  for (const v of variantes) {
    const teste = lerPharos(insereLinha(fonte, `construcao: ${v} | Interseção`), "teste.pharos");
    let f        ;
    try { f = executar(teste, bib, posicoes); } catch { continue; }
    const p = f.pts.get(nome);
    if (!p || f.falhas.length > fig.falhas.length) continue;
    if (!achados.some((a) => dist(a.p, p) < 1e-6)) achados.push({ p, texto: v });
  }
  selecao = [];
  const objNum = (s     ) => (s.k === "circ" ? { circulo: s.nome } : { reta: [(s                               ).a, (s                               ).b]                     });
  const geometricos = intersecoesNum(fig, objNum(x), objNum(y));
  if (!geometricos.length) { mostraDica("Esses objetos não se cortam nesta figura."); desenha(); return; }
  if (geometricos.length === 1 && achados.length === 1) { acrescentaLinha(`construcao: ${achados[0].texto} | Interseção`); return; }
  candidatos = geometricos.map((g) => {
    const a = achados.find((q) => dist(q.p, g) < 1e-6);
    return { p: g, usa: () => {
      if (!a) { mostraDica("Para escolher este ponto é preciso um ponto de referência do mesmo lado (marque antes um ponto com «Ponto sobre» ou do lado desejado)."); return; }
      candidatos = []; acrescentaLinha(`construcao: ${a.texto} | Interseção`);
    } };
  });
  mostraDica("Clique no ponto de interseção desejado (círculos amarelos).");
  desenha();
}

// ── edição da fonte ───────────────────────────────────────────────────
// realce de sintaxe: um <pre> pintado por baixo da textarea transparente
function realca() {
  // uma linha por bloco, com o rótulo da calha (passo da prova, Hn) em data-n;
  // o bloco quebra como a linha da textarea, então o rótulo acompanha
  const texto = $                     ("fonte").value;
  const rot = rotulosDeLinha(texto);
  const linhas = realcaPharos(texto).split("\n").slice(0, rot.length);
  $("realce").innerHTML = linhas.map((h, i) =>
    `<div class="l${rot[i] ? (rot[i][0] === "H" ? " hip" : " passo") : ""}" data-n="${rot[i]}">${h || "\u200b"}</div>`).join("");
  sincronizaRolagem();
}
function sincronizaRolagem() {
  const t = $                     ("fonte"), r = $("realce");
  r.scrollTop = t.scrollTop; r.scrollLeft = t.scrollLeft;
  if (!$("completar").hidden) posicionaLista();
}

// autocompletar: lista de opções sob o cursor (sistema/src/completar.ts)
let opcoes                   = null;
let escolhida = 0;
function proposicoesConhecidas() {
  return [...bib.props.values()]
    .filter((p) => p.id !== atual && !p.id.startsWith("Ex.") && p.versao !== 0)
    .sort((a, b) => (CFG ? ids.indexOf(a.id) - ids.indexOf(b.id) : comparaIds(a.id, b.id)))
    .filter((p) => !CFG || antes(p.id, atual) || novas.includes(atual))
    .map((p) => ({ id: p.id, titulo: (CFG ? `${citacao(p.id).replace(/\$/g, "")} — ` : "") + p.titulo.replace(/\$\\triangle\$/g, "△").replace(/\$/g, "") }));
}
function abreLista(forcado         ) {
  const t = $                     ("fonte");
  if (t.selectionStart !== t.selectionEnd) { fechaLista(); return; }
  opcoes = completar(t.value, t.selectionStart, { proposicoes: proposicoesConhecidas(), regras: CFG?.completar }, forcado);
  if (!opcoes) { fechaLista(); return; }
  escolhida = 0;
  const ul = $("completar");
  ul.innerHTML = opcoes.opcoes.map((o, i) =>
    `<li role="option" id="opc${i}" data-i="${i}"><span>${esc(o.rotulo)}</span>${o.detalhe ? `<small>${esc(o.detalhe)}</small>` : ""}</li>`).join("");
  ul.hidden = false;
  marcaEscolhida();
  posicionaLista();
}
function fechaLista() {
  opcoes = null;
  $("completar").hidden = true;
  $("fonte").removeAttribute("aria-activedescendant");
}
function marcaEscolhida() {
  const ul = $("completar");
  ul.querySelectorAll("li").forEach((li, i) => li.setAttribute("aria-selected", String(i === escolhida)));
  ul.querySelector             (`#opc${escolhida}`)?.scrollIntoView({ block: "nearest" });
  $("fonte").setAttribute("aria-activedescendant", `opc${escolhida}`);
}
/** Coordenadas do cursor: o #espelho repete o texto até ele. */
function posicionaLista() {
  const t = $                     ("fonte"), esp = $("espelho"), ul = $("completar");
  esp.textContent = t.value.slice(0, opcoes ? opcoes.inicio : t.selectionStart);
  const marca = document.createElement("span");
  marca.textContent = "\u200b";
  esp.appendChild(marca);
  const area = t.parentElement ;
  const y = marca.offsetTop - t.scrollTop + marca.offsetHeight + 2;
  const x = Math.min(marca.offsetLeft - t.scrollLeft, area.clientWidth - ul.offsetWidth - 4);
  // sem espaço embaixo: abre para cima
  const cima = y + ul.offsetHeight > area.clientHeight && y - marca.offsetHeight - ul.offsetHeight - 4 > 0;
  ul.style.top = `${cima ? y - marca.offsetHeight - ul.offsetHeight - 4 : y}px`;
  ul.style.left = `${Math.max(x, 0)}px`;
}
function aceitaOpcao(i = escolhida) {
  if (!opcoes) return;
  const o = opcoes.opcoes[i], t = $                     ("fonte");
  const { inicio, fim } = opcoes;
  fechaLista();
  t.focus();
  t.setSelectionRange(inicio, fim);
  // insertText preserva o desfazer (Ctrl+Z) do navegador
  if (!document.execCommand("insertText", false, o.insere)) t.setRangeText(o.insere, inicio, fim, "end");
  const k = inicio + (o.cursor ?? o.insere.length);
  t.setSelectionRange(k, k);
  t.dispatchEvent(new Event("input"));
}
function teclaNoEditor(ev               ) {
  if (ev.key === " " && ev.ctrlKey) { ev.preventDefault(); abreLista(true); return; }
  if (!opcoes) return;
  const n = opcoes.opcoes.length;
  if (ev.key === "ArrowDown") { escolhida = (escolhida + 1) % n; marcaEscolhida(); }
  else if (ev.key === "ArrowUp") { escolhida = (escolhida - 1 + n) % n; marcaEscolhida(); }
  else if (ev.key === "PageDown") { escolhida = Math.min(escolhida + 8, n - 1); marcaEscolhida(); }
  else if (ev.key === "PageUp") { escolhida = Math.max(escolhida - 8, 0); marcaEscolhida(); }
  else if (ev.key === "Enter" || ev.key === "Tab") aceitaOpcao();
  else if (ev.key === "Escape") fechaLista();
  else return;
  ev.preventDefault();
}

// temas da interface: variáveis CSS em <html data-tema> (estilo.css)
function aplicaTema(tema        ) {
  document.documentElement.dataset.tema = tema;
  $                   ("tema").value = tema;
  localStorage.setItem("farol:tema", tema);
  localStorage.removeItem("farol:tema-editor");
}

function acrescentaLinha(linha        ) {
  fonte = insereLinha(fonte, linha);
  selecao = []; candidatos = [];
  mostraDica();
  atualiza();
}
function desfazer() {
  const i = fonte.search(/^prova\s*$/m);
  if (i < 0) return;
  const j = i + fonte.slice(i).search(/^fim\s*$/m);
  const corpo = fonte.slice(i, j).replace(/\n$/, "").split("\n");
  // remove a última linha da prova (com as linhas recuadas que a continuam)
  let k = corpo.length - 1;
  while (k > 0 && /^\s/.test(corpo[k])) k--;
  if (k === 0) return;
  fonte = fonte.slice(0, i) + corpo.slice(0, k).join("\n") + "\n" + fonte.slice(j);
  atualiza();
}

// ── afirmar ───────────────────────────────────────────────────────────

const REGRAS = ["Diagrama", "NC 1", "NC 2", "NC 3", "NC 5", "Grandezas", "Medida", "Conta", "Def. 15", "LAL", "LLL", "Corresp.", "Post. 4", "Post. 5", "Def. 22", "T-Quad", "Def. II.1", "T-Ret", "Contradição", "Absurdo", "Casos", "Análogo"];
const TECLAS                     = [["=", "="], ["<", "\\lt "], ["≤", "\\leq "], ["≠", "\\neq "], ["+", "+"], ["∠", "\\Angle{"], ["Área", "\\Area{"], ["Ret", "\\Ret{"], ["}", "}"], ["⊥ (reto)", "\\perp"], ["2⊥", "2\\perp"], ["△", "\\triangle "], ["∥", "\\parallel "], ["∦", "\\nparallel "], ["∈", "\\in "], ["∉", "\\notin "], ["entre", "\\entre{"], ["mesmo lado", "\\mesmolado{"], ["lados opostos", "\\ladosopostos{"], ["contradição", "\\bot"]];

function montaAfirmar() {
  const regra = $                   ("regra");
  const teoremas = ids.filter((i) => bib.get(i)?.versao === 1);
  regra.innerHTML = (CFG?.regras ?? REGRAS).map((r) => `<option>${r}</option>`).join("")
    + teoremas.map((i) => `<option value="Prop. ${i}">${CFG ? `${esc(citacao(i).replace(/\$/g, ""))} (${i})` : `Prop. ${i}`}</option>`).join("");
  const teclas = $("teclas");
  for (const [rot, ins] of TECLAS) {
    const b = document.createElement("button");
    b.textContent = rot;
    b.onclick = () => insereNaFormula(ins);
    teclas.appendChild(b);
  }
  const f = $                  ("formula");
  f.oninput = previa;
  $("sugerir").onclick = () => {
    const lista = $("sugestoes");
    if (!fig) return;
    lista.innerHTML = "<i>procurando…</i>";
    setTimeout(() => {
      const refs = $                  ("refs").value.trim();
      // pontos em foco: os escritos no campo de fórmula (clicados na figura)
      const foco = [...new Set(($                  ("formula").value.replace(/\\[a-zA-Z]+/g, "").match(/[A-Z]'*/g) ?? []))];
      const achadas = sugerir(fonte, regra.value, refs, fig , bib, 8, foco);
      lista.innerHTML = "";
      if (!achadas.length) { lista.innerHTML = `<i>nenhuma conclusão encontrada para ${esc(regra.value)}${refs ? ` (${esc(refs)})` : ""}: confira as linhas citadas</i>`; return; }
      for (const f of achadas) {
        const b = document.createElement("button");
        b.innerHTML = katex.renderToString(f, KATEX);
        b.title = "acrescentar esta afirmação";
        b.onclick = () => {
          acrescentaLinha(`afirmacao: $${f}$ | ${regra.value}${refs ? ` (${refs})` : ""}`);
          limpaCitacoes(); lista.innerHTML = ""; mostraProva();
        };
        lista.appendChild(b);
      }
    }, 10);
  };
  $("acrescentar").onclick = () => {
    const formula = f.value.trim();
    if (!formula) return;
    const tipo = $                   ("tipoLinha").value;
    const refs = $                  ("refs").value.trim();
    acrescentaLinha(`${tipo}: $${formula}$ | ${regra.value}${refs ? ` (${refs})` : ""}`);
    f.value = ""; limpaCitacoes(); previa(); mostraProva();
  };
  f.addEventListener("input", mostraBlocos);
  regra.onchange = () => { escreveRefs(); $("sugestoes").innerHTML = ""; mostraProva(); };
}

// ── casos, absurdo e Análogo por cliques ──────────────────────────────

/** Acrescenta uma linha montada pelos botões de blocos e limpa o painel. */
function acrescentaBloco(linha        ) {
  acrescentaLinha(linha);
  $                  ("formula").value = ""; previa();
  limpaCitacoes(); $("sugestoes").innerHTML = ""; mostraProva();
}
/** Escolhe a regra e as citações e pede as sugestões (para encerrar um bloco). */
function sugereCom(regraTexto        , refs        ) {
  $                   ("regra").value = regraTexto;
  limpaCitacoes();
  $                  ("refs").value = refs;
  $("sugerir").click();
}
const botao = (html        , titulo        , acao            , classe = "") => {
  const b = document.createElement("button");
  b.innerHTML = html; b.title = titulo; b.onclick = acao;
  if (classe) b.className = classe;
  return b;
};
const tex = (f        ) => katex.renderToString(f, KATEX);

/** O painel de blocos: abrir casos ou uma suposição com a fórmula do campo;
 *  seguir para o próximo caso ou encerrar o bloco aberto; no Análogo, o
 *  trecho e as trocas. */
function mostraBlocos() {
  const caixa = $("blocos");
  caixa.replaceChildren();
  if (!prop || ferramenta !== "afirmar") return;
  const formula = $                  ("formula").value.trim();
  const linha = (rot        ) => { const d = document.createElement("div"); d.className = "linha"; d.innerHTML = `<span class="rot">${rot}</span>`; caixa.appendChild(d); return d; };

  if (ehAnalogo()) {
    const d = linha("Análogo");
    const t = trechoAnalogo();
    const info = document.createElement("span");
    info.innerHTML = `${t ? `trecho (${t[0]})–(${t[1]})` : "clique na primeira e na última linha do trecho"} · ${
      trocas.length ? `trocar ${trocas.map(([a, b]) => `${a}↔${b}`).join(", ")}` : "clique em dois pontos da figura para trocá-los"}${trocaPendente ? ` · ${trocaPendente}↔?` : ""}`;
    d.appendChild(info);
    // a altura do painel não muda com as escolhas (a figura não se mexe sob o cursor)
    const e = linha("trocas");
    const lim = botao("limpar", "esquecer as trocas escolhidas", () => { trocas.length = 0; trocaPendente = ""; escreveRefs(); mostraBlocos(); });
    lim.disabled = !trocas.length && !trocaPendente;
    e.appendChild(lim);
    const sims = simetrias(prop);
    if (sims.length) e.insertAdjacentHTML("beforeend", `<span title="trocas de pontos que levam as hipóteses nelas mesmas">simetrias das hipóteses:</span>`);
    for (const sm of sims) e.appendChild(botao(sm, "usar esta troca", () => {
      trocas.length = 0; trocaPendente = "";
      for (const par of sm.split(", ")) { const [a, b] = par.split("↔"); trocas.push([a, b]); }
      escreveRefs(); mostraBlocos();
    }));
  }

  const abrir = linha("abrir");
  const semFormula = "escreva primeiro a fórmula no campo acima";
  const bc = botao("Casos", formula ? `abrir um grupo de casos com o caso $${formula}$` : semFormula, () => acrescentaBloco(`caso: $${formula}$ | Casos`));
  const bs = botao("Suposição (absurdo)", formula ? `supor $${formula}$ para chegar a um absurdo` : semFormula, () => acrescentaBloco(`suposicao: $${formula}$ | Absurdo`));
  bc.disabled = bs.disabled = !formula;
  abrir.append(bc, bs);

  const { abertos } = estrutura(prop.prova);
  const topo = abertos[abertos.length - 1];
  if (!topo) return;
  if (topo.tipo === "caso") {
    const g = topo.grupo ;
    const casos = casosDoGrupo(prop.prova, g);
    const d = linha(`casos de (${g})`);
    const prox = proximosCasos(casos.map((n) => prop .prova[n - 1].conteudo), fig ?? undefined);
    for (const c of prox) d.appendChild(botao(`próximo caso: ${tex(c)}`, "encerra o caso atual e abre este", () => acrescentaBloco(`caso: $${c}$ | Casos (${g})`)));
    d.appendChild(botao("encerrar os casos…", `concluir o que vale em todos os casos: Casos (${g})`, () => sugereCom("Casos", String(g)), "primario-leve"));
  } else {
    const n = topo.inicio;
    const d = linha(`suposição (${n})`);
    const m = linhaAbsurdo(prop.prova, n);
    if (m) d.appendChild(botao("concluir por absurdo…", `a negação da suposição (${n}), pelo absurdo da linha (${m})`, () => sugereCom("Absurdo", `${n}, ${m}`), "primario-leve"));
    else d.insertAdjacentHTML("beforeend", `<span>chegue a uma contradição (afirmação <code>\\bot</code>, regra Contradição) para concluir a negação</span>`);
  }
}
function insereNaFormula(s        ) {
  const f = $                  ("formula");
  const [i, j] = [f.selectionStart ?? f.value.length, f.selectionEnd ?? f.value.length];
  f.value = f.value.slice(0, i) + s + f.value.slice(j);
  f.focus();
  f.setSelectionRange(i + s.length, i + s.length);
  previa();
}
function previa() {
  const v = $                  ("formula").value;
  $("previa").innerHTML = v ? katex.renderToString(v, KATEX) : "";
}

// ── enunciado e tabela ────────────────────────────────────────────────

function mostraProva() {
  const resumo = $("resumo");
  const enunciado = $("enunciado");
  const corpo = document.querySelector("#prova tbody") ;
  corpo.replaceChildren();
  $("erros").textContent = erroLeitura;
  if (!prop) { enunciado.innerHTML = ""; resumo.textContent = ""; return; }
  const vale = (t        ) => (fig ? avaliaTexto(t, fig.pts) : undefined);
  const item = (rot        , xs                                        , numerico         , status                        ) =>
    xs.length ? `<dt>${rot}</dt><dd>${xs.map((x, i) => `${md(x.texto ?? x.conteudo)}${status ? status(i) : ""}${numerico && vale(x.conteudo) === false ? `<span class="naovale">(não vale nesta figura)</span>` : ""}`).join("<br>")}</dd>` : "";
  const hipoteses = prop.hipotese.length ? `<dt>Hipóteses</dt><dd>${prop.hipotese.map((h, i) =>
    `<span class="hip${hipsSel.has(i + 1) ? " ref" : ""}" data-hip="${i + 1}" title="citar como Hip. ${i + 1}"><b>Hip. ${i + 1}.</b> ${md(h.texto ?? h.conteudo)}${vale(h.conteudo) === false ? `<span class="naovale">(não vale nesta figura)</span>` : ""}</span>`).join("<br>")}</dd>` : "";
  const elem = CFG?.euclides[prop.id] ? ` <small class="euclides">(Euclides ${esc(CFG.euclides[prop.id])})</small>` : "";
  const tituloH2 = CFG && prop.id.startsWith("Ex.") && rotulo(prop.id) ? rotulo(prop.id) : `${rotulo(prop.id) ? `${rotulo(prop.id)} — ` : ""}${md(prop.titulo)}`;
  enunciado.innerHTML = `<h2>${tituloH2}${elem}</h2>${prop.protasis ? `<p class="protasis">${md(prop.protasis)}</p>` : ""}<dl>
    ${item("Dados", prop.dado, false)}${hipoteses}${item("Construir", prop.construir, false)}
    ${item("Teses", prop.tese, false, (i) => (res ? (res.teses[i]?.ok ? ` <b style="color:var(--ok)">✓</b>` : ` <b style="color:var(--vermelho)">✗</b>`) : ""))}</dl>`;
  if (prop.versao !== 1) { resumo.innerHTML = `<span>descritiva (versão 0): não é verificada</span>`; }
  else if (prop.primitiva) { resumo.innerHTML = `<span>aceito sem demonstração (${esc(prop.primitiva)})</span>`; }
  else if (res) {
    const ruins = res.linhas.filter((l) => !l.ok).length;
    resumo.innerHTML = res.ok ? `<span class="ok">✓ demonstração verificada</span>` : `<span class="ruim">✗ ${ruins ? `${ruins} linha(s) recusada(s)` : "incompleta"}</span>`;
  }
  const { nivel } = estrutura(prop.prova);
  const trecho = ferramenta === "afirmar" && ehAnalogo() ? trechoAnalogo() : null;
  prop.prova.forEach((L, i) => {
    const r = res?.linhas[i];
    const tr = document.createElement("tr");
    tr.className = [L.tipo === "construcao" ? "construcao" : "", r ? (r.ok ? "ok" : "ruim") : "", (trecho ? i + 1 >= trecho[0] && i + 1 <= trecho[1] : refsSel.has(i + 1)) ? "ref" : ""].join(" ");
    const prefixo = L.tipo === "suposicao" ? "Suponha: " : L.tipo === "caso" ? "Caso: " : "";
    const texto = r?.texto ?? L.texto ?? L.conteudo;
    const msgs = r && !r.ok ? [...r.mensagens, ...r.obrigacoes.filter((o) => !o.ok).map((o) => `falta: ${o.texto}`)] : [];
    const obr = r?.obrigacoes.length ? `<details${obrigAbertas.has(i + 1) ? " open" : ""}><summary>${r.obrigacoes.length} obrigação(ões)</summary>${r.obrigacoes.map((o) => `${o.ok ? "✓" : "✗"} ${md(o.texto)}`).join("<br>")}</details>` : "";
    const copia = L.tipo === "construcao" ? "" : `<button class="copiar" title="copiar esta linha para o campo de edição">✎</button>`;
    tr.innerHTML = `<td class="n">(${i + 1})${copia}</td><td class="c" style="padding-left:${6 + 18 * nivel[i]}px">${prefixo}${md(texto)}${msgs.map((m) => `<div class="msg">${md(m)}</div>`).join("")}${obr}${r && !r.ok ? `<button class="cetico" data-n="${i + 1}">Cético: procurar contraexemplo</button>` : ""}</td><td class="j">${md(mostraJust(L.justificativa))}</td><td class="s">${r ? (r.ok ? "✓" : "✗") : ""}</td>`;
    tr.onmouseenter = () => { realce.clear(); for (const p of (L.conteudo.match(/[A-Z]'*|C\d+/g) ?? [])) realce.add(p); desenha(); };
    tr.onmouseleave = () => { realce.clear(); desenha(); };
    tr.onclick = (ev) => {
      if ((ev.target               ).classList.contains("cetico")) { cetico(i + 1); return; }
      if ((ev.target               ).classList.contains("copiar")) { copiaLinha(L); return; }
      if ((ev.target               ).closest("details")) return;
      if (ferramenta !== "afirmar") return;
      if (refsSel.has(i + 1)) refsSel.delete(i + 1); else refsSel.add(i + 1);
      escreveRefs();
      mostraProva();
    };
    const det = tr.querySelector("details");
    if (det) det.ontoggle = () => { if (det.open) obrigAbertas.add(i + 1); else obrigAbertas.delete(i + 1); };
    corpo.appendChild(tr);
  });
  if (res) for (const e of res.erros) $("erros").innerHTML += `<div>${md(e)}</div>`;
  mostraBlocos();
}

/** Copia uma linha da demonstração para o painel Afirmar (tipo, fórmula,
 *  regra e citações), para ser modificada e acrescentada como linha nova. */
function copiaLinha(L                                                           ) {
  escolheFerramenta("afirmar");
  $                   ("tipoLinha").value = L.tipo;
  const f = $                  ("formula");
  const m = L.conteudo.trim().match(/^\$([^$]*)\$$/);
  f.value = m ? m[1] : L.conteudo.replace(/\$/g, "");
  const j = L.justificativa.trim();
  const k = j.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  const [nomeRegra, refs] = k ? [k[1], k[2]] : [j, ""];
  const regra = $                   ("regra");
  if ([...regra.options].some((o) => o.value === nomeRegra)) regra.value = nomeRegra;
  limpaCitacoes();
  $                  ("refs").value = refs;
  const an = refs.match(/^(\d+)(?:\s*-\s*(\d+))?\s*;\s*(.*)$/);
  if (an) {
    // Análogo: trecho e trocas
    refsSel.add(+an[1]); refsSel.add(+(an[2] ?? an[1]));
    for (const par of an[3].split(",")) { const m = par.trim().match(/^([A-Z]'*)\s*(?:↔|<->)\s*([A-Z]'*)$/); if (m) trocas.push([m[1], m[2]]); }
  } else for (const parte of refs.split(",").map((x) => x.trim())) {
    const h = parte.match(/^Hip(?:\.|ótese)\s*(\d+)$/);
    if (h) hipsSel.add(+h[1]);
    else if (/^\d+$/.test(parte)) refsSel.add(+parte);
  }
  $("sugestoes").innerHTML = "";
  previa(); mostraProva();
  f.focus();
}

// ── o Cético ──────────────────────────────────────────────────────────

/** Procura uma posição dos pontos dados em que as hipóteses (e os casos
 *  que envolvem a linha) valem na figura e a linha n não vale. */
function cetico(n        ) {
  if (!prop || !fig) return;
  const L = prop.prova[n - 1];
  const condicoes = [...prop.hipotese.map((h) => h.conteudo)];
  // casos abertos acima da linha n
  for (let k = n - 1; k >= 1; k--) if (prop.prova[k - 1].tipo === "caso" || prop.prova[k - 1].tipo === "suposicao") condicoes.push(prop.prova[k - 1].conteudo);
  const livres = fig.livres;
  const tam = Math.max(...[...fig.pts.values()].map((p) => Math.hypot(p.x, p.y)), 1);
  const base = new Map(posicoes);
  for (let tentativa = 0; tentativa < 600; tentativa++) {
    const sigma = tam * (0.15 + 0.6 * (tentativa / 600));
    const pos = new Map(base);
    for (const p of livres) {
      const o = base.get(p) ;
      pos.set(p, { x: o.x + sigma * (Math.random() * 2 - 1), y: o.y + sigma * (Math.random() * 2 - 1) });
    }
    let f        ;
    try { f = executar(prop, bib, pos); } catch { continue; }
    if (f.falhas.length) continue;
    if (L.tipo === "construcao") continue;
    if (condicoes.some((c) => avaliaTexto(c, f.pts) === false)) continue;
    if (avaliaTexto(L.conteudo, f.pts) !== false) continue;
    for (const [k, v] of pos) posicoes.set(k, v);
    refazFigura(); desenha();
    mostraDica(`Cético: nesta posição dos pontos, as hipóteses valem e a linha (${n}) não vale: ${L.conteudo}`);
    return;
  }
  mostraDica(`Cético: não encontrei posição em que as hipóteses valham e a linha (${n}) não. Talvez falte só citar um fato (ou as hipóteses sejam métricas, e a busca aleatória não as satisfaz).`);
}

// ── início ────────────────────────────────────────────────────────────

/** A lista de proposições: as do livro e, num grupo à parte, as do usuário. */
function montaEscolha() {
  const escolha = $                   ("escolha");
  const titulo = (i        ) => esc((bib.get(i)?.titulo ?? i).replace(/\$\\triangle\$/g, "△").replace(/\$/g, ""));
  const opcao = (i        ) => `<option value="${i}">${CFG && i.startsWith("Ex.") && rotulo(i) ? rotulo(i) : `${rotulo(i) ? `${rotulo(i)} — ` : ""}${titulo(i)}`}${bib.get(i)?.versao === 0 ? " (descritiva)" : ""}</option>`;
  const livro = CFG
    ? CFG.grupos.map((g) => `<optgroup label="${esc(g.titulo)}">${g.ids.filter((i) => originais.has(i)).map(opcao).join("")}</optgroup>`).join("")
    : `<optgroup label="O Farol de Euclides">${ids.map(opcao).join("")}</optgroup>`;
  escolha.innerHTML = livro
    + (novas.length ? `<optgroup label="Minhas proposições">${novas.map((i) => opcao(i).replace(">", `>${esc(i)}: `)).join("")}</optgroup>` : "");
  escolha.value = atual;
}
/** Um identificador livre para uma proposição nova: Minha.1, Minha.2, … */
function idNovo(base = "Minha")         {
  for (let k = 1; ; k++) { const id = `${base}.${k}`; if (!originais.has(id) && !novas.includes(id)) return id; }
}
function acrescentaNova(id        , texto        ) {
  novas.push(id); guardaNovas();
  localStorage.setItem(`${PREF}:${id}`, texto);
  try { bib.adiciona(lerPharos(texto, `${id}.pharos`)); } catch { /* */ }
  carrega(id); montaEscolha();
}
function novaProposicao() {
  const id = idNovo();
  acrescentaNova(id, modelo(id));
  // a fonte é onde se escrevem dados, hipóteses e teses
  $("editor").hidden = false; $("verfonte").setAttribute("aria-pressed", "true");
  $                     ("fonte").focus();
  mostraDica("Proposição nova: edite na Fonte Pharos o título, os dados, as hipóteses e as teses; a demonstração se faz na figura e no painel Afirmar.");
}
function abreArquivo(arq      ) {
  arq.text().then((texto) => {
    let id = arq.name.replace(/\.pharos$/, "");
    try { id = lerPharos(texto, arq.name).id; } catch { /* rascunho: fica com o nome do arquivo */ }
    if (originais.has(id) || novas.includes(id)) {
      // mesma proposição: o arquivo substitui a versão em edição
      localStorage.setItem(`${PREF}:${id}`, texto);
      carrega(id); montaEscolha();
    } else acrescentaNova(id, texto);
  });
}
function baixa() {
  const nome = `${(prop?.id ?? atual).replace(/[^\w.\-]/g, "_")}.pharos`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([fonte], { type: "text/plain;charset=utf-8" }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let excluindo = 0;
function excluir() {
  const b = $("excluir");
  if (!excluindo) {
    // pede um segundo clique em vez de um diálogo do navegador
    b.textContent = "Excluir? clique de novo";
    excluindo = window.setTimeout(() => { excluindo = 0; b.textContent = "Excluir"; }, 3000);
    return;
  }
  clearTimeout(excluindo); excluindo = 0; b.textContent = "Excluir";
  novas.splice(novas.indexOf(atual), 1); guardaNovas();
  localStorage.removeItem(`${PREF}:${atual}`);
  carrega(novas.at(-1) ?? ids.find((i) => bib.get(i)?.versao === 1) ?? ids[0]);
  montaEscolha();
}

function iniciar() {
  const escolha = $                   ("escolha");
  montaEscolha();
  escolha.onchange = () => carrega(escolha.value);
  $("nova").onclick = novaProposicao;
  $("abrir").onclick = () => $                  ("arquivo").click();
  $                  ("arquivo").onchange = (ev) => {
    const inp = ev.target                    ;
    if (inp.files?.[0]) abreArquivo(inp.files[0]);
    inp.value = "";
  };
  $("baixar").onclick = baixa;
  $("excluir").onclick = excluir;
  $("verfonte").onclick = () => {
    const ed = $("editor");
    ed.hidden = !ed.hidden;
    $("verfonte").setAttribute("aria-pressed", String(!ed.hidden));
    if (!ed.hidden) sincronizaRolagem();
  };
  let espera = 0;
  $                     ("fonte").onscroll = sincronizaRolagem;
  const ed = $                     ("fonte");
  ed.addEventListener("keydown", teclaNoEditor);
  ed.addEventListener("blur", () => fechaLista());
  ed.addEventListener("click", () => fechaLista());
  // clicar na lista não tira o foco da textarea
  $("completar").addEventListener("mousedown", (ev) => {
    ev.preventDefault();
    const li = (ev.target               ).closest("li");
    if (li) aceitaOpcao(Number(li.dataset.i));
  });
  aplicaTema(document.documentElement.dataset.tema ?? "byrne");
  $                   ("tema").onchange = (ev) => aplicaTema((ev.target                     ).value);
  ed.oninput = (ev) => {
    realca();
    // só na digitação (não ao colar nem ao aceitar uma opção)
    if ((ev              ).inputType === "insertText" || (ev              ).inputType === "deleteContentBackward") abreLista(false);
    else fechaLista();
    clearTimeout(espera);
    espera = window.setTimeout(() => { fonte = (ev.target                       ).value; atualiza(); if (novas.includes(atual)) montaEscolha(); }, 500);
  };
  $("enunciado").addEventListener("click", (ev) => {
    const h = (ev.target               ).closest("[data-hip]")                      ;
    if (!h || ferramenta !== "afirmar") return;
    const n = Number(h.dataset.hip);
    if (hipsSel.has(n)) hipsSel.delete(n); else hipsSel.add(n);
    escreveRefs();
    mostraProva();
  });
  $("desfazer").onclick = desfazer;
  $("restaurar").onclick = () => {
    if (novas.includes(atual)) localStorage.setItem(`${PREF}:${atual}`, modelo(atual));
    else localStorage.removeItem(`${PREF}:${atual}`);
    carrega(atual);
  };
  // a área da figura muda de tamanho (janela, painel Afirmar): reenquadra
  new ResizeObserver(() => { enquadra(); desenha(); }).observe(svg);
  montaFerramentas();
  montaAfirmar();
  mostraDica();
  carrega(atual);
}
iniciar();
