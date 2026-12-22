// Conclusões calculadas: dada a regra e as linhas citadas, o sistema propõe
// as afirmações que a regra permite concluir. Cada candidata é gerada a partir
// das linhas citadas e da figura, e só é proposta se vale na figura e se o
// verificador aceita a linha — nunca se sugere algo errado.

import {                            grandezaDeChave, grandezaTex, linearTex, somaLin, subLin, chave } from "./termos.js";
import {            lerFormula, formulasDoTexto } from "./formulas.js";
import { lerPharos,                 } from "./pharos.js";
import { lerJustificativa, nomeRegra } from "./justificativas.js";
import { lerConstrucao } from "./construcoes.js";
import { Biblioteca, verificar, trocaPontos } from "./verificador.js";
import {              avaliaTexto, valorGrandeza, dist, pontosDados } from "./figura.js";
import { chaveFato, conclusoesDosCasos, negacoes } from "./estrutura.js";

/** Insere uma linha no fim do bloco "prova" (cria o bloco se não houver). */
export function insereLinha(texto        , linha        )         {
  const i = texto.search(/^prova\s*$/m);
  if (i < 0) return `${texto.trimEnd()}\n\nprova\n${linha}\nfim\n`;
  const j = i + texto.slice(i).search(/^fim\s*$/m);
  return `${texto.slice(0, j)}${linha}\n${texto.slice(j)}`;
}

const MAX_CANDIDATAS = 40;

/** Fatos das linhas e hipóteses citadas em "3, 5, Hip. 1". */
function fatosCitados(prop            , refsTexto        )                                      {
  const fatos         = [], linhas           = [];
  if (!refsTexto.trim()) return { fatos, linhas };
  let refs;
  try { refs = lerJustificativa(`Diagrama (${refsTexto})`).refs; } catch { return { fatos, linhas }; }
  const le = (t        ) => { try { return formulasDoTexto(t).flatMap(lerFormula); } catch { return []; } };
  for (const r of refs) {
    if (r.tipo === "hipotese") { for (const h of r.n ? [prop.hipotese[r.n - 1]] : prop.hipotese) if (h) fatos.push(...le(h.conteudo)); continue; }
    linhas.push(r.n);
    const L = prop.prova[r.n - 1];
    if (L && L.tipo !== "construcao") fatos.push(...le(L.conteudo));
  }
  return { fatos, linhas };
}

/** Grandezas simples que aparecem nos fatos. */
function grandezasDe(fs        )             {
  const ks = new Set        ();
  for (const f of fs) {
    if (f.tipo === "rel") for (const k of [...f.esq.keys(), ...f.dir.keys()]) ks.add(k);
    if (f.tipo === "cong") for (const [a, b, c] of [f.t1, f.t2]) {
      for (const g of [{ tipo: "seg", a, b }, { tipo: "seg", a: b, b: c }, { tipo: "seg", a: c, b: a }, { tipo: "ang", a: b, v: a, b: c }, { tipo: "ang", a, v: b, b: c }, { tipo: "ang", a, v: c, b }]              ) ks.add(chave(g));
    }
  }
  return [...ks].map(grandezaDeChave);
}

function pontosDosFatos(fs        )          {
  const out = new Set       ();
  for (const g of grandezasDe(fs)) {
    if (g.tipo === "seg" || g.tipo === "quad") { out.add(g.a); out.add(g.b); }
    if (g.tipo === "ang") { out.add(g.a); out.add(g.v); out.add(g.b); }
    if (g.tipo === "area") g.pts.forEach((p) => out.add(p));
  }
  for (const f of fs) if (f.tipo === "cong") [...f.t1, ...f.t2].forEach((p) => out.add(p));
  return [...out];
}

// ── geradores ─────────────────────────────────────────────────────────

function candDef15(prop            , fig        , linhas          )           {
  const nomes = new Set        ();
  for (const n of linhas) {
    try { const c = lerConstrucao(prop.prova[n - 1]?.conteudo ?? ""); if (c.k === "circulo") nomes.add(c.nome); } catch { /* não é construção */ }
  }
  const circs = nomes.size ? [...nomes] : [...fig.circs.keys()];
  // pontos citados (construídos nas linhas citadas) vêm primeiro
  const citados = new Set       ([...fig.origem].filter(([, l]) => linhas.includes(l)).map(([p]) => p));
  const out           = [];
  for (const nome of circs) {
    const def = fig.defCirc.get(nome), k = fig.circs.get(nome);
    if (!def || !k) continue;
    const sobre = [...fig.pts].filter(([p, q]) => p !== def.centro && Math.abs(dist(q, k.c) - k.r) < 1e-6 * Math.max(1, k.r)).map(([p]) => p);
    sobre.sort((a, b) => Number(citados.has(b)) - Number(citados.has(a)));
    for (let i = 0; i < sobre.length; i++) for (let j = i + 1; j < sobre.length; j++) out.push(`${def.centro}${sobre[i]}=${def.centro}${sobre[j]}`);
  }
  return out;
}

function candGrandezas(regra        , fs        , fig        )           {
  const out           = [];
  const gs = grandezasDe(fs).filter((g) => g.tipo !== "reto" && g.tipo !== "nome");
  const v = (g          ) => valorGrandeza(g, fig.pts);
  const mesmaSorte = (g          , h          ) => (g.tipo === "quad" ? "area" : g.tipo) === (h.tipo === "quad" ? "area" : h.tipo);
  const desig = ["nc5", "ord", "grandezas", "nc2m"].includes(regra);
  for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) {
    const [g, h] = [gs[i], gs[j]];
    if (!mesmaSorte(g, h)) continue;
    const [a, b] = [v(g), v(h)];
    if (a === undefined || b === undefined) continue;
    if (Math.abs(a - b) < 1e-6 * Math.max(1, a)) out.push(`${grandezaTex(g)}=${grandezaTex(h)}`);
    else if (desig) out.push(a < b ? `${grandezaTex(g)}\\lt ${grandezaTex(h)}` : `${grandezaTex(h)}\\lt ${grandezaTex(g)}`);
  }
  // a ≤ b e b ≤ a: a = b (vem das linhas, não da figura)
  const leqs = fs.filter((f)                                      => f.tipo === "rel" && f.op === "≤");
  for (const f of leqs) for (const g of leqs) {
    if (f !== g && linearTex(f.esq) === linearTex(g.dir) && linearTex(f.dir) === linearTex(g.esq)) out.push(`${linearTex(f.esq)}=${linearTex(f.dir)}`);
  }
  // NC 2 e NC 3: somas e diferenças de duas igualdades citadas
  const rels = fs.filter((f)                                      => f.tipo === "rel" && f.op === "=");
  for (let i = 0; i < rels.length; i++) for (let j = i + 1; j < rels.length; j++) {
    const [f, g] = [rels[i], rels[j]];
    out.push(`${linearTex(somaLin(f.esq, g.esq))}=${linearTex(somaLin(f.dir, g.dir))}`);
    const [e, d] = [subLin(f.esq, g.esq), subLin(f.dir, g.dir)];
    if (e.size && d.size) out.push(`${linearTex(e)}=${linearTex(d)}`);
  }
  return out;
}

function candCongruencia(fs        , fig        )           {
  const pts = pontosDosFatos(fs).filter((p) => fig.pts.has(p));
  const P = fig.pts;
  const tri            = [];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) tri.push([pts[i], pts[j], pts[k]]);
  const lados = (t         ) => [dist(P.get(t[0]) , P.get(t[1]) ), dist(P.get(t[1]) , P.get(t[2]) ), dist(P.get(t[2]) , P.get(t[0]) )];
  const igual = (x        , y        ) => Math.abs(x - y) < 1e-6 * Math.max(1, x);
  const perms = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]];
  const out           = [], vistos = new Set        ();
  for (let a = 0; a < tri.length; a++) for (let b = a + 1; b < tri.length; b++) {
    const t1 = tri[a];
    const l1 = lados(t1);
    if (l1.some((x) => x < 1e-9)) continue;
    for (const pm of perms) {
      const t2 = pm.map((q) => tri[b][q]);
      const l2 = lados(t2);
      if (!l1.every((x, q) => igual(x, l2[q]))) continue;
      const k = [...t1.map((p, q) => `${p}${t2[q]}`)].sort().join();
      if (vistos.has(k)) continue;
      vistos.add(k);
      out.push(`\\triangle ${t1.join("")}=\\triangle ${t2.join("")}`);
    }
  }
  return out;
}

function candCorresp(fs        )           {
  const out           = [];
  for (const f of fs) {
    if (f.tipo !== "cong") continue;
    const [A, B, C] = f.t1, [D, E, F] = f.t2;
    out.push(`${A}${B}=${D}${E}`, `${B}${C}=${E}${F}`, `${C}${A}=${F}${D}`,
      `\\Angle{${B}${A}${C}}=\\Angle{${E}${D}${F}}`, `\\Angle{${A}${B}${C}}=\\Angle{${D}${E}${F}}`, `\\Angle{${A}${C}${B}}=\\Angle{${D}${F}${E}}`);
  }
  return out;
}

/** Teses de um teorema, nos pontos da figura que satisfazem as hipóteses. */
function candTeorema(id        , bib            , fig        )           {
  const T = bib.get(id);
  if (!T) return [];
  const formais = new Set       (pontosDados(T));
  for (const x of [...T.hipotese, ...T.tese]) for (const f of formulasDoTexto(x.conteudo)) for (const p of f.replace(/\\[a-zA-Z]+/g, "").match(/[A-Z]'*/g) ?? []) formais.add(p);
  const pontosDoTexto = (t        ) => [...new Set(t.replace(/\\[a-zA-Z]+/g, "").match(/[A-Z]'*/g) ?? [])];
  const hips = T.hipotese.map((h) => ({ texto: h.conteudo, pts: pontosDoTexto(h.conteudo) }));
  // ordem gulosa: primeiro os pontos que completam hipóteses (podam a busca cedo)
  const vars          = [];
  const falta = new Set(formais);
  while (falta.size) {
    let melhor = "", nota = -1;
    for (const v of falta) {
      let n = 0;
      for (const h of hips) if (h.pts.includes(v)) n += h.pts.every((q) => q === v || vars.includes(q)) ? 100 : 1;
      if (n > nota) { nota = n; melhor = v; }
    }
    vars.push(melhor); falta.delete(melhor);
  }
  const completaEm = vars.map((v, i) => hips.filter((h) => h.pts.includes(v) && h.pts.every((q) => vars.indexOf(q) <= i)));
  const cands = [...fig.pts.keys()];
  const out           = [];
  const sigma = new Map                ();
  const usados = new Set        ();
  let passos = 0;
  const busca = (i        ) => {
    if (out.length >= 12 || ++passos > 200000) return;
    if (i === vars.length) {
      for (const t of T.tese) {
        const txt = trocaPontos(t.conteudo, sigma);
        if (avaliaTexto(txt, fig.pts) === true) for (const f of formulasDoTexto(txt)) if (!out.includes(f)) out.push(f);
      }
      return;
    }
    for (const c of cands) {
      if (usados.has(c)) continue;
      sigma.set(vars[i], c); usados.add(c);
      if (completaEm[i].every((h) => avaliaTexto(trocaPontos(h.texto, sigma), fig.pts) !== false)) busca(i + 1);
      sigma.delete(vars[i]); usados.delete(c);
    }
  };
  busca(0);
  return out;
}

/** Fatos de posição e transferências (Diagrama) entre os pontos em foco. */
function candDiagrama(foco         , fig        )           {
  const P = fig.pts;
  const pts = foco.filter((p) => P.has(p)).slice(0, 7);
  const out           = [];
  const v = (t        ) => avaliaTexto(`$${t}$`, P) === true;
  for (const a of pts) for (const b of pts) for (const c of pts) {
    if (a === b || b === c || a >= c) continue;
    if (v(`\\entre{${a}}{${b}}{${c}}`)) out.push(`\\entre{${a}}{${b}}{${c}}`, `${a}${b}+${b}${c}=${a}${c}`);
  }
  // ângulos: soma com ponto interior; mesma semirreta
  for (const V of pts) for (const a of pts) for (const p of pts) for (const b of pts) {
    if (new Set([V, a, p, b]).size < 4 || a >= b) continue;
    const t = `\\Angle{${a}${V}${b}}=\\Angle{${a}${V}${p}}+\\Angle{${p}${V}${b}}`;
    if (v(t)) out.push(t);
  }
  // mesmo ângulo com outros nomes: pontos agrupados por semirreta a partir do vértice
  for (const V of pts) {
    const raios            = [];
    for (const a of pts) {
      if (a === V) continue;
      const r = raios.find((g) => g[0] !== a && (v(`\\entre{${V}}{${a}}{${g[0]}}`) || v(`\\entre{${V}}{${g[0]}}{${a}}`)));
      if (r) r.push(a); else raios.push([a]);
    }
    for (let i = 0; i < raios.length; i++) for (let j = i + 1; j < raios.length; j++) {
      if (raios[i].length + raios[j].length < 3) continue;
      const nomes = raios[i].flatMap((a) => raios[j].map((b) => `\\Angle{${a}${V}${b}}`));
      if (nomes.length <= 4) { for (let k = 0; k < nomes.length; k++) for (let m = k + 1; m < nomes.length; m++) out.push(`${nomes[k]}=${nomes[m]}`); }
      else for (let k = 1; k < nomes.length; k++) out.push(`${nomes[k]}=${nomes[0]}`);
    }
  }
  // lados de uma reta
  for (const x of pts) for (const y of pts) for (const a of pts) for (const b of pts) {
    if (new Set([x, y, a, b]).size < 4 || x >= y || a >= b) continue;
    if (v(`\\mesmolado{${x}}{${y}}{${a}${b}}`)) out.push(`\\mesmolado{${x}}{${y}}{${a}${b}}`);
    else if (v(`\\ladosopostos{${x}}{${y}}{${a}${b}}`)) out.push(`\\ladosopostos{${x}}{${y}}{${a}${b}}`);
  }
  return out;
}

// ── principal ─────────────────────────────────────────────────────────

/** Conclusões que a regra permite, a partir das linhas citadas, conferidas
 *  na figura e pelo verificador. */
/** Conclusões que encerram um bloco: o fim dos casos do grupo citado, a
 *  negação da suposição citada, ou as linhas do trecho com os pontos trocados. */
function candBlocos(regra        , prop            , refsTexto        )           {
  let j;
  try { j = lerJustificativa(`Análogo (${refsTexto})`); } catch { return []; }
  const linhas = j.refs.filter((r) => r.tipo === "linha").map((r) => (r                 ).n);
  if (!linhas.length) return [];
  if (regra === "casos") return conclusoesDosCasos(prop.prova, linhas[0]);
  if (regra === "absurdo") { const L = prop.prova[linhas[0] - 1]; return L?.tipo === "suposicao" ? negacoes(L.conteudo) : []; }
  if (!j.troca.length) return [];
  const m = new Map                ();
  for (const [a, b] of j.troca) { m.set(a, b); m.set(b, a); }
  const out           = [];
  for (const n of [...linhas].reverse()) {
    const L = prop.prova[n - 1];
    if (!L || L.tipo === "construcao") continue;
    for (const t of formulasDoTexto(L.conteudo)) { const u = trocaPontos(t, m); if (!out.includes(u)) out.push(u); }
  }
  return out;
}

export function sugerir(fonte        , regraTexto        , refsTexto        , fig        , bib            , max = 8, foco          = [])           {
  let prop            ;
  try { prop = lerPharos(fonte, "atual.pharos"); } catch { return []; }
  const regra = nomeRegra(regraTexto) ?? "";
  const { fatos, linhas } = fatosCitados(prop, refsTexto);
  let cands           = [];
  if (regra === "def15") cands = candDef15(prop, fig, linhas);
  else if (/^nc[1-5]$|^nc2m$|^ord$|^grandezas$/.test(regra)) cands = candGrandezas(regra, fatos, fig);
  else if (regra === "lal" || regra === "lll") cands = candCongruencia(fatos, fig);
  else if (regra === "corresp") cands = candCorresp(fatos);
  else if (regra.startsWith("prop:")) cands = candTeorema(regra.slice(5), bib, fig);
  else if (regra === "diagrama") cands = candDiagrama(foco.length ? foco : pontosDosFatos(fatos), fig);
  else if (regra === "casos" || regra === "absurdo" || regra === "analogo") cands = candBlocos(regra, prop, refsTexto);
  // nos blocos a conclusão costuma repetir um fato já escrito (o mesmo em cada
  // caso) ou valer só no outro ramo da figura: só o verificador decide
  // se a figura não satisfaz as hipóteses, ela não serve de filtro
  const figuraFiel = prop.hipotese.every((h) => avaliaTexto(h.conteudo, fig.pts) !== false);
  const livre = regra === "casos" || regra === "absurdo" || regra === "analogo" || !figuraFiel;
  // só o que vale na figura, sem repetir o que já se sabe, e o que o verificador aceita
  const conhecidos = new Set        ();
  for (const x of [...prop.hipotese, ...prop.prova.filter((l) => l.tipo !== "construcao")]) {
    try { for (const f of formulasDoTexto(x.conteudo).flatMap(lerFormula)) conhecidos.add(chaveFato(f)); } catch { /* */ }
  }
  const vistos = new Set        ();
  const out           = [];
  for (const c of cands.slice(0, MAX_CANDIDATAS * 4)) {
    let k        ;
    try { k = lerFormula(c).map(chaveFato).join("&"); } catch { continue; }
    if (vistos.has(k)) continue;
    vistos.add(k);
    if (!livre && avaliaTexto(`$${c}$`, fig.pts) === false) continue;
    try { if (!livre && lerFormula(c).every((f) => conhecidos.has(chaveFato(f)))) continue; } catch { continue; }
    if (vistos.size > MAX_CANDIDATAS) break;
    const linha = `afirmacao: $${c}$ | ${regraTexto}${refsTexto.trim() ? ` (${refsTexto.trim()})` : ""}`;
    try {
      const p = lerPharos(insereLinha(fonte, linha), `${prop.id}.pharos`);
      const r = verificar(p, bib);
      if (r.linhas[r.linhas.length - 1]?.ok) out.push(c);
    } catch { /* recusada */ }
    if (out.length >= max) break;
  }
  return out;
}
