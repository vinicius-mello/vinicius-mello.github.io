// Termos da linguagem Pharos: pontos, grandezas e combinações lineares de
// grandezas. Grandezas são guardadas em forma canônica, de modo que nomes
// diferentes do mesmo objeto (AB e BA; o ângulo ABC e o CBA; o triângulo ABC
// e o BCA) são o mesmo termo. É a "identidade de nomes" da NC 4.

import { Racional } from "./racional.js";

                            // "A", "A'", "E''"

/** Tipo de grandeza: segmento, ângulo, área; "?" para nomes ainda sem tipo. */
                                                 

                      
                                       
                                                 
                                                                
                                                                        
                                                                                            
                                                          
                                          // a, b, α, ... (definidos na prova)

export function sorteDe(g          )        {
  switch (g.tipo) {
    case "seg": return "seg";
    case "ang": case "reto": return "ang";
    case "area": case "quad": case "ret": return "area";
    case "nome": return "?";
  }
}

/** Menor rotação/reflexão de um ciclo de pontos (polígono não orientado). */
export function cicloCanonico(pts         )          {
  const n = pts.length;
  let melhor                 = null;
  for (const seq of [pts, [...pts].reverse()]) {
    for (let i = 0; i < n; i++) {
      const rot = [...seq.slice(i), ...seq.slice(0, i)];
      if (!melhor || rot.join(",") < melhor.join(",")) melhor = rot;
    }
  }
  return melhor ;
}

export function canonica(g          )           {
  switch (g.tipo) {
    case "seg": case "quad": {
      const [a, b] = [g.a, g.b].sort();
      return { tipo: g.tipo, a, b };
    }
    case "ang": {
      const [a, b] = [g.a, g.b].sort();
      return { tipo: "ang", a, v: g.v, b };
    }
    case "area": return { tipo: "area", pts: cicloCanonico(g.pts) };
    case "ret": {
      // cada lado com os pontos em ordem; depois os dois lados em ordem
      const [x, y] = [[g.a, g.b].sort(), [g.c, g.d].sort()].sort((u, v) => (u.join() < v.join() ? -1 : u.join() > v.join() ? 1 : 0));
      return { tipo: "ret", a: x[0], b: x[1], c: y[0], d: y[1] };
    }
    default: return g;
  }
}

/** Chave única (texto) de uma grandeza, já canônica. */
export function chave(g          )         {
  const c = canonica(g);
  switch (c.tipo) {
    case "seg": return `seg:${c.a},${c.b}`;
    case "quad": return `quad:${c.a},${c.b}`;
    case "ret": return `ret:${c.a},${c.b},${c.c},${c.d}`;
    case "ang": return `ang:${c.a},${c.v},${c.b}`;
    case "area": return `area:${c.pts.join(",")}`;
    case "reto": return "reto";
    case "nome": return `nome:${c.nome}`;
  }
}

export function grandezaDeChave(k        )           {
  if (k === "reto") return { tipo: "reto" };
  const [tipo, resto] = k.split(":");
  const p = resto.split(",");
  switch (tipo) {
    case "seg": return { tipo: "seg", a: p[0], b: p[1] };
    case "quad": return { tipo: "quad", a: p[0], b: p[1] };
    case "ret": return { tipo: "ret", a: p[0], b: p[1], c: p[2], d: p[3] };
    case "ang": return { tipo: "ang", a: p[0], v: p[1], b: p[2] };
    case "area": return { tipo: "area", pts: p };
    case "nome": return { tipo: "nome", nome: resto };
  }
  throw new Error(`chave inválida: ${k}`);
}

/** Notação LaTeX (a mesma usada nos arquivos Pharos). */
export function grandezaTex(g          )         {
  switch (g.tipo) {
    case "seg": return `${g.a}${g.b}`;
    case "quad": return `${g.a}${g.b}^2`;
    case "ret": return `\\Ret{${g.a}${g.b}}{${g.c}${g.d}}`;
    case "ang": return `\\Angle{${g.a}${g.v}${g.b}}`;
    case "area": return `\\Area{${g.pts.join("")}}`;
    case "reto": return "\\perp";
    case "nome": return g.nome;
  }
}

// ── Combinações lineares de grandezas ───────────────────────────────────

/** Σ coeficiente · grandeza, indexada pela chave canônica. Sem termos nulos. */
                                           

export function linearDe(g          , c           = Racional.UM)         {
  return new Map([[chave(g), c]]);
}

export function somaLin(a        , b        , fb           = Racional.UM)         {
  const out = new Map(a);
  for (const [k, v] of b) {
    const novo = (out.get(k) ?? Racional.ZERO).soma(v.mul(fb));
    if (novo.ehZero()) out.delete(k); else out.set(k, novo);
  }
  return out;
}

export function subLin(a        , b        )         {
  return somaLin(a, b, Racional.UM.neg());
}

export function escalaLin(a        , f          )         {
  const out         = new Map();
  if (f.ehZero()) return out;
  for (const [k, v] of a) out.set(k, v.mul(f));
  return out;
}

export function linIgual(a        , b        )          {
  return subLin(a, b).size === 0;
}

/** Chave canônica de uma combinação linear (ordem das parcelas irrelevante). */
export function chaveLin(a        )         {
  return [...a.entries()].sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))
    .map(([k, v]) => `${v}*${k}`).join(" + ");
}

export function linearTex(a        )         {
  if (a.size === 0) return "0";
  const partes           = [];
  for (const [k, v] of [...a.entries()].sort(([x], [y]) => (x < y ? -1 : 1))) {
    const g = grandezaTex(grandezaDeChave(k));
    const abs = v.sinal < 0 ? v.neg() : v;
    const coef = abs.igual(Racional.UM) ? "" : `${abs}`;
    partes.push(`${v.sinal < 0 ? "-" : partes.length ? "+" : ""}${coef}${g}`);
  }
  return partes.join("");
}

/** Sorte comum das parcelas; erro se misturar segmentos, ângulos e áreas. */
export function sorteLin(a        )        {
  let s        = "?";
  for (const k of a.keys()) {
    const t = sorteDe(grandezaDeChave(k));
    if (t === "?") continue;
    if (s === "?") s = t;
    else if (s !== t) throw new TypeError(`grandezas de tipos diferentes somadas: ${s} e ${t}`);
  }
  return s;
}
