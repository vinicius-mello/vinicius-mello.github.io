// Números e polinômios do capítulo "Aritmetização da Geometria".
//
// Fixada uma unidade, cada segmento AB tem uma medida |AB|, um número real
// positivo. As contas do livro só precisam de frações e raízes quadradas,
// então os números são exatos: somas q₀ + q₁√m₁ + q₂√m₂ + …, com qᵢ racionais
// e mᵢ inteiros livres de quadrados. Esse conjunto é fechado para soma,
// produto e inverso (racionalização), e a igualdade é decidida exatamente.
// Polinômios têm as medidas |AB| como variáveis e esses números como
// coeficientes.

import { Racional } from "./racional.js";
import { cicloCanonico } from "./termos.js";

// ── inteiros: fatoração em primos (os números do livro são pequenos) ───

function primos(n        )           {
  const out           = [];
  for (let p = 2n; p * p <= n; p++) while (n % p === 0n) { out.push(p); n /= p; }
  if (n > 1n) out.push(n);
  return out;
}

/** n = k²·m com m livre de quadrados; devolve [k, m]. */
function semQuadrados(n        )                   {
  let k = 1n, m = 1n;
  const ps = primos(n);
  for (let i = 0; i < ps.length;) {
    let j = i;
    while (j < ps.length && ps[j] === ps[i]) j++;
    const e = j - i;
    for (let t = 0; t < Math.floor(e / 2); t++) k *= ps[i];
    if (e % 2) m *= ps[i];
    i = j;
  }
  return [k, m];
}

// ── números: q₀ + Σ qₘ√m ──────────────────────────────────────────────

export class Numero {
  /** radicando livre de quadrados (1 para a parte racional) → coeficiente */
           termos                               ;

          constructor(t                       ) {
    for (const [m, q] of [...t]) if (q.ehZero()) t.delete(m);
    this.termos = t;
  }

  static racional(q          )         { return new Numero(new Map([[1n, q]])); }
  static inteiro(n                 )         { return Numero.racional(new Racional(n)); }
  static          ZERO = Numero.inteiro(0);
  static          UM = Numero.inteiro(1);

  /** √q para um racional q ≥ 0, simplificado: √(a/b) = √(ab)/b. */
  static raiz(q          )         {
    if (q.sinal < 0) throw new RangeError("raiz de número negativo");
    if (q.ehZero()) return Numero.ZERO;
    const [k, m] = semQuadrados(q.num * q.den);
    return new Numero(new Map([[m, new Racional(k, q.den)]]));
  }

  ehZero()          { return this.termos.size === 0; }
  ehRacional()          { return [...this.termos.keys()].every((m) => m === 1n); }
  racional()           { return this.termos.get(1n) ?? Racional.ZERO; }

  soma(o        )         {
    const t = new Map(this.termos);
    for (const [m, q] of o.termos) t.set(m, (t.get(m) ?? Racional.ZERO).soma(q));
    return new Numero(t);
  }
  neg()         { return new Numero(new Map([...this.termos].map(([m, q]) => [m, q.neg()]))); }
  sub(o        )         { return this.soma(o.neg()); }
  escala(q          )         { return new Numero(new Map([...this.termos].map(([m, x]) => [m, x.mul(q)]))); }

  mul(o        )         {
    const t = new Map                  ();
    for (const [m, q] of this.termos) for (const [n, r] of o.termos) {
      // √m·√n = g·√(mn/g²), g = mdc(m, n)
      let g = m, h = n;
      while (h !== 0n) [g, h] = [h, g % h];
      const k = (m / g) * (n / g);
      t.set(k, (t.get(k) ?? Racional.ZERO).soma(q.mul(r).mul(new Racional(g))));
    }
    return new Numero(t);
  }

  /** Inverso, por racionalização: elimina um primo p de cada vez,
   *  multiplicando u + v√p pelo conjugado u − v√p. */
  inv()         {
    if (this.ehZero()) throw new RangeError("divisão por zero");
    let num         = Numero.UM;
    let den         = this;
    while (!den.ehRacional()) {
      const m = [...den.termos.keys()].find((x) => x !== 1n) ;
      const p = primos(m)[0];
      const conj = new Numero(new Map([...den.termos].map(([k, q]) => [k, k % p === 0n ? q.neg() : q])));
      num = num.mul(conj);
      den = den.mul(conj);
    }
    return num.escala(Racional.UM.div(den.racional()));
  }
  div(o        )         { return this.mul(o.inv()); }

  igual(o        )          { return this.sub(o).ehZero(); }

  /** Valor aproximado; só para decidir o sinal de um número não nulo. */
  aproximado()         {
    let s = 0;
    for (const [m, q] of this.termos) s += (Number(q.num) / Number(q.den)) * Math.sqrt(Number(m));
    return s;
  }

  /** Sinal exato quando racional; senão pela aproximação, que tem folga de
   *  sobra para os números do livro (nunca é usada para decidir igualdade). */
  sinal()             {
    if (this.ehZero()) return 0;
    if (this.ehRacional()) return this.racional().sinal;
    return this.aproximado() > 0 ? 1 : -1;
  }

  /** Raiz quadrada, quando ela é deste tipo e o número é racional ≥ 0. */
  raizQuadrada()                {
    if (!this.ehRacional() || this.racional().sinal < 0) return null;
    return Numero.raiz(this.racional());
  }

  toString()         {
    if (this.ehZero()) return "0";
    return [...this.termos].sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([m, q]) => (m === 1n ? q.toString() : `${q.igual(Racional.UM) ? "" : q.toString()}√${m}`)).join(" + ");
  }

  /** Em LaTeX: 2\sqrt{5}, \frac{3}{4}, … */
  tex()         {
    if (this.ehZero()) return "0";
    const partes = [...this.termos].sort(([a], [b]) => (a < b ? -1 : 1)).map(([m, q]) => {
      const neg = q.sinal < 0, a = neg ? q.neg() : q;
      const raiz = m === 1n ? "" : `\\sqrt{${m}}`;
      let s        ;
      if (a.den === 1n) s = m !== 1n && a.num === 1n ? raiz : `${a.num}${raiz}`;
      else s = `\\frac{${m !== 1n && a.num === 1n ? "" : a.num}${raiz}}{${a.den}}`;
      return { neg, s };
    });
    return partes.map((p, i) => (i === 0 ? (p.neg ? "-" : "") + p.s : (p.neg ? " - " : " + ") + p.s)).join("");
  }
}

// ── polinômios nas medidas ──────────────────────────────────────────────

/** Monômio: variáveis (medidas de segmentos, "AB" com os pontos em ordem)
 *  com expoentes, como texto canônico: "AB^2*CD". "" é a constante. */
                      

function monomioDe(vars                     )          {
  return [...vars].filter(([, e]) => e > 0).sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([v, e]) => (e === 1 ? v : `${v}^${e}`)).join("*");
}
function varsDe(m         )                      {
  const out = new Map                ();
  if (m === "") return out;
  for (const f of m.split("*")) {
    const [v, e] = f.split("^");
    out.set(v, e ? Number(e) : 1);
  }
  return out;
}

export class Poli {
           termos                              ;
          constructor(t                      ) {
    for (const [m, c] of [...t]) if (c.ehZero()) t.delete(m);
    this.termos = t;
  }
  static constante(c        )       { return new Poli(new Map([["", c]])); }
  static          ZERO = Poli.constante(Numero.ZERO);
  /** A medida |AB| (o nome não depende da ordem dos pontos). */
  static medida(a        , b        )       {
    return new Poli(new Map([[[a, b].sort().join(""), Numero.UM]]));
  }
  /** A medida da área |ABC|, |ABCD|, … (o nome é o do polígono canônico). */
  static area(pts          )       {
    return new Poli(new Map([[cicloCanonico(pts).join(""), Numero.UM]]));
  }
  /** A variável de uma medida: segmento (dois pontos) ou área (três ou mais). */
  static daVariavel(v        )       {
    const pts = pontosDaVariavel(v);
    return pts.length === 2 ? Poli.medida(pts[0], pts[1]) : Poli.area(pts);
  }

  ehZero()          { return this.termos.size === 0; }
  soma(o      )       {
    const t = new Map(this.termos);
    for (const [m, c] of o.termos) t.set(m, (t.get(m) ?? Numero.ZERO).soma(c));
    return new Poli(t);
  }
  escala(c        )       { return new Poli(new Map([...this.termos].map(([m, x]) => [m, x.mul(c)]))); }
  neg()       { return this.escala(Numero.inteiro(-1)); }
  sub(o      )       { return this.soma(o.neg()); }
  mul(o      )       {
    let out = Poli.ZERO;
    for (const [m, c] of this.termos) for (const [n, d] of o.termos) {
      const v = varsDe(m);
      for (const [x, e] of varsDe(n)) v.set(x, (v.get(x) ?? 0) + e);
      out = out.soma(new Poli(new Map([[monomioDe(v), c.mul(d)]])));
    }
    return out;
  }
  potencia(n        )       {
    let out = Poli.constante(Numero.UM);
    for (let i = 0; i < n; i++) out = out.mul(this);
    return out;
  }

  variaveis()              {
    const s = new Set        ();
    for (const m of this.termos.keys()) for (const v of varsDe(m).keys()) s.add(v);
    return s;
  }
  /** Constante, se não houver variáveis. */
  constante()                {
    if (this.termos.size === 0) return Numero.ZERO;
    if (this.termos.size === 1 && this.termos.has("")) return this.termos.get("") ;
    return null;
  }

  /** Troca as variáveis conhecidas pelos seus valores. */
  substitui(valores                             )       {
    let out = Poli.ZERO;
    for (const [m, c] of this.termos) {
      let coef = c;
      const resto = new Map                ();
      for (const [v, e] of varsDe(m)) {
        const x = valores.get(v);
        if (x) for (let i = 0; i < e; i++) coef = coef.mul(x);
        else resto.set(v, e);
      }
      out = out.soma(new Poli(new Map([[monomioDe(resto), coef]])));
    }
    return out;
  }

  /** Coeficientes [c₀, c₁, c₂, …] de um polinômio numa só variável v. */
  coeficientesEm(v        )                  {
    const cs           = [];
    for (const [m, c] of this.termos) {
      const vs = varsDe(m);
      if ([...vs.keys()].some((x) => x !== v)) return null;
      const e = vs.get(v) ?? 0;
      while (cs.length <= e) cs.push(Numero.ZERO);
      cs[e] = cs[e].soma(c);
    }
    return cs;
  }

  /** Troca variáveis por polinômios. */
  substituiPoli(exprs                           )       {
    let out = Poli.ZERO;
    for (const [m, c] of this.termos) {
      let t = Poli.constante(c);
      for (const [v, e] of varsDe(m)) t = t.mul((exprs.get(v) ?? new Poli(new Map([[v, Numero.UM]]))).potencia(e));
      out = out.soma(t);
    }
    return out;
  }

  /** Se v só aparece sozinha e no grau 1 (c·v + resto, c constante), o
   *  polinômio que v vale para anular este: −resto/c. */
  isola(v        )              {
    let c                = null;
    let resto = Poli.ZERO;
    for (const [m, x] of this.termos) {
      const vs = varsDe(m);
      if (!vs.has(v)) { resto = resto.soma(new Poli(new Map([[m, x]]))); continue; }
      if (m !== v) return null;
      c = x;
    }
    return c ? resto.escala(c.inv().neg()) : null;
  }

  /** Homogêneo de grau 2 em exatamente duas variáveis u, w:
   *  [u, w, [c₀, c₁, c₂]] com a·u² + b·uw + c·w² = w²·(c₀ + c₁t + c₂t²), t = u/w. */
  homogeneo2()                                    {
    const vs = [...this.variaveis()].sort();
    if (vs.length !== 2) return null;
    const [u, w] = vs;
    const cs = [Numero.ZERO, Numero.ZERO, Numero.ZERO];
    for (const [m, x] of this.termos) {
      const e = varsDe(m);
      const [eu, ew] = [e.get(u) ?? 0, e.get(w) ?? 0];
      if (eu + ew !== 2 || e.size > 2) return null;
      cs[eu] = cs[eu].soma(x);
    }
    return [u, w, cs];
  }

  /** Um só termo (número vezes produto de medidas)? */
  ehMonomio()          { return this.termos.size === 1; }

  /** Tira o maior monômio que divide todos os termos (as medidas são
   *  positivas, então isso não muda se o polinômio se anula). */
  semFatorComum()       {
    if (this.termos.size === 0) return this;
    let comum                             = null;
    for (const m of this.termos.keys()) {
      const vs = varsDe(m);
      if (!comum) { comum = vs; continue; }
      for (const [v, e] of [...comum]) comum.set(v, Math.min(e, vs.get(v) ?? 0));
    }
    if (![...comum .values()].some((e) => e > 0)) return this;
    return new Poli(new Map([...this.termos].map(([m, c]) => {
      const vs = varsDe(m);
      for (const [v, e] of comum ) vs.set(v, (vs.get(v) ?? 0) - e);
      return [monomioDe(vs), c];
    })));
  }

  /** Se v aparece só no grau 1, this = a·v + b com a e b sem v: [a, b]. */
  linearEm(v        )                      {
    let a = Poli.ZERO, b = Poli.ZERO;
    for (const [m, c] of this.termos) {
      const vs = varsDe(m);
      const e = vs.get(v) ?? 0;
      if (e > 1) return null;
      if (e === 0) { b = b.soma(new Poli(new Map([[m, c]]))); continue; }
      vs.delete(v);
      a = a.soma(new Poli(new Map([[monomioDe(vs), c]])));
    }
    return a.ehZero() ? null : [a, b];
  }

  /** Múltiplo constante de outro: this = k·o para algum número k ≠ 0. */
  multiploDe(o      )                {
    if (this.ehZero() || o.ehZero() || this.termos.size !== o.termos.size) return null;
    const [m0, c0] = [...o.termos][0];
    const a = this.termos.get(m0);
    if (!a) return null;
    const k = a.div(c0);
    for (const [m, c] of o.termos) {
      const x = this.termos.get(m);
      if (!x || !x.igual(c.mul(k))) return null;
    }
    return k;
  }

  toString()         {
    if (this.ehZero()) return "0";
    return [...this.termos].map(([m, c]) => `${c}${m ? "·" + m : ""}`).join(" + ");
  }
}

/** Valor da variável que um polinômio numa só variável v (grau 1 ou 2)
 *  determina, sabendo que v é uma medida (positiva). null se não houver
 *  exatamente uma raiz positiva deste tipo. */
export function raizPositiva(p      , v        )                {
  const cs = p.coeficientesEm(v);
  return cs ? raizPositivaDe(cs) : null;
}

/** A única raiz positiva de c₀ + c₁x + c₂x² (grau 1 ou 2), ou null. */
export function raizPositivaDe(coefs          )                {
  const rs = raizesPositivasDe(coefs);
  return rs && rs.length === 1 ? rs[0] : null;
}

/** As raízes positivas (distintas) de c₀ + c₁x + c₂x², grau 1 ou 2; null se
 *  o grau for outro ou as raízes não forem deste tipo de número. */
export function raizesPositivasDe(coefs          )                  {
  const cs = [...coefs];
  while (cs.length && cs[cs.length - 1].ehZero()) cs.pop();
  if (cs.length === 2) {
    const x = cs[0].neg().div(cs[1]);
    return x.sinal() > 0 ? [x] : [];
  }
  if (cs.length === 3) {
    // a x² + b x + c = 0: x = (−b ± √(b² − 4ac)) / 2a
    const [c, b, a] = cs;
    const delta = b.mul(b).sub(a.mul(c).escala(new Racional(4n)));
    if (delta.sinal() < 0) return [];
    const r = delta.raizQuadrada();
    if (!r) return null;
    const dois_a = a.escala(new Racional(2n));
    const raizes = [b.neg().soma(r).div(dois_a), b.neg().sub(r).div(dois_a)].filter((x) => x.sinal() > 0);
    if (raizes.length === 2 && raizes[0].igual(raizes[1])) raizes.pop();
    return raizes;
  }
  return null;
}

// ── exibição e troca de pontos ─────────────────────────────────────────

/** Os dois pontos de uma variável ("AB", "A'B" → ["A'", "B"]). */
export function pontosDaVariavel(v        )           {
  return v.match(/[A-Z]'*/g) ?? [];
}

/** O polinômio em Pharos/LaTeX: |AB|^2+3|CD| - \sqrt{5}. */
export function poliTex(p      )         {
  if (p.ehZero()) return "0";
  const mon = (m        ) => m.split("*").map((f) => {
    const [v, e] = f.split("^");
    return `|${v}|${e ? `^${e}` : ""}`;
  }).join("\\cdot ");
  const termos = [...p.termos].sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a < b ? -1 : 1));
  return termos.map(([m, c], i) => {
    let neg = false, coef = c;
    if (c.termos.size === 1 && c.sinal() < 0) { neg = true; coef = c.neg(); }
    let s        ;
    if (m === "") s = coef.tex();
    else if (coef.igual(Numero.UM)) s = mon(m);
    else if (coef.termos.size > 1) s = `(${coef.tex()})${mon(m)}`;
    else s = `${coef.tex()}${mon(m)}`;
    return i === 0 ? (neg ? "-" : "") + s : (neg ? " - " : " + ") + s;
  }).join("");
}

/** Renomeia os pontos das variáveis (para o Análogo e os casos). */
export function renomeiaPoli(p      , troca                       )       {
  let out = Poli.ZERO;
  for (const [m, c] of p.termos) {
    let t = Poli.constante(c);
    if (m) for (const f of m.split("*")) {
      const [v, e] = f.split("^");
      const pts = pontosDaVariavel(v).map(troca);
      t = t.mul((pts.length === 2 ? Poli.medida(pts[0], pts[1]) : Poli.area(pts)).potencia(e ? Number(e) : 1));
    }
    out = out.soma(t);
  }
  return out;
}

// ── frações de polinômios ───────────────────────────────────────────────

/** n/d, com d sabidamente diferente de zero: produto de medidas e de
 *  valores de medidas, que são positivos. */
export class Fracao {
           n      ;
           d      ;
  constructor(n      , d      ) { this.n = n; this.d = d; }
  static de(p      )         { return new Fracao(p, Poli.constante(Numero.UM)); }
  soma(o        )         {
    if (this.d.sub(o.d).ehZero()) return new Fracao(this.n.soma(o.n), this.d);
    return new Fracao(this.n.mul(o.d).soma(o.n.mul(this.d)), this.d.mul(o.d));
  }
  mul(o        )         { return new Fracao(this.n.mul(o.n), this.d.mul(o.d)); }
  div(o        )         { return new Fracao(this.n.mul(o.d), this.d.mul(o.n)); }
  /** O valor, se não houver medidas desconhecidas. */
  valor()                {
    const [a, b] = [this.n.constante(), this.d.constante()];
    return a && b ? a.div(b) : null;
  }
}

/** Troca as variáveis pelas frações dadas. */
export function substituiFracao(p      , subst                             )         {
  let out = Fracao.de(Poli.ZERO);
  for (const [m, c] of p.termos) {
    let t = Fracao.de(Poli.constante(c));
    if (m) for (const f of m.split("*")) {
      const [v, e] = f.split("^");
      const x = subst.get(v) ?? Fracao.de(Poli.daVariavel(v));
      for (let i = 0; i < (e ? Number(e) : 1); i++) t = t.mul(x);
    }
    out = out.soma(t);
  }
  return out;
}
