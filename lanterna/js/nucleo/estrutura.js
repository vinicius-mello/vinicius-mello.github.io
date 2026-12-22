// Estrutura de blocos de uma demonstração (casos e reduções ao absurdo) e o
// que a interface oferece para abri-los e encerrá-los por cliques: os casos
// complementares, a negação de uma suposição, as trocas de pontos que deixam
// as hipóteses invariantes (para o Análogo).

import {             linearTex } from "./termos.js";
import { poliTex } from "./numeros.js";
import {            lerFormula, formulasDoTexto } from "./formulas.js";
import {                                  } from "./pharos.js";
import { lerJustificativa } from "./justificativas.js";
import { trocaPontos } from "./verificador.js";
import {              lado } from "./figura.js";

// ── fatos como texto ─────────────────────────────────────────────────────

const OP_TEX                         = { "=": "=", "<": "\\lt ", "≤": "\\leq ", "≠": "\\neq " };

/** O fato escrito em Pharos (sem os $), na forma que lerFormula lê de volta. */
export function fatoTexto(f      )         {
  switch (f.tipo) {
    case "rel": return `${linearTex(f.esq)}${OP_TEX[f.op]}${linearTex(f.dir)}`.replace(/\s+$/, "");
    case "num": return `${poliTex(f.esq)}${OP_TEX[f.op]}${poliTex(f.dir)}`.replace(/\s+$/, "");
    case "pontos": return f.op === "=" ? `${f.a}=${f.b}` : `${f.a}\\neq ${f.b}`;
    case "sobre": return `${f.p}${f.neg ? "\\notin" : "\\in"} ${f.r.join("")}`;
    case "paralelo": return `${f.r.join("")}${f.neg ? "\\nparallel" : "\\parallel"} ${f.s.join("")}`;
    case "perp": return `${f.r.join("")}\\perp ${f.s.join("")}`;
    case "entre": return `\\entre{${f.a}}{${f.b}}{${f.c}}`;
    case "lado": return `\\${f.mesmo ? "mesmolado" : "ladosopostos"}{${f.a}}{${f.b}}{${f.r.join("")}}`;
    case "cong": return `\\triangle ${f.t1.join("")}=\\triangle ${f.t2.join("")}`;
    case "tangente": return `\\tangente{${f.r.join("")}}{${f.o}}{${f.t}}`;
    case "toque": return `\\${f.dentro ? "tocamdentro" : "tocamfora"}{${f.o}}{${f.p}}{${f.t}}`;
    case "absurdo": return "\\bot";
  }
}

/** Chave de comparação: dois fatos com a mesma chave dizem o mesmo. */
export function chaveFato(f      )         {
  const ordena = (xs          ) => [...xs].sort().join("");
  switch (f.tipo) {
    case "rel": {
      const lados = [f.esq, f.dir].map((l) => [...l].map(([k, v]) => `${k}*${v.num}/${v.den}`).sort().join("+"));
      return [f.op, ...(f.op === "=" || f.op === "≠" ? lados.sort() : lados)].join("|");
    }
    case "num": {
      const lados = [poliTex(f.esq), poliTex(f.dir)];
      return ["num", f.op, ...(f.op === "=" || f.op === "≠" ? lados.sort() : lados)].join("|");
    }
    case "pontos": return `pontos:${f.op}:${ordena([f.a, f.b])}`;
    case "sobre": return `sobre:${f.neg}:${f.p}:${ordena(f.r)}`;
    case "paralelo": return `par:${f.neg}:${[ordena(f.r), ordena(f.s)].sort().join("|")}`;
    case "perp": return `perp:${[ordena(f.r), ordena(f.s)].sort().join("|")}`;
    case "entre": return `entre:${ordena([f.a, f.c])}:${f.b}`;
    case "lado": return `lado:${ordena([f.a, f.b])}:${ordena(f.r)}:${f.mesmo}`;
    case "tangente": return `tang:${ordena(f.r)}:${f.o}:${f.t}`;
    case "toque": return f.dentro ? `toque:d:${f.o}:${f.p}:${f.t}` : `toque:f:${ordena([f.o, f.p])}:${f.t}`;
    default: return JSON.stringify(f);
  }
}

/** Fatos de um texto com fórmulas entre $ (ou de uma fórmula sem os $). */
const fatosDe = (texto        )         => {
  try { return (texto.includes("$") ? formulasDoTexto(texto) : [texto]).flatMap(lerFormula); } catch { return []; }
};

// ── blocos abertos ───────────────────────────────────────────────────────

                                                                                   

/** O recuo de cada linha e os blocos ainda abertos no fim da demonstração
 *  (o último é o mais interno). Linhas numeradas a partir de 1. */
export function estrutura(prova              )                                        {
  const nivel           = [];
  const pilha          = [];
  const fecha = (g        ) => { while (pilha.length && pilha[pilha.length - 1].grupo !== g) pilha.pop(); pilha.pop(); };
  prova.forEach((L, i) => {
    let refs           = [], regras           = [];
    try {
      const j = lerJustificativa(L.justificativa);
      refs = j.refs.filter((r) => r.tipo === "linha").map((r) => (r                 ).n);
      regras = j.regras;
    } catch { /* justificativa ilegível: sem efeito na estrutura */ }
    if (L.tipo === "caso" && refs.length) fecha(refs[0]);
    if (L.tipo === "afirmacao" && regras.includes("casos") && refs.length) fecha(refs[0]);
    if (L.tipo === "afirmacao" && regras.includes("absurdo") && refs.length) {
      const k = pilha.findIndex((c) => c.tipo === "suposicao" && c.inicio === refs[0]);
      if (k >= 0) pilha.splice(k);
    }
    nivel.push(pilha.length);
    if (L.tipo === "caso") pilha.push({ tipo: "caso", inicio: i + 1, grupo: refs.length ? refs[0] : i + 1 });
    if (L.tipo === "suposicao") pilha.push({ tipo: "suposicao", inicio: i + 1 });
  });
  return { nivel, abertos: pilha };
}

/** As linhas "caso:" de um grupo (a primeira é o próprio grupo). */
export function casosDoGrupo(prova              , g        )           {
  const out           = [];
  prova.forEach((L, i) => {
    if (L.tipo !== "caso") return;
    if (i + 1 === g) { out.push(i + 1); return; }
    try {
      const j = lerJustificativa(L.justificativa);
      const r = j.refs.find((x) => x.tipo === "linha")                             ;
      if (r?.n === g) out.push(i + 1);
    } catch { /* */ }
  });
  return out;
}

// ── casos complementares ─────────────────────────────────────────────────

/** Partições possíveis a partir de um caso: cada uma lista os outros casos
 *  que, junto com f, esgotam as possibilidades (na forma que o verificador
 *  aceita). Para os lados de uma reta usa os pontos da figura fora dela. */
export function complementos(f      , fig         )           {
  switch (f.tipo) {
    case "rel": {
      const { esq: a, dir: b } = f;
      if (f.op === "=") return [[{ ...f, op: "≠" }], [{ tipo: "rel", op: "<", esq: a, dir: b }, { tipo: "rel", op: "<", esq: b, dir: a }]];
      if (f.op === "≠") return [[{ ...f, op: "=" }]];
      if (f.op === "<") return [[{ tipo: "rel", op: "≤", esq: b, dir: a }], [{ tipo: "rel", op: "=", esq: a, dir: b }, { tipo: "rel", op: "<", esq: b, dir: a }]];
      return [[{ tipo: "rel", op: "<", esq: b, dir: a }]];
    }
    case "pontos": return [[{ ...f, op: f.op === "=" ? "≠" : "=" }]];
    case "paralelo": return [[{ ...f, neg: !f.neg }]];
    case "sobre": {
      const out           = [[{ ...f, neg: !f.neg }]];
      if (!f.neg && fig) {
        // P sobre a reta, ou de um lado, ou do outro (em relação a um ponto X fora dela)
        const [R, S] = [fig.pts.get(f.r[0]), fig.pts.get(f.r[1])];
        if (R && S) for (const [x, X] of fig.pts) {
          if (x === f.p || f.r.includes(x) || !/^[A-Z]'*$/.test(x)) continue;
          if (Math.abs(lado(R, S, X)) < 1e-6) continue;
          out.push([{ tipo: "lado", a: f.p, b: x, r: f.r, mesmo: true }, { tipo: "lado", a: f.p, b: x, r: f.r, mesmo: false }]);
        }
      }
      return out;
    }
    case "lado":
      return [
        [{ ...f, mesmo: !f.mesmo }],
        [{ tipo: "sobre", p: f.a, r: f.r, neg: false }, { ...f, mesmo: !f.mesmo }],
        [{ tipo: "sobre", p: f.b, r: f.r, neg: false }, { ...f, mesmo: !f.mesmo }],
      ];
    case "entre": return [[{ tipo: "entre", a: f.b, b: f.a, c: f.c }, { tipo: "entre", a: f.a, b: f.c, c: f.b }]];
    default: return [];
  }
}

/** Os próximos casos possíveis de um grupo, dados os casos já abertos
 *  (textos das linhas "caso:"): os que faltam nas partições compatíveis. */
export function proximosCasos(casos          , fig         , max = 6)           {
  const fs = casos.map((c) => fatosDe(c)[0]);
  if (!fs[0] || fs.some((f) => !f)) return [];
  const usados = new Set(fs.map(chaveFato));
  const out           = [];
  for (const part of complementos(fs[0], fig)) {
    const chaves = part.map(chaveFato);
    if (fs.slice(1).some((f) => !chaves.includes(chaveFato(f)))) continue; // partição incompatível
    for (const g of part) {
      const t = fatoTexto(g);
      if (!usados.has(chaveFato(g)) && !out.includes(t)) out.push(t);
    }
  }
  return out.slice(0, max);
}

/** Negações de um fato (para concluir uma redução ao absurdo). */
export function negacoes(texto        )           {
  const fs = fatosDe(texto);
  if (fs.length !== 1) return [];
  const f = fs[0];
  const out         = [];
  switch (f.tipo) {
    case "rel":
      if (f.op === "<") out.push({ tipo: "rel", op: "≤", esq: f.dir, dir: f.esq });
      else if (f.op === "≤") out.push({ tipo: "rel", op: "<", esq: f.dir, dir: f.esq });
      else out.push({ ...f, op: f.op === "=" ? "≠" : "=" });
      break;
    case "num":
      if (f.op === "<") out.push({ tipo: "num", op: "≤", esq: f.dir, dir: f.esq });
      else if (f.op === "≤") out.push({ tipo: "num", op: "<", esq: f.dir, dir: f.esq });
      else out.push({ ...f, op: f.op === "=" ? "≠" : "=" });
      break;
    case "pontos": out.push({ ...f, op: f.op === "=" ? "≠" : "=" }); break;
    case "paralelo": case "sobre": out.push({ ...f, neg: !f.neg }); break;
    case "lado": out.push({ ...f, mesmo: !f.mesmo }); break;
  }
  return out.map(fatoTexto);
}

/** Última linha "⊥" no nível de dentro do bloco aberto na linha n. */
export function linhaAbsurdo(prova              , n        )                {
  const { nivel } = estrutura(prova);
  for (let i = prova.length; i > n; i--) {
    const L = prova[i - 1];
    if (nivel[i - 1] === nivel[n - 1] + 1 && L.tipo === "afirmacao" && fatosDe(L.conteudo).some((f) => f.tipo === "absurdo")) return i;
  }
  return null;
}

/** Conclusões candidatas para encerrar o grupo de casos g: as afirmações
 *  feitas diretamente dentro dos casos, da última para a primeira. */
export function conclusoesDosCasos(prova              , g        )           {
  const { nivel } = estrutura(prova);
  const out           = [];
  for (let i = prova.length; i > g; i--) {
    const L = prova[i - 1];
    if (L.tipo !== "afirmacao" || nivel[i - 1] !== nivel[g - 1] + 1) continue;
    for (const t of formulasDoTexto(L.conteudo)) if (t !== "\\bot" && !out.includes(t)) out.push(t);
  }
  return out;
}

// ── simetrias (para o Análogo) ───────────────────────────────────────────

/** Trocas de pontos (uma ou duas transposições) que levam o conjunto das
 *  hipóteses nele mesmo: candidatas naturais para um Análogo. */
export function simetrias(prop            , max = 4)           {
  const textos = prop.hipotese.flatMap((h) => formulasDoTexto(h.conteudo));
  if (!textos.length) return [];
  const chaves = (ts          ) => { try { return new Set(ts.flatMap(lerFormula).map(chaveFato)); } catch { return null; } };
  const base = chaves(textos);
  if (!base) return [];
  const pts = [...new Set(textos.join(" ").replace(/\\[a-zA-Z]+/g, " ").match(/[A-Z]'*/g) ?? [])].sort();
  const pares                   = [];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) pares.push([pts[i], pts[j]]);
  const invariante = (ps                  ) => {
    const m = new Map                ();
    for (const [a, b] of ps) { m.set(a, b); m.set(b, a); }
    const t = chaves(textos.map((x) => trocaPontos(x, m)));
    return !!t && t.size === base.size && [...t].every((k) => base.has(k));
  };
  const out           = [];
  for (const p of pares) if (invariante([p])) out.push(`${p[0]}↔${p[1]}`);
  for (let i = 0; i < pares.length && out.length < max; i++) for (let j = i + 1; j < pares.length && out.length < max; j++) {
    const [p, q] = [pares[i], pares[j]];
    if (new Set([...p, ...q]).size < 4) continue;
    if (invariante([p]) || invariante([q])) continue; // já coberta por uma transposição só
    if (invariante([p, q])) out.push(`${p[0]}↔${p[1]}, ${q[0]}↔${q[1]}`);
  }
  return out.slice(0, max);
}
