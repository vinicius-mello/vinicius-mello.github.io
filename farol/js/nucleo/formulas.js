// Parser das fórmulas Pharos: o subconjunto de LaTeX usado nas demonstrações.
//
//   AB                 segmento           \Angle{ABC}   ângulo
//   \Area{ABC}         área               AB^2, {AB}^2  quadrado sobre AB
//   \perp              ângulo reto        a, b, \alpha  grandezas nomeadas
//   2\perp, \Area{ABCD}/2, a+b, a-b       combinações lineares
//   =  <  >  \lt  \gt  \leq  \geq  \neq   relações (em cadeia: a=b=c)
//   \triangle ABC = \triangle DEF          congruência (também \cong)
//   \triangle ABC < \triangle DEF          comparação de áreas
//   AB \parallel CD, \nparallel, AB \perp CD, C = D, C \neq D
//   C \in AB, C \notin AB               C está (não está) sobre a reta AB
//   \entre{A}{B}{C}                      B está entre A e C
//   \mesmolado{C}{D}{AB}                 C e D do mesmo lado da reta AB
//   \ladosopostos{C}{D}{AB}              C e D em lados opostos de AB
//   \tangente{AB}{O}{T}                  AB toca em T o círculo de centro O por T
//   \tocamfora{O}{P}{T}                  os círculos de centros O e P, por T, tocam-se por fora em T
//   \tocamdentro{O}{P}{T}                o de centro P toca por dentro, em T, o de centro O
//   \prop{AB}{CD}{EF}{GH}               AB está para CD como EF para GH (VI.16):
//                                        \Ret{AB}{GH} = \Ret{CD}{EF}
//   \bot                                 contradição
//   |AB| = 5, |AB|\cdot|CD| = 12, |AB|^2 + |BC|^2 = |AC|^2, |CE| = \sqrt{5},
//   |AE| = \frac{3}{4}|EB|, 2|ABC| = 12   medidas (capítulo da aritmetização):
//                                        |AB| de segmento, |ABC| de área;
//                                        números reais, com frações e raízes

import { Racional } from "./racional.js";
import { Numero, Poli } from "./numeros.js";
import {
                                         
  linearDe, somaLin, escalaLin, sorteLin,
} from "./termos.js";

                                            

                  
                                                          
                                                                          
                                                                            
                                                          
                                                         
                                                                
                                                   
                                                                           
                                                               
                                                                    
                                                                               
                        

/** Fatos co-exatos (diagramáticos), em oposição às relações entre grandezas. */
export const ehDiagramatico = (f      )          =>
  f.tipo === "sobre" || f.tipo === "entre" || f.tipo === "lado" || f.tipo === "pontos";

export class ErroFormula extends Error {}

// ── léxico ──────────────────────────────────────────────────────────────

            
                            
                            
                           
                           
                            

const GREGAS = new Set(["alpha", "beta", "gamma", "delta", "epsilon", "theta", "phi", "psi", "omega"]);
const ESPACOS = new Set([",", ";", "!", ":", " ", "quad", "qquad", "left", "right"]);

function lexico(texto        )          {
  const t          = [];
  let i = 0;
  while (i < texto.length) {
    const c = texto[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[A-Z]/.test(c)) {
      let v = c; i++;
      while (texto[i] === "'") { v += "'"; i++; }
      t.push({ k: "ponto", v });
    } else if (/[a-z]/.test(c)) {
      t.push({ k: "nome", v: c }); i++;
    } else if (/[0-9]/.test(c)) {
      let v = "";
      while (i < texto.length && /[0-9]/.test(texto[i])) v += texto[i++];
      t.push({ k: "num", v: BigInt(v) });
    } else if (c === "\\") {
      i++;
      if (i < texto.length && !/[a-zA-Z]/.test(texto[i])) {
        const s = texto[i++];
        if (!ESPACOS.has(s)) throw new ErroFormula(`comando desconhecido: \\${s}`);
        continue;
      }
      let v = "";
      while (i < texto.length && /[a-zA-Z]/.test(texto[i])) v += texto[i++];
      if (ESPACOS.has(v)) continue;
      if (GREGAS.has(v)) t.push({ k: "nome", v: `\\${v}` });
      else t.push({ k: "cmd", v });
    } else if (c === "°") {
      // 75° é o mesmo que 75^\circ
      t.push({ k: "sim", v: "^" }, { k: "cmd", v: "circ" }); i++;
    } else if ("=<>+-(){}/^|".includes(c)) {
      t.push({ k: "sim", v: c }); i++;
    } else {
      throw new ErroFormula(`caractere inesperado: "${c}"`);
    }
  }
  return t;
}

// ── sintaxe ─────────────────────────────────────────────────────────────

               
                                                    
                            
                                             

const RELACOES                         = {
  "=": "=", "<": "<", ">": ">", lt: "<", gt: ">", leq: "≤", le: "≤", geq: "≥", ge: "≥",
  neq: "≠", ne: "≠", cong: "≅", parallel: "∥", nparallel: "∦", perp: "⊥",
  in: "∈", notin: "∉",
};

class Leitor {
          pos = 0;
                   t         ;
                   fonte        ;
  constructor(t         , fonte        ) {
    this.t = t;
    this.fonte = fonte;
  }

          espia()                    { return this.t[this.pos]; }
          proximo()        {
    const x = this.t[this.pos++];
    if (!x) throw this.erro("fórmula incompleta");
    return x;
  }
          ehSim(v        )          { const x = this.espia(); return !!x && x.k === "sim" && x.v === v; }
          ehCmd(v        )          { const x = this.espia(); return !!x && x.k === "cmd" && x.v === v; }
          espera(v        )       {
    const x = this.proximo();
    if (!(x.k === "sim" && x.v === v)) throw this.erro(`esperava "${v}"`);
  }
  erro(msg        )              { return new ErroFormula(`${msg} em "${this.fonte}"`); }
  fim()          { return this.pos >= this.t.length; }

  /** Relação na posição atual (sem consumir), ou null. */
  relacao()                {
    const x = this.espia();
    if (!x) return null;
    if (x.k === "sim" && (x.v === "=" || x.v === "<" || x.v === ">")) return RELACOES[x.v];
    if (x.k === "cmd" && x.v in RELACOES) return RELACOES[x.v];
    return null;
  }
  consome()       { this.pos++; }

  /** Sequência de pontos, aceitando chaves no meio: P{Q}R, {PQ}. */
  pontos()          {
    const out          = [];
    for (;;) {
      const x = this.espia();
      if (x?.k === "ponto") { out.push(x.v); this.pos++; continue; }
      if (x?.k === "sim" && x.v === "{" && this.t[this.pos + 1]?.k === "ponto") {
        const salvo = this.pos;
        this.pos++;
        const dentro          = [];
        while (this.espia()?.k === "ponto") dentro.push((this.proximo()                ).v);
        if (this.ehSim("}")) { this.pos++; out.push(...dentro); continue; }
        this.pos = salvo;
      }
      return out;
    }
  }

          pontosEntreChaves()          {
    if (this.ehSim("{")) {
      this.pos++;
      if (this.ehCmd("triangle")) this.pos++;
      const p = this.pontos();
      this.espera("}");
      return p;
    }
    return this.pontos();
  }

  operando()           {
    if (this.ehCmd("triangle")) {
      this.pos++;
      const p = this.pontosEntreChaves();
      if (p.length !== 3) throw this.erro("triângulo precisa de três vértices");
      return { k: "tri", pts: p                          };
    }
    const inicio = this.pos;
    const x = this.espia();
    if (x?.k === "ponto") {
      const p = this.pontos();
      if (p.length === 1 && !this.continuaExpressao()) return { k: "ponto", p: p[0] };
      this.pos = inicio;
    }
    const lin = this.expressao();
    // um segmento isolado também serve como reta (para ∥ e ⊥)
    let seg                            ;
    const t = this.t.slice(inicio, this.pos);
    if (t.length === 2 && t.every((y) => y.k === "ponto")) seg = [t[0].v         , t[1].v         ];
    return { k: "expr", lin, seg };
  }

          continuaExpressao()          {
    return this.ehSim("+") || this.ehSim("-") || this.ehSim("^") || this.ehSim("/");
  }

  expressao()         {
    let sinal = Racional.UM;
    if (this.ehSim("-")) { this.pos++; sinal = sinal.neg(); }
    let total = escalaLin(this.termo(), sinal);
    for (;;) {
      if (this.ehSim("+")) { this.pos++; total = somaLin(total, this.termo()); }
      else if (this.ehSim("-")) { this.pos++; total = somaLin(total, this.termo(), Racional.UM.neg()); }
      else break;
    }
    sorteLin(total); // erro se misturar tipos
    return total;
  }

          termo()         {
    let coef = Racional.UM;
    const x = this.espia();
    if (x?.k === "num") { this.pos++; coef = new Racional(x.v); }
    // graus: n^\circ (ou n°) é n/90 do reto, como a calculadora de Grandezas
    // já trabalha com coeficientes racionais
    if (x?.k === "num" && this.graus()) return escalaLin(linearDe({ tipo: "reto" }), coef.div(new Racional(90n)));
    let lin        ;
    if (this.ehSim("(")) {
      this.pos++;
      lin = this.expressao();
      this.espera(")");
    } else {
      lin = linearDe(this.atomo());
    }
    if (this.ehSim("/")) {
      this.pos++;
      const d = this.proximo();
      if (d.k !== "num") throw this.erro("esperava um número depois de /");
      coef = coef.div(new Racional(d.v));
    }
    return escalaLin(lin, coef);
  }

  /** Consome ^\circ ou ^{\circ} depois de um número; diz se havia. */
          graus()          {
    const [a, b, c, d] = [0, 1, 2, 3].map((k) => this.t[this.pos + k]);
    const circ = (y        ) => y?.k === "cmd" && y.v === "circ";
    if (a?.k === "sim" && a.v === "^" && circ(b)) { this.pos += 2; return true; }
    if (a?.k === "sim" && a.v === "^" && b?.k === "sim" && b.v === "{" && circ(c) && d?.k === "sim" && d.v === "}") { this.pos += 4; return true; }
    return false;
  }

          atomo()           {
    const x = this.espia();
    if (!x) throw this.erro("fórmula incompleta");
    if (x.k === "cmd") {
      this.pos++;
      if (x.v === "Angle") {
        const p = this.pontosEntreChaves();
        if (p.length !== 3) throw this.erro("ângulo precisa de três pontos");
        if (p[0] === p[1] || p[2] === p[1]) throw this.erro("ângulo degenerado");
        return { tipo: "ang", a: p[0], v: p[1], b: p[2] };
      }
      if (x.v === "Area") {
        const p = this.pontosEntreChaves();
        if (p.length < 3) throw this.erro("área precisa de pelo menos três pontos");
        return { tipo: "area", pts: p };
      }
      if (x.v === "Ret") {
        // \Ret{AB}{CD}: o retângulo contido pelos segmentos AB e CD
        const [p, q] = [this.pontosEntreChaves(), this.pontosEntreChaves()];
        if (p.length !== 2 || q.length !== 2) throw this.erro("\\Ret{AB}{CD} precisa de dois segmentos");
        if (p[0] === p[1] || q[0] === q[1]) throw this.erro("segmento degenerado");
        return { tipo: "ret", a: p[0], b: p[1], c: q[0], d: q[1] };
      }
      if (x.v === "perp") return { tipo: "reto" };
      throw this.erro(`\\${x.v} não é uma grandeza`);
    }
    if (x.k === "nome") { this.pos++; return { tipo: "nome", nome: x.v }; }
    const p = this.pontosEntreChaves();
    if (p.length === 2) {
      if (p[0] === p[1]) throw this.erro("segmento degenerado");
      if (this.ehSim("^")) {
        this.pos++;
        const e = this.proximo();
        if (!(e.k === "num" && e.v === 2n)) throw this.erro("só o expoente 2 (quadrado) é aceito");
        return { tipo: "quad", a: p[0], b: p[1] };
      }
      return { tipo: "seg", a: p[0], b: p[1] };
    }
    if (p.length === 0) throw this.erro(`símbolo inesperado`);
    throw this.erro(`"${p.join("")}" não é uma grandeza (segmento tem dois pontos)`);
  }
}

function fatoDe(a          , rel        , b          , L        )       {
  if (a.k === "tri" || b.k === "tri") {
    if (a.k !== "tri" || b.k !== "tri") throw L.erro("triângulo comparado com outra coisa");
    if (rel === "=" || rel === "≅") return { tipo: "cong", t1: a.pts, t2: b.pts };
    const area = (t                       ) => linearDe({ tipo: "area", pts: t });
    if (rel === "<") return { tipo: "rel", op: "<", esq: area(a.pts), dir: area(b.pts) };
    if (rel === ">") return { tipo: "rel", op: "<", esq: area(b.pts), dir: area(a.pts) };
    throw L.erro(`relação ${rel} entre triângulos`);
  }
  if (rel === "∈" || rel === "∉") {
    if (a.k !== "ponto" || b.k !== "expr" || !b.seg) throw L.erro(`uso: C ${rel} AB (ponto e reta)`);
    return { tipo: "sobre", p: a.p, r: b.seg, neg: rel === "∉" };
  }
  if (a.k === "ponto" || b.k === "ponto") {
    if (a.k !== "ponto" || b.k !== "ponto") throw L.erro("ponto comparado com grandeza");
    if (rel === "=" || rel === "≠") return { tipo: "pontos", op: rel, a: a.p, b: b.p };
    throw L.erro(`relação ${rel} entre pontos`);
  }
  if (rel === "∥" || rel === "∦" || rel === "⊥") {
    if (!a.seg || !b.seg) throw L.erro(`${rel} exige duas retas (ex.: AB e CD)`);
    if (rel === "⊥") return { tipo: "perp", r: a.seg, s: b.seg };
    return { tipo: "paralelo", r: a.seg, s: b.seg, neg: rel === "∦" };
  }
  if (rel === "≅") throw L.erro("≅ só entre triângulos");
  const sa = sorteLin(a.lin), sb = sorteLin(b.lin);
  if (sa !== "?" && sb !== "?" && sa !== sb) throw L.erro(`comparação entre tipos diferentes (${sa} e ${sb})`);
  switch (rel) {
    case "=": return { tipo: "rel", op: "=", esq: a.lin, dir: b.lin };
    case "<": return { tipo: "rel", op: "<", esq: a.lin, dir: b.lin };
    case ">": return { tipo: "rel", op: "<", esq: b.lin, dir: a.lin };
    case "≤": return { tipo: "rel", op: "≤", esq: a.lin, dir: b.lin };
    case "≥": return { tipo: "rel", op: "≤", esq: b.lin, dir: a.lin };
    case "≠": return { tipo: "rel", op: "≠", esq: a.lin, dir: b.lin };
  }
  throw L.erro(`relação desconhecida ${rel}`);
}

function argumentos(t         , n        , fonte        )            {
  // \cmd{..}{..}{..}: n grupos de pontos entre chaves, e nada mais
  const grupos            = [];
  let i = 1;
  for (let g = 0; g < n; g++) {
    if (!(t[i]?.k === "sim" && t[i].v === "{")) throw new ErroFormula(`esperava {...} em "${fonte}"`);
    i++;
    const pts          = [];
    while (t[i]?.k === "ponto") pts.push((t[i++]                ).v);
    if (!(t[i]?.k === "sim" && t[i].v === "}")) throw new ErroFormula(`esperava } em "${fonte}"`);
    i++;
    grupos.push(pts);
  }
  if (i !== t.length) throw new ErroFormula(`sobra texto em "${fonte}"`);
  return grupos;
}

function predicado(t         , fonte        )                {
  const c = t[0];
  if (c?.k !== "cmd") return null;
  if (c.v === "bot") {
    if (t.length !== 1) throw new ErroFormula(`\bot sozinho em "${fonte}"`);
    return [{ tipo: "absurdo" }];
  }
  if (c.v === "entre") {
    const [a, b, cc] = argumentos(t, 3, fonte);
    if (![a, b, cc].every((g) => g.length === 1)) throw new ErroFormula(`\entre{A}{B}{C} usa um ponto por grupo em "${fonte}"`);
    return [{ tipo: "entre", a: a[0], b: b[0], c: cc[0] }];
  }
  if (c.v === "mesmolado" || c.v === "ladosopostos") {
    const [a, b, r] = argumentos(t, 3, fonte);
    if (a.length !== 1 || b.length !== 1 || r.length !== 2) throw new ErroFormula(`uso: \\${c.v}{C}{D}{AB} em "${fonte}"`);
    return [{ tipo: "lado", a: a[0], b: b[0], r: [r[0], r[1]], mesmo: c.v === "mesmolado" }];
  }
  if (c.v === "tocamfora" || c.v === "tocamdentro") {
    const [o, p, tt] = argumentos(t, 3, fonte);
    if (o.length !== 1 || p.length !== 1 || tt.length !== 1) throw new ErroFormula(`uso: \\${c.v}{O}{P}{T} em "${fonte}"`);
    return [{ tipo: "toque", o: o[0], p: p[0], t: tt[0], dentro: c.v === "tocamdentro" }];
  }
  if (c.v === "prop") {
    // proporção pela VI.16: AB : CD = EF : GH quando Ret(AB, GH) = Ret(CD, EF)
    const g = argumentos(t, 4, fonte);
    if (!g.every((x) => x.length === 2)) throw new ErroFormula(`uso: \\prop{AB}{CD}{EF}{GH} (quatro segmentos) em "${fonte}"`);
    const [[a, b], [c, d], [e, f], [gg, h]] = g;
    return [{ tipo: "rel", op: "=", esq: linearDe({ tipo: "ret", a, b, c: gg, d: h }), dir: linearDe({ tipo: "ret", a: c, b: d, c: e, d: f }) }];
  }
  if (c.v === "tangente") {
    const [r, o, tt] = argumentos(t, 3, fonte);
    if (r.length !== 2 || o.length !== 1 || tt.length !== 1) throw new ErroFormula(`uso: \tangente{AB}{O}{T} em "${fonte}"`);
    return [{ tipo: "tangente", r: [r[0], r[1]], o: o[0], t: tt[0] }];
  }
  return null;
}

// ── medidas: |AB| e números ─────────────────────────────────────────────

class LeitorNum {
          pos = 0;
                   t         ;
                   fonte        ;
  constructor(t         , fonte        ) { this.t = t; this.fonte = fonte; }

  erro(msg        )              { return new ErroFormula(`${msg} em "${this.fonte}"`); }
          espia()                    { return this.t[this.pos]; }
          ehSim(v        )          { const x = this.espia(); return !!x && x.k === "sim" && x.v === v; }
          ehCmd(v        )          { const x = this.espia(); return !!x && x.k === "cmd" && x.v === v; }
          espera(v        )       {
    const x = this.t[this.pos++];
    if (!(x?.k === "sim" && x.v === v)) throw this.erro(`esperava "${v}"`);
  }
  fim()          { return this.pos >= this.t.length; }

  relacao()                {
    const x = this.espia();
    if (!x) return null;
    if (x.k === "sim" && (x.v === "=" || x.v === "<" || x.v === ">")) return RELACOES[x.v];
    if (x.k === "cmd" && ["lt", "gt", "leq", "le", "geq", "ge", "neq", "ne"].includes(x.v)) return RELACOES[x.v];
    return null;
  }
  consome()       { this.pos++; }

  expressao()       {
    let neg = false;
    if (this.ehSim("-")) { this.pos++; neg = true; }
    let total = this.termo();
    if (neg) total = total.neg();
    for (;;) {
      if (this.ehSim("+")) { this.pos++; total = total.soma(this.termo()); }
      else if (this.ehSim("-")) { this.pos++; total = total.sub(this.termo()); }
      else return total;
    }
  }

          comecaFator()          {
    const x = this.espia();
    if (!x) return false;
    if (x.k === "num") return true;
    if (x.k === "sim") return x.v === "|" || x.v === "(" || x.v === "{";
    return x.k === "cmd" && (x.v === "sqrt" || x.v === "frac");
  }

          termo()       {
    let p = this.fator();
    for (;;) {
      if (this.ehCmd("cdot") || this.ehCmd("times")) { this.pos++; p = p.mul(this.fator()); }
      else if (this.ehSim("/")) {
        this.pos++;
        const d = this.fator().constante();
        if (!d || d.ehZero()) throw this.erro("só se divide por um número diferente de zero");
        p = p.escala(d.inv());
      } else if (this.comecaFator()) p = p.mul(this.fator());
      else return p;
    }
  }

          fator()       {
    const b = this.base();
    if (!this.ehSim("^")) return b;
    this.pos++;
    let x = this.t[this.pos++];
    let chave = false;
    if (x?.k === "sim" && x.v === "{") { chave = true; x = this.t[this.pos++]; }
    if (x?.k !== "num") throw this.erro("expoente deve ser um número natural");
    if (chave) this.espera("}");
    return b.potencia(Number(x.v));
  }

          constante(p      , o_que        )         {
    const c = p.constante();
    if (!c) throw this.erro(`${o_que} deve ser um número, sem medidas`);
    return c;
  }

          base()       {
    const x = this.t[this.pos++];
    if (!x) throw this.erro("fórmula incompleta");
    if (x.k === "num") return Poli.constante(Numero.inteiro(x.v));
    if (x.k === "sim" && x.v === "|") {
      const pts          = [];
      while (this.espia()?.k === "ponto") pts.push((this.t[this.pos++]                ).v);
      if (this.ehSim("{")) { // |{AB}|
        this.pos++;
        while (this.espia()?.k === "ponto") pts.push((this.t[this.pos++]                ).v);
        this.espera("}");
      }
      this.espera("|");
      if (new Set(pts).size !== pts.length || pts.length < 2)
        throw this.erro("|AB| é a medida de um segmento; |ABC|, |ABCD|, … a de uma área");
      return pts.length === 2 ? Poli.medida(pts[0], pts[1]) : Poli.area(pts);
    }
    if (x.k === "sim" && (x.v === "(" || x.v === "{")) {
      const e = this.expressao();
      this.espera(x.v === "(" ? ")" : "}");
      return e;
    }
    if (x.k === "cmd" && x.v === "sqrt") {
      this.espera("{");
      const c = this.constante(this.expressao(), "o radicando");
      this.espera("}");
      if (!c.ehRacional() || c.sinal() < 0) throw this.erro("só raízes de números racionais não negativos");
      return Poli.constante(Numero.raiz(c.racional()));
    }
    if (x.k === "cmd" && x.v === "frac") {
      this.espera("{");
      const n = this.expressao();
      this.espera("}");
      this.espera("{");
      const d = this.constante(this.expressao(), "o denominador");
      this.espera("}");
      if (d.ehZero()) throw this.erro("denominador zero");
      return n.escala(d.inv());
    }
    if (x.k === "ponto") throw this.erro("numa conta, o segmento AB entra pela sua medida |AB|");
    throw this.erro("símbolo inesperado numa conta");
  }
}

function lerNumerica(tokens         , texto        )         {
  const L = new LeitorNum(tokens, texto);
  const lados         = [L.expressao()];
  const rels           = [];
  for (;;) {
    const rel = L.relacao();
    if (!rel) break;
    L.consome();
    rels.push(rel);
    lados.push(L.expressao());
  }
  if (!L.fim()) throw L.erro("sobra texto depois da fórmula");
  if (rels.length === 0) throw L.erro("a fórmula não afirma nada (falta uma relação)");
  return rels.map((rel, i)       => {
    const [a, b] = [lados[i], lados[i + 1]];
    switch (rel) {
      case "=": return { tipo: "num", op: "=", esq: a, dir: b };
      case "<": return { tipo: "num", op: "<", esq: a, dir: b };
      case ">": return { tipo: "num", op: "<", esq: b, dir: a };
      case "≤": return { tipo: "num", op: "≤", esq: a, dir: b };
      case "≥": return { tipo: "num", op: "≤", esq: b, dir: a };
      default: return { tipo: "num", op: "≠", esq: a, dir: b };
    }
  });
}

/** Lê uma fórmula (sem os $) e devolve os fatos que ela afirma. */
export function lerFormula(texto        )         {
  const tokens = lexico(texto);
  const pred = predicado(tokens, texto);
  if (pred) return pred;
  if (tokens.some((x) => (x.k === "sim" && x.v === "|") || (x.k === "cmd" && ["sqrt", "frac", "cdot", "times"].includes(x.v))))
    return lerNumerica(tokens, texto);
  const nome = tokens.every((x) => x.k === "ponto" || (x.k === "sim" && "{}".includes(x.v))
    || (x.k === "cmd" && x.v === "triangle"));
  if (nome) throw new ErroFormula(`a fórmula não afirma nada (falta uma relação) em "${texto}"`);
  const L = new Leitor(tokens, texto);
  const operandos             = [L.operando()];
  const rels           = [];
  for (;;) {
    const rel = L.relacao();
    if (!rel) break;
    L.consome();
    rels.push(rel);
    operandos.push(L.operando());
  }
  if (!L.fim()) throw L.erro("sobra texto depois da fórmula");
  if (rels.length === 0) throw L.erro("a fórmula não afirma nada (falta uma relação)");
  return rels.map((rel, i) => fatoDe(operandos[i], rel, operandos[i + 1], L));
}

/** Extrai as fórmulas $...$ de um texto Markdown. */
export function formulasDoTexto(texto        )           {
  return [...texto.matchAll(/\$([^$]+)\$/g)].map((m) => m[1]);
}
