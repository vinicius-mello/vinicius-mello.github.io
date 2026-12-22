// Verificador de demonstrações Pharos (versão 1).
//
// Percorre a demonstração linha a linha, mantendo:
//   - o diagrama (fatos co-exatos, motor do Sistema E);
//   - os fatos de cada linha (para as referências);
//   - as caixas de suposição abertas (redução ao absurdo).
// Para cada construção, confere as obrigações e acrescenta os objetos e
// fatos que ela produz; para cada afirmação, aplica as regras citadas.
// Uma linha recusada continua disponível para as seguintes (o erro não se
// propaga em cascata), mas a demonstração só é aceita sem nenhum erro.

import { Numero, Poli, Fracao, substituiFracao, raizesPositivasDe, raizPositivaDe, poliTex, renomeiaPoli, pontosDaVariavel } from "./numeros.js";
import { Racional } from "./racional.js";
import {
                                         
  chave, grandezaDeChave, linearDe, subLin, somaLin, linearTex,
} from "./termos.js";
import {            lerFormula, formulasDoTexto, ehDiagramatico } from "./formulas.js";
import {
                               diferenca, nc1, nc2, nc2Monotonia, nc5, ord,
  consequenciaLinear, inconsistentes, fatoTex,
} from "./grandezas.js";
import {
  Diagrama, ErroDiagrama,              
  sobre, dentro, entre, mesmoLado, diferente, corta, nao,
} from "./diagrama.js";
import {                                  } from "./pharos.js";
import {                               lerJustificativa } from "./justificativas.js";
import {
                                lerConstrucao, textoConstrucao, novosDe,
  lerDado, pontosDoDado, lerConstruir,
} from "./construcoes.js";

// ── resultados ─────────────────────────────────────────────────────────

                                                       
                              
            
                           
                                                     
                        
              
                      
                          
  
                                                                              
                         
             
              
                           
                         
                                                                              
  

/** As proposições disponíveis para citação e construção. */
export class Biblioteca {
           props = new Map                    ();
  adiciona(p            ) { this.props.set(p.id, p); }
  get(id        ) { return this.props.get(id); }
}

class Recusa extends Error {}

// ── fatos: comparação, negação, expansão ───────────────────────────────

const ehRel = (f      )               => f.tipo === "rel";
const PERMS3                             = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]];

function mesmoFato(a      , b      )          {
  if (a.tipo === "rel" && b.tipo === "rel") {
    if (a.op !== b.op) return false;
    const da = diferenca(a), db = diferenca(b);
    if (subLin(da, db).size === 0) return true;
    return (a.op === "=" || a.op === "≠") && somaLin(da, db).size === 0;
  }
  if (a.tipo === "num" && b.tipo === "num") {
    if (a.op !== b.op) return false;
    const da = a.esq.sub(a.dir), db = b.esq.sub(b.dir);
    if (da.sub(db).ehZero()) return true;
    return (a.op === "=" || a.op === "≠") && da.soma(db).ehZero();
  }
  if (a.tipo === "cong" && b.tipo === "cong") {
    for (const [x, y] of [[b.t1, b.t2], [b.t2, b.t1]]) for (const p of PERMS3) {
      if (p.every((j, i) => a.t1[i] === x[j] && a.t2[i] === y[j])) return true;
    }
    return false;
  }
  if (a.tipo === "pontos" && b.tipo === "pontos")
    return a.op === b.op && ((a.a === b.a && a.b === b.b) || (a.a === b.b && a.b === b.a));
  if (a.tipo === "perp" && b.tipo === "perp") {
    const mesma = (r                , s                ) => (r[0] === s[0] && r[1] === s[1]) || (r[0] === s[1] && r[1] === s[0]);
    return (mesma(a.r, b.r) && mesma(a.s, b.s)) || (mesma(a.r, b.s) && mesma(a.s, b.r));
  }
  if (a.tipo === "toque" && b.tipo === "toque")
    return a.dentro === b.dentro && a.t === b.t && ((a.o === b.o && a.p === b.p) || (!a.dentro && a.o === b.p && a.p === b.o));
  if (a.tipo === "tangente" && b.tipo === "tangente")
    return a.o === b.o && a.t === b.t && [...a.r].sort().join() === [...b.r].sort().join();
  if (a.tipo === "paralelo" && b.tipo === "paralelo") {
    const mesma = (r                , s                ) => (r[0] === s[0] && r[1] === s[1]) || (r[0] === s[1] && r[1] === s[0]);
    return a.neg === b.neg && ((mesma(a.r, b.r) && mesma(a.s, b.s)) || (mesma(a.r, b.s) && mesma(a.s, b.r)));
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

/** As sete igualdades contidas numa congruência (seis partes e a área). */
function partesCong(f                                 )            {
  const [A, B, C] = f.t1, [D, E, F] = f.t2;
  const eq = (g          , h          )          => ({ tipo: "rel", op: "=", esq: linearDe(g), dir: linearDe(h) });
  const s = (a       , b       )           => ({ tipo: "seg", a, b });
  const ang = (a       , v       , b       )           => ({ tipo: "ang", a, v, b });
  return [
    eq(s(A, B), s(D, E)), eq(s(B, C), s(E, F)), eq(s(C, A), s(F, D)),
    eq(ang(B, A, C), ang(E, D, F)), eq(ang(A, B, C), ang(D, E, F)), eq(ang(A, C, B), ang(D, F, E)),
    eq({ tipo: "area", pts: [A, B, C] }, { tipo: "area", pts: [D, E, F] }),
  ];
}

/** Negação de um fato (para a redução ao absurdo). */
function negacao(f      )         {
  switch (f.tipo) {
    case "rel":
      if (f.op === "<") return [{ tipo: "rel", op: "≤", esq: f.dir, dir: f.esq }];
      if (f.op === "≤") return [{ tipo: "rel", op: "<", esq: f.dir, dir: f.esq }];
      if (f.op === "≠") return [{ ...f, op: "=" }];
      return [{ ...f, op: "≠" }];
    case "num":
      if (f.op === "<") return [{ tipo: "num", op: "≤", esq: f.dir, dir: f.esq }];
      if (f.op === "≤") return [{ tipo: "num", op: "<", esq: f.dir, dir: f.esq }];
      return [{ ...f, op: f.op === "≠" ? "=" : "≠" }];
    case "pontos": return [{ ...f, op: f.op === "=" ? "≠" : "=" }];
    case "paralelo": return [{ ...f, neg: !f.neg }];
    case "sobre": return [{ ...f, neg: !f.neg }];
    case "lado": return [{ ...f, mesmo: !f.mesmo }];
    default: throw new Recusa(`não sei negar ${JSON.stringify(f)}`);
  }
}

// ── o verificador ──────────────────────────────────────────────────────

                                                                               
              
                 
                             
                                                                            
                                                             
                    
                                                                          
  
/** Estado ao fim de um caso, guardado até a conclusão do grupo. */
                
                 
                                                      
                     
                              
                                                                     
                                                              
                                                           
  
                                                                                                               

/** Troca nomes de pontos (e de círculos) num texto Pharos, sem tocar em
 *  comandos LaTeX (\Angle) nem em nomes de proposições (I.3). */
export function trocaPontos(texto        , troca                     )         {
  if (troca.size === 0) return texto;
  return texto.replace(/\\[a-zA-Z]+|[IVX]+\.\d+[a-z]*|[A-Z]'*\d+|[A-Z]'*/g, (t) =>
    t.startsWith("\\") || /^[IVX]+\.\d/.test(t) ? t : troca.get(t) ?? t);
}

export class Verificador {
          d = new Diagrama();
          linhas = new Map                   ();
          hipoteses           = [];
          caixas          = [];
          circulos = new Map                ();
                   prop            ;
                   bib            ;
          obrigacoes              = [];
          iguais = new Map                (); // pontos identificados (caso "A = C")
          trocasAtivas                        = []; // trocas dos Análogos em reaplicação
          grupos = new Map               ();

  constructor(prop            , bib            ) {
    this.prop = prop;
    this.bib = bib;
  }

  // ── diagrama ────────────────────────────────────────────────────────
          consulta(l         )          {
    this.d.fecho();
    return this.d.vale(l);
  }
          reta(r                )         {
    try { return this.d.retaPor(r[0], r[1]); }
    catch (e) {
      if (e instanceof ErroDiagrama) throw new Recusa(e.message);
      throw e;
    }
  }
  /** Literais do diagrama equivalentes a um fato co-exato. */
          literais(f      )            {
    switch (f.tipo) {
      case "sobre": { const l = sobre(f.p, this.reta(f.r)); return [f.neg ? nao(l) : l]; }
      case "entre": return [entre(f.a, f.b, f.c)];
      case "lado": {
        const r = this.reta(f.r);
        const l = mesmoLado(f.a, f.b, r);
        return f.mesmo ? [l] : [nao(l), nao(sobre(f.a, r)), nao(sobre(f.b, r))];
      }
      case "pontos":
        if (f.op === "≠") return [diferente(f.a, f.b)];
        throw new Recusa("igualdade de pontos não é um fato do diagrama");
      case "paralelo": {
        const l = corta(this.reta(f.r), this.reta(f.s));
        return [f.neg ? l : nao(l)];
      }
      default: throw new Recusa("não é um fato do diagrama");
    }
  }
          afirmaNoDiagrama(f      , origem        ) {
    // grandezas são positivas: o segmento XY e o ângulo XYZ pressupõem pontos distintos
    const distintos = (x       , y       ) => {
      if (x !== y && this.d.tipo(x) === "ponto" && this.d.tipo(y) === "ponto" && !this.d.vale(diferente(x, y)))
        this.d.afirma(diferente(x, y), `${origem}: grandeza positiva`);
    };
    const grandezas = f.tipo === "rel" ? [...f.esq.keys(), ...f.dir.keys()].map(grandezaDeChave)
      : f.tipo === "cong" ? partesCong(f).flatMap((p) => [...p.esq.keys(), ...p.dir.keys()].map(grandezaDeChave)) : [];
    if (f.tipo === "num") for (const v of [...f.esq.variaveis(), ...f.dir.variaveis()]) {
      const ps = pontosDaVariavel(v);
      if (ps.length === 2) distintos(ps[0], ps[1]);
    }
    for (const g of grandezas) {
      if (g.tipo === "seg" || g.tipo === "quad") distintos(g.a, g.b);
      if (g.tipo === "ret") { distintos(g.a, g.b); distintos(g.c, g.d); }
      if (g.tipo === "ang") { distintos(g.a, g.v); distintos(g.b, g.v); }
    }
    // um ângulo afirmado é um ângulo de verdade (maior que zero e menor que
    // dois retos): seus três pontos não estão numa reta
    if (f.tipo === "rel" && !this.semAnguloPlano) {
      for (const g of grandezas) {
        if (g.tipo !== "ang" || g.a === g.b) continue;
        try {
          const r = this.reta([g.v, g.b]);
          if (!this.d.vale(nao(sobre(g.a, r)))) this.d.afirma(nao(sobre(g.a, r)), `${origem}: ângulo`);
        } catch { /* pontos ainda não distintos */ }
      }
    }
    // uma reta nomeada por dois pontos (AB ∥ CD, AB ⊥ CD) pressupõe pontos distintos
    if (f.tipo === "paralelo" || f.tipo === "perp") { distintos(f.r[0], f.r[1]); distintos(f.s[0], f.s[1]); }
    if (f.tipo === "paralelo") { for (const l of this.literais(f)) this.d.afirma(l, origem); return; }
    if (f.tipo === "toque") { distintos(f.o, f.t); distintos(f.p, f.t); return; }
    if (f.tipo === "tangente") {
      distintos(f.r[0], f.r[1]); distintos(f.o, f.t);
      this.d.afirma(sobre(f.t, this.reta(f.r)), origem);
      return;
    }
    if (!ehDiagramatico(f) || (f.tipo === "pontos" && f.op === "=")) return;
    for (const l of this.literais(f)) this.d.afirma(l, origem);
  }
          textoLiteral(l         )         {
    const n = l.neg ? "não " : "";
    switch (l.p) {
      case "sobre": return `${l.a} ${n}está sobre ${l.x}`;
      case "dentro": return `${l.a} ${n}é interior a ${l.c}`;
      case "centro": return `${l.a} ${n}é centro de ${l.c}`;
      case "entre": return `${l.b} ${n}está entre ${l.a} e ${l.c}`;
      case "mesmoLado": return `${l.a} e ${l.b} ${n}estão do mesmo lado de ${l.r}`;
      case "diferente": return l.neg ? `${l.a} = ${l.b}` : `${l.a} ≠ ${l.b}`;
      case "corta": return `${l.x} e ${l.y} ${l.neg ? "não " : ""}se cortam`;
    }
  }
  /** Registra e confere uma obrigação co-exata. */
  /** Vale pelo fecho ou, por absurdo, porque a negação contradiz o diagrama. */
  /** Estado (fatos métricos, pontos, círculos) em que a incidência métrica já foi feita. */
  // a chave vale para um diagrama: restaurado um diagrama salvo (fim de caso ou
  // de absurdo), as posições têm de ser passadas de novo
          incidenciaFeita = "";
          incidenciaDiagrama          = null;
  /** Desliga a não colinearidade dos ângulos afirmados (diagnóstico). */
  semAnguloPlano = false;
  /** T-Círc no sentido inverso da Def. 15: um ponto cuja distância ao centro
   *  é igual ao raio está sobre o círculo, e, se é menor, é interior. Passa ao
   *  diagrama as posições que as grandezas já garantem (Livro III: pontos
   *  dados "sobre o círculo" por raios iguais). Devolve se algo mudou. */
          incidenciaMetrica()          {
    const circulos = this.d.objetos("circulo"), pontos = this.d.objetos("ponto");
    const fm = this.fatosMetricos();
    const chave = `${fm.length}:${pontos.length}:${circulos.length}`;
    if (chave === this.incidenciaFeita && this.incidenciaDiagrama === this.d) return false;
    this.incidenciaFeita = chave;
    this.incidenciaDiagrama = this.d;
    let mudou = false;
    for (const c of circulos) {
      const o = this.d.centroDe(c);
      const ps = this.d.pontosSobre(c);
      if (!o || ps.length === 0) continue;
      const raio = linearDe({ tipo: "seg", a: o, b: ps[0] });
      for (const p of pontos) {
        if (p === o || this.d.vale(sobre(p, c)) || this.d.vale(dentro(p, c)) || !this.d.dif(p, o)) continue;
        const alvo          = { tipo: "rel", op: "=", esq: linearDe({ tipo: "seg", a: o, b: p }), dir: raio };
        if (consequenciaLinear([...fm, ...this.raios()], alvo).ok) { this.d.afirma(sobre(p, c), "T-Círc"); mudou = true; }
        else if (this.interiorMetrico(p, c)) { this.d.afirma(dentro(p, c), "T-Círc"); mudou = true; }
      }
    }
    if (mudou) this.d.fecho();
    return mudou;
  }
          consultaForte(l         )          {
    this.d.fecho();
    if (this.d.vale(l)) return true;
    if (this.incidenciaMetrica() && this.d.vale(l)) return true;
    let provado = this.d.valePorAbsurdo(l);
    if (!provado && l.p === "mesmoLado" && !l.neg) provado = this.interiorPorSoma(l.a, l.b, l.r);
    if (!provado && l.p === "entre" && !l.neg) {
      // por casos: três pontos distintos e colineares; refutadas as outras duas ordens, vale esta
      const { a, b, c } = l;
      try {
        const dif = (x       , y       ) => this.d.dif(x, y) || this.difMetrico(x, y);
        const refuta = (x       , y       , z       ) => this.d.refuta(entre(x, y, z)) || this.refutaEntreMetrico(x, y, z);
        if (dif(a, b) && dif(b, c) && dif(a, c) && this.d.vale(sobre(c, this.reta([a, b]))))
          provado = refuta(b, a, c) && refuta(a, c, b);
      } catch { provado = false; }
    }
    if (!provado) return false;
    this.d.afirma(l, "Diagrama (por absurdo)"); // provado: passa a fazer parte do diagrama
    return true;
  }
  /** T-Âng (interior pela soma): se A e B estão em lados opostos da reta VP
   *  e ∠AVP + ∠PVB < 2⊥, então P é interior ao ângulo AVB; em particular P e B
   *  estão do mesmo lado de VA. Procura V e A na reta r para mesmoLado(x, y, r). */
          interiorPorSoma(x       , y       , r        )          {
    const naReta = this.d.pontosSobre(r);
    if (naReta.length < 2) return false;
    const fm = this.fatosMetricos();
    const doisRetos = linearDe({ tipo: "reto" }, new Racional(2));
    for (const [P, B] of [[x, y], [y, x]]) for (const V of naReta) for (const A of naReta) {
      if (V === A || P === V || B === V || !this.d.dif(V, A) || !this.d.dif(P, V) || !this.d.dif(B, V)) continue;
      let vp        ;
      try { vp = this.reta([V, P]); } catch { continue; }
      if (!this.consultaForte(nao(sobre(A, vp))) || !this.consultaForte(nao(sobre(B, vp))) || !this.consultaForte(nao(mesmoLado(A, B, vp)))) continue;
      const soma = somaLin(linearDe({ tipo: "ang", a: A, v: V, b: P }), linearDe({ tipo: "ang", a: P, v: V, b: B }));
      if (!consequenciaLinear(fm, { tipo: "rel", op: "<", esq: soma, dir: doisRetos }).ok) continue;
      this.d.afirma(mesmoLado(P, B, r), "T-Âng (soma menor que dois retos)");
      this.d.afirma(mesmoLado(P, A, vp), "T-Âng (soma menor que dois retos)");
      return true;
    }
    return false;
  }
  /** Y entre X e Z contradiz as grandezas conhecidas (com XZ = XY + YZ)? */
          refutaEntreMetrico(x       , y       , z       )          {
    const seg = (a       , b       ) => linearDe({ tipo: "seg", a, b });
    const extra          = { tipo: "rel", op: "=", esq: somaLin(seg(x, y), seg(y, z)), dir: seg(x, z) };
    const fm = [...this.fatosMetricos(), extra];
    const termos = new Set        ();
    for (const f of fm) for (const k of [...f.esq.keys(), ...f.dir.keys()]) termos.add(k);
    return inconsistentes([...fm, ...this.transferencia(termos)]).ok;
  }
  /** X ≠ Y porque algum ponto P está a distâncias diferentes de X e de Y. */
          difMetrico(x       , y       )          {
    const seg = (a       , b       ) => linearDe({ tipo: "seg", a, b });
    const fm = this.fatosMetricos();
    for (const p of this.d.objetos("ponto")) {
      if (p === x || p === y || !this.d.dif(p, x) || !this.d.dif(p, y)) continue;
      const termos = new Set        ([chave({ tipo: "seg", a: p, b: x }), chave({ tipo: "seg", a: p, b: y })]);
      for (const f of fm) for (const k of [...f.esq.keys(), ...f.dir.keys()]) termos.add(k);
      const base = [...fm, ...this.transferencia(termos)];
      for (const [u, v] of [[x, y], [y, x]])
        if (consequenciaLinear(base, { tipo: "rel", op: "<", esq: seg(p, u), dir: seg(p, v) }).ok) {
          this.d.afirma(diferente(x, y), "Grandezas");
          return true;
        }
    }
    return false;
  }
  /** Dois fatos de paralelismo sobre as mesmas retas (nomeadas por pontos quaisquer delas). */
          mesmasRetas(a      , b      )          {
    if (a.tipo !== "paralelo" || b.tipo !== "paralelo" || a.neg !== b.neg) return false;
    try {
      const [ar, as, br, bs] = [a.r, a.s, b.r, b.s].map((x) => this.d.rep(this.reta(x)));
      return (ar === br && as === bs) || (ar === bs && as === br);
    } catch { return false; }
  }
          obriga(l         , alternativa                )          {
    const ok = this.consultaForte(l) || (alternativa ? alternativa() : false);
    this.obrigacoes.push({ texto: this.textoLiteral(l), ok });
    return ok;
  }
          obrigaMetrica(f         )          {
    const v = consequenciaLinear([...this.fatosMetricos(), ...this.transferencia(new Set([...f.esq.keys(), ...f.dir.keys()]))], f);
    this.obrigacoes.push({ texto: `$${fatoTex(f)}$`, ok: v.ok });
    return v.ok;
  }

  // ── fatos acessíveis ────────────────────────────────────────────────
          acessivel(n        )          {
    const info = this.linhas.get(n);
    if (!info) return false;
    const abertas = new Set(this.caixas.map((c) => c.inicio));
    return info.caixas.every((c) => abertas.has(c));
  }
          fatosMetricos()            {
    const out            = [];
    const junta = (fs        ) => {
      for (const f of fs) {
        if (ehRel(f)) out.push(f);
        else if (f.tipo === "cong") out.push(...partesCong(f));
      }
    };
    for (const h of this.hipoteses) junta(h.map((f) => this.norm(f)));
    for (const n of this.linhas.keys()) if (this.acessivel(n)) junta(this.linhas.get(n) .fatos.map((f) => this.norm(f)));
    return out;
  }
          fatosCitados(j               , n        )         {
    const out         = [];
    for (const r of j.refs) out.push(...this.fatosDaRef(r, n).map((f) => this.norm(f)));
    return out;
  }
  /** Aplica as identificações de pontos do caso corrente. */
          norm(f      )       { return this.iguais.size ? substitui(f, this.iguais) : f; }
          fatosDaRef(r     , n        )         {
    if (r.tipo === "hipotese") {
      if (r.n === undefined) return this.hipoteses.flat();
      const h = this.hipoteses[r.n - 1];
      if (!h) throw new Recusa(`não há hipótese ${r.n}`);
      return h;
    }
    if (r.n >= n) throw new Recusa(`a linha ${n} cita a linha (${r.n}), que não vem antes`);
    if (!this.linhas.has(r.n)) throw new Recusa(`não há linha (${r.n})`);
    if (!this.acessivel(r.n)) throw new Recusa(`a linha (${r.n}) está dentro de uma suposição já encerrada`);
    return this.linhas.get(r.n) .fatos;
  }
          expande(fs        )            {
    return fs.flatMap((f) => (ehRel(f) ? [f] : f.tipo === "cong" ? partesCong(f) : []));
  }

  // ── transferência (Diagrama ⇒ grandezas) e raios (Def. 15) ──────────
          noRaio(v       , x       , y       )          {
    if (x === y || this.consulta(entre(v, y, x)) || this.consulta(entre(v, x, y))) return true;
    // y na reta vx, distinto de v, e v não está entre x e y
    try {
      return this.d.dif(y, v) && this.d.dif(x, v) && this.consulta(sobre(y, this.reta([v, x]))) && this.consultaForte(nao(entre(x, v, y)));
    } catch { return false; }
  }
          interior(p       , a       , v       , b       )          {
    try {
      return this.consulta(mesmoLado(p, b, this.reta([v, a]))) && this.consulta(mesmoLado(p, a, this.reta([v, b])));
    } catch (e) { if (e instanceof Recusa) return false; throw e; }
  }
  /** Igualdades dadas pelo diagrama entre os termos indicados:
   *  T-Seg (AB + BC = AC), T-Semirreta e T-Âng (soma de ângulos). */
          transferencia(termos             )            {
    const out            = [];
    const eq = (e        , d        )          => ({ tipo: "rel", op: "=", esq: e, dir: d });
    const seg = (a       , b       ) => linearDe({ tipo: "seg", a, b });
    this.d.fecho();
    const vistos = new Set        ();
    for (const [a, b, c] of this.d.listaEntre()) {
      const k = [a, c].sort().join() + b;
      if (vistos.has(k)) continue;
      vistos.add(k);
      const ks = [chave({ tipo: "seg", a, b }), chave({ tipo: "seg", a: b, b: c }), chave({ tipo: "seg", a, b: c })];
      if (ks.some((x) => termos.has(x))) out.push(eq(somaLin(seg(a, b), seg(b, c)), seg(a, c)));
    }
    // T-Área: B entre A e C, P fora da reta AC ⇒ Área(PAB) + Área(PBC) = Área(PAC)
    const area = (a       , b       , c       ) => linearDe({ tipo: "area", pts: [a, b, c] });
    const temArea = [...termos].some((k) => k.startsWith("area:"));
    if (temArea) {
      const vistosA = new Set        ();
      for (const [a, b, c] of this.d.listaEntre()) {
        const kk = [a, c].sort().join() + b;
        if (vistosA.has(kk)) continue;
        vistosA.add(kk);
        let r        ;
        try { r = this.reta([a, c]); } catch { continue; }
        for (const p of this.d.objetos("ponto")) {
          if (!this.d.vale(nao(sobre(p, r)))) continue;
          const ks = [chave({ tipo: "area", pts: [p, a, b] }), chave({ tipo: "area", pts: [p, b, c] }), chave({ tipo: "area", pts: [p, a, c] })];
          if (ks.some((x) => termos.has(x))) out.push(eq(somaLin(area(p, a, b), area(p, b, c)), area(p, a, c)));
        }
      }
    }
    // quadrilátero: se B e D estão em lados opostos da diagonal AC,
    // Área(ABCD) = Área(ABC) + Área(ACD)
    for (const k of termos) {
      const g = grandezaDeChave(k);
      if (g.tipo !== "area" || g.pts.length !== 4) continue;
      const [p0, p1, p2, p3] = g.pts;
      for (const [a, b, c, d] of [[p0, p1, p2, p3], [p1, p2, p3, p0]]) {
        try {
          const diag = this.reta([a, c]);
          if (this.consultaForte(nao(mesmoLado(b, d, diag))) && this.consulta(nao(sobre(b, diag))) && this.consulta(nao(sobre(d, diag))))
            out.push(eq(linearDe(g), somaLin(area(a, b, c), area(a, c, d))));
        } catch { /* diagonal desconhecida */ }
      }
    }
    // quadrilátero convexo cortado por um segmento XY entre lados opostos
    // V0V1 e V2V3: Área(V0V1V2V3) = Área(V0XYV3) + Área(XV1V2Y)
    for (const k of termos) {
      const g = grandezaDeChave(k);
      if (g.tipo !== "area" || g.pts.length !== 4) continue;
      const v = g.pts;
      let convexo = false;
      try {
        convexo = this.consulta(nao(mesmoLado(v[1], v[3], this.reta([v[0], v[2]])))) && this.consulta(nao(sobre(v[1], this.reta([v[0], v[2]])))) &&
          this.consulta(nao(mesmoLado(v[0], v[2], this.reta([v[1], v[3]])))) && this.consulta(nao(sobre(v[0], this.reta([v[1], v[3]]))));
      } catch { convexo = false; }
      if (!convexo) continue;
      const entres = this.d.listaEntre();
      for (let i = 0; i < 2; i++) {
        const [V0, V1, V2, V3] = [v[i], v[(i + 1) % 4], v[(i + 2) % 4], v[(i + 3) % 4]];
        for (const [a, X, b] of entres) {
          if (a !== V0 || b !== V1) continue;
          for (const [c, Y, e] of entres) {
            if (c !== V2 || e !== V3) continue;
            out.push(eq(linearDe(g), somaLin(linearDe({ tipo: "area", pts: [V0, X, Y, V3] }), linearDe({ tipo: "area", pts: [X, V1, V2, Y] }))));
          }
        }
      }
    }
    const angs = [...termos].filter((k) => k.startsWith("ang:")).map((k) => grandezaDeChave(k)                                      );
    for (let i = 0; i < angs.length; i++) for (let j = 0; j < angs.length; j++) {
      const g = angs[i], h = angs[j];
      if (i >= j || g.v !== h.v) continue;
      if ((this.noRaio(g.v, g.a, h.a) && this.noRaio(g.v, g.b, h.b)) || (this.noRaio(g.v, g.a, h.b) && this.noRaio(g.v, g.b, h.a)))
        out.push(eq(linearDe(g), linearDe(h)));
    }
    for (const t of angs) for (const p1 of angs) for (const p2 of angs) {
      if (t === p1 || t === p2 || p1 === p2 || t.v !== p1.v || t.v !== p2.v) continue;
      // t = ∠AVB, p1 = ∠AVP, p2 = ∠PVB
      for (const [A, B] of [[t.a, t.b], [t.b, t.a]]) {
        const P = p1.a === A ? p1.b : p1.b === A ? p1.a : null;
        if (!P || P === B) continue;
        if (!((p2.a === P && p2.b === B) || (p2.b === P && p2.a === B))) continue;
        if (this.interior(P, A, t.v, B)) out.push(eq(somaLin(linearDe(p1), linearDe(p2)), linearDe(t)));
      }
    }
    return out;
  }
          raios()            {
    const out            = [];
    for (const c of this.d.objetos("circulo")) {
      const o = this.d.centroDe(c);
      if (!o) continue;
      const ps = this.d.pontosSobre(c);
      for (let i = 1; i < ps.length; i++)
        out.push({ tipo: "rel", op: "=", esq: linearDe({ tipo: "seg", a: o, b: ps[0] }), dir: linearDe({ tipo: "seg", a: o, b: ps[i] }) });
    }
    return out;
  }
  /** Os círculos se cortam porque um deles passa por um ponto interior e por
   *  um ponto exterior ao outro, conferidos pelas grandezas (T-Círc). */
          cortaMetrico(c1        , c2        )          {
    for (const [x, y] of [[c1, c2], [c2, c1]]) {
      const ps = this.d.pontosSobre(x);
      const dentro_ = ps.some((p) => this.consulta(dentro(p, y)) || this.interiorMetrico(p, y));
      const fora = ps.some((p) => (this.consulta(nao(dentro(p, y))) && this.consulta(nao(sobre(p, y)))) || this.exteriorMetrico(p, y));
      if (dentro_ && fora) return true;
    }
    return false;
  }

  /** P exterior ao círculo c pela métrica (T-Círc): OP > raio. */
          exteriorMetrico(p       , c        )          {
    const o = this.d.centroDe(c);
    const ps = this.d.pontosSobre(c);
    if (!o || ps.length === 0) return false;
    const alvo          = { tipo: "rel", op: "<", esq: linearDe({ tipo: "seg", a: o, b: ps[0] }), dir: linearDe({ tipo: "seg", a: o, b: p }) };
    const termos = new Set        ();
    for (const f of this.fatosMetricos()) for (const k of [...f.esq.keys(), ...f.dir.keys()]) termos.add(k);
    for (const k of [...alvo.esq.keys(), ...alvo.dir.keys()]) termos.add(k);
    const ok = consequenciaLinear([...this.fatosMetricos(), ...this.raios(), ...this.transferencia(termos)], alvo).ok;
    if (ok) { this.d.afirma(nao(dentro(p, c)), "T-Círc"); this.d.afirma(nao(sobre(p, c)), "T-Círc"); }
    return ok;
  }

  /** P interior ao círculo c pela métrica (T-Círc): OP < raio. */
          interiorMetrico(p       , c        )          {
    const o = this.d.centroDe(c);
    const ps = this.d.pontosSobre(c);
    if (!o || ps.length === 0) return false;
    const alvo          = { tipo: "rel", op: "<", esq: linearDe({ tipo: "seg", a: o, b: p }), dir: linearDe({ tipo: "seg", a: o, b: ps[0] }) };
    const termos = new Set        ();
    for (const f of this.fatosMetricos()) for (const k of [...f.esq.keys(), ...f.dir.keys()]) termos.add(k);
    for (const k of [...alvo.esq.keys(), ...alvo.dir.keys()]) termos.add(k);
    return consequenciaLinear([...this.fatosMetricos(), ...this.raios(), ...this.transferencia(termos)], alvo).ok;
  }

  // ── enunciado ───────────────────────────────────────────────────────
          declaraPonto(p       , distintoDeTodos         ) {
    if (this.d.tipo(p)) throw new Recusa(`${p} já existe`);
    const antigos = this.d.objetos("ponto");
    this.d.declara(p, "ponto");
    if (distintoDeTodos) for (const q of antigos) this.d.afirma(diferente(p, q), "ponto novo");
  }
          naoColineares(a       , b       , c       , origem        ) {
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      if (!this.d.vale(diferente(x, y))) this.d.afirma(diferente(x, y), origem);
    }
    for (const [x, y, z] of [[a, b, c], [b, c, a], [c, a, b]]) this.d.afirma(nao(sobre(z, this.reta([x, y]))), origem);
  }
          enunciado(erros          ) {
    for (const item of this.prop.dado) {
      try {
        const dado = lerDado(item.conteudo);
        for (const p of pontosDoDado(dado)) if (!this.d.tipo(p)) this.d.declara(p, "ponto");
        if (dado.k === "segmento") this.d.afirma(diferente(dado.a, dado.b), "dado");
        if (dado.k === "triangulo") this.naoColineares(...dado.pts, "dado (triângulo)");
        if (dado.k === "angulo") this.naoColineares(dado.a, dado.v, dado.b, "dado (ângulo)");
      } catch (e) { erros.push(`dado "${item.conteudo}": ${(e         ).message}`); }
    }
    for (const item of this.prop.hipotese) {
      try {
        const fs = formulasDoTexto(item.conteudo).flatMap(lerFormula);
        if (fs.length === 0) throw new Error("hipótese sem fórmula");
        this.hipoteses.push(fs);
        for (const f of fs) this.afirmaNoDiagrama(f, "hipótese");
      } catch (e) { this.hipoteses.push([]); erros.push(`hipótese "${item.conteudo}": ${(e         ).message}`); }
    }
  }

  // ── construções ─────────────────────────────────────────────────────
          exigeRegra(j               , ...regras          ) {
    if (!regras.some((r) => j.regras.includes(r)))
      throw new Recusa(`a justificativa deve citar ${regras.map((r) => r.replace("prop:", "Prop. ").replace(/^post(\d)$/, "Post. $1")).join(" ou ")}`);
  }
          objeto(o        )         {
    if ("reta" in o) return this.reta(o.reta);
    if (this.d.tipo(o.circulo) !== "circulo") throw new Recusa(`${o.circulo} não é um círculo`);
    return o.circulo;
  }

          construir(c            , j               , n        )         {
    const fatos         = [];
    const metrico = (s        )          => {
      const f = lerFormula(s)[0];
      if (!ehRel(f)) throw new Recusa(`esperava uma relação entre grandezas: ${s}`);
      return f;
    };
    switch (c.k) {
      case "segmentos":
        this.exigeRegra(j, "post1");
        for (const [a, b] of c.pares) if (this.obriga(diferente(a, b))) this.reta([a, b]);
        break;
      case "circulo":
        this.exigeRegra(j, "post3");
        this.obriga(diferente(c.centro, c.por));
        if (this.d.tipo(c.nome)) throw new Recusa(`${c.nome} já existe`);
        this.d.declara(c.nome, "circulo");
        this.d.afirma({ p: "centro", a: c.centro, c: c.nome }, `Post. 3 (${n})`);
        this.d.afirma(sobre(c.por, c.nome), `Post. 3 (${n})`);
        this.circulos.set(c.nome, n);
        break;
      case "prolongar": {
        this.obriga(diferente(c.a, c.b));
        if (c.com) {
          this.exigeRegra(j, "prop:I.3", "prop:I.2");
          const f = metrico(c.com);
          this.declaraPonto(c.novo, false);
          this.d.afirma(entre(c.a, c.b, c.novo), `(${n})`);
          fatos.push(f);
        } else {
          this.exigeRegra(j, "post2");
          this.declaraPonto(c.novo, true);
          this.d.afirma(entre(c.a, c.b, c.novo), `Post. 2 (${n})`);
        }
        break;
      }
      case "intersecao": {
        this.exigeRegra(j, "intersecao", "diagrama");
        const x = this.objeto(c.x), y = this.objeto(c.y);
        const circX = "circulo" in c.x, circY = "circulo" in c.y;
        if (circX && circY) {
          this.obriga(corta(x, y), () => this.cortaMetrico(x, y));
          this.declaraPonto(c.novo, false);
          this.d.afirma(sobre(c.novo, x), `(${n})`);
          this.d.afirma(sobre(c.novo, y), `(${n})`);
          if (c.lado) {
            const r = this.reta(c.lado.r);
            const [o1, o2] = [this.d.centroDe(x), this.d.centroDe(y)];
            if (!o1 || !o2 || !this.consulta(sobre(o1, r)) || !this.consulta(sobre(o2, r)))
              throw new Recusa("o lado só pode ser escolhido em relação à reta dos centros");
            this.obriga(nao(sobre(c.lado.ref, r)));
            this.d.afirma(nao(sobre(c.novo, r)), `(${n})`);
            this.d.afirma(c.lado.mesmo ? mesmoLado(c.novo, c.lado.ref, r) : nao(mesmoLado(c.novo, c.lado.ref, r)), `(${n})`);
          }
        } else if (circX || circY) {
          const [r, circ, rPts] = circX ? [y, x, (c.y                            ).reta] : [x, y, (c.x                            ).reta];
          if (c.semirreta) {
            // a reta por um ponto interior A corta o círculo dos dois lados de A
            const [a0, b0] = c.semirreta;
            this.obriga(sobre(a0, r));
            this.obriga(sobre(b0, r));
            this.obriga(dentro(a0, circ), () => this.interiorMetrico(a0, circ));
            this.declaraPonto(c.novo, false);
            this.d.afirma(sobre(c.novo, r), `(${n})`);
            this.d.afirma(sobre(c.novo, circ), `(${n})`);
            this.d.afirma(diferente(c.novo, a0), `(${n})`);
            if (c.novo !== b0) this.d.afirma(nao(entre(c.novo, a0, b0)), `(${n}): na semirreta`);
          } else if (c.entre) {
            // de um ponto interior a um exterior, o segmento corta o círculo
            const [x1, y1] = c.entre;
            this.obriga(sobre(x1, r));
            this.obriga(sobre(y1, r));
            this.obriga(dentro(x1, circ), () => this.interiorMetrico(x1, circ));
            const fora = () => this.exteriorMetrico(y1, circ);
            const okFora = this.consulta(nao(dentro(y1, circ))) && this.consulta(nao(sobre(y1, circ))) || fora();
            this.obrigacoes.push({ texto: `${y1} é exterior a ${circ}`, ok: okFora });
            this.declaraPonto(c.novo, false);
            this.d.afirma(sobre(c.novo, r), `(${n})`);
            this.d.afirma(sobre(c.novo, circ), `(${n})`);
            this.d.afirma(entre(x1, c.novo, y1), `(${n})`);
          } else if (c.alem) {
            const b = c.alem;
            const outro = rPts[0] !== b ? rPts[0] : rPts[1];
            this.obriga(sobre(b, r));
            this.obriga(dentro(b, circ), () => this.interiorMetrico(b, circ));
            this.declaraPonto(c.novo, false);
            this.d.afirma(sobre(c.novo, r), `(${n})`);
            this.d.afirma(sobre(c.novo, circ), `(${n})`);
            this.d.afirma(entre(outro, b, c.novo), `(${n})`);
          } else {
            this.obriga(corta(r, circ));
            this.declaraPonto(c.novo, false);
            this.d.afirma(sobre(c.novo, r), `(${n})`);
            this.d.afirma(sobre(c.novo, circ), `(${n})`);
          }
        } else {
          this.obriga(corta(x, y));
          this.declaraPonto(c.novo, false);
          this.d.afirma(sobre(c.novo, x), `(${n})`);
          this.d.afirma(sobre(c.novo, y), `(${n})`);
        }
        break;
      }
      case "ponto": {
        if (c.em) {
          this.obriga(diferente(c.em[0], c.em[1]));
          const r = this.reta(c.em);
          this.declaraPonto(c.novo, true);
          this.d.afirma(sobre(c.novo, r), `(${n})`);
        } else if (c.entre) {
          this.obriga(diferente(c.entre[0], c.entre[1]));
          this.declaraPonto(c.novo, true);
          this.d.afirma(entre(c.entre[0], c.novo, c.entre[1]), `(${n})`);
        } else if (c.fora) {
          const r = this.reta(c.fora);
          this.declaraPonto(c.novo, true);
          this.d.afirma(nao(sobre(c.novo, r)), `(${n})`);
        } else if (c.lado) {
          const r = this.reta(c.lado.r);
          this.obriga(nao(sobre(c.lado.ref, r)));
          this.declaraPonto(c.novo, true);
          this.d.afirma(nao(sobre(c.novo, r)), `(${n})`);
          this.d.afirma(c.lado.mesmo ? mesmoLado(c.novo, c.lado.ref, r) : nao(mesmoLado(c.novo, c.lado.ref, r)), `(${n})`);
        }
        break;
      }
      case "marcar": {
        this.exigeRegra(j, "prop:I.3");
        const f = metrico(c.com);
        const [a, b] = c.em;
        // a parte cortada precisa ser menor que o todo
        const parte = subLin(f.dir, linearDe({ tipo: "seg", a: c.novo, b: a })).size === 0 ? f.esq : f.dir;
        this.obrigaMetrica({ tipo: "rel", op: "<", esq: parte, dir: linearDe({ tipo: "seg", a, b }) });
        this.declaraPonto(c.novo, false);
        this.d.afirma(entre(a, c.novo, b), `Prop. I.3 (${n})`);
        fatos.push(f);
        break;
      }
      case "prop": fatos.push(...this.construirPorProposicao(c, j, n)); break;
      case "intersecao2": {
        // uma reta por um ponto interior corta o círculo em dois pontos
        this.exigeRegra(j, "intersecao", "diagrama");
        const r = this.reta(c.reta);
        const circ = this.objeto({ circulo: c.circulo });
        this.obriga(corta(r, circ));
        for (const p of c.novos) this.declaraPonto(p, false);
        for (const p of c.novos) { this.d.afirma(sobre(p, r), `(${n})`); this.d.afirma(sobre(p, circ), `(${n})`); }
        this.d.afirma(diferente(c.novos[0], c.novos[1]), `(${n}): dois pontos`);
        break;
      }
    }
    return fatos;
  }

          construirPorProposicao(c                                    , j               , n        )         {
    this.exigeRegra(j, `prop:${c.id}`);
    const P = this.bib.get(c.id);
    if (!P) throw new Recusa(`Prop. ${c.id} não encontrada`);
    if (P.versao !== 1 || P.tipo !== "problema") throw new Recusa(`Prop. ${c.id} não é um problema formalizado (versão 1)`);
    const dados = P.dado.map((d) => lerDado(d.conteudo));
    const vars = dados.flatMap(pontosDoDado);
    const novosP = P.construir.flatMap((x) => lerConstruir(x.conteudo));
    if (vars.length !== c.args.length) throw new Recusa(`Prop. ${c.id} recebe ${vars.length} pontos (${vars.join(", ")})`);
    if (novosP.length !== c.novos.length) throw new Recusa(`Prop. ${c.id} constrói ${novosP.length} ponto(s)`);
    const sigma = new Map                ();
    vars.forEach((v, i) => sigma.set(v, c.args[i]));
    novosP.forEach((v, i) => sigma.set(v, c.novos[i]));
    // condições dos dados e hipóteses
    for (const d of dados) {
      if (d.k === "segmento") this.obriga(diferente(sigma.get(d.a) , sigma.get(d.b) ));
      if (d.k === "triangulo" || d.k === "angulo") {
        const [a, b, cc] = pontosDoDado(d).map((p) => sigma.get(p) );
        for (const [x, y, z] of [[a, b, cc], [b, cc, a], [cc, a, b]]) this.obriga(nao(sobre(z, this.reta([x, y]))));
      }
    }
    for (const h of P.hipotese) for (const f of formulasDoTexto(h.conteudo).flatMap(lerFormula)) {
      const g = substitui(f, sigma);
      if (ehRel(g)) this.obrigaMetrica(g);
      else for (const l of this.literais(g)) this.obriga(l);
    }
    // objetos e teses
    for (const p of c.novos) this.declaraPonto(p, false);
    const fatos         = [];
    for (const t of P.tese) for (const f of formulasDoTexto(t.conteudo).flatMap(lerFormula)) {
      const g = substitui(f, sigma);
      fatos.push(g);
      this.afirmaNoDiagrama(g, `Prop. ${c.id} (${n})`);
    }
    return fatos;
  }

  // ── afirmações ──────────────────────────────────────────────────────
          verificaFato(f      , j               , n        , anteriores        )                {
    const R = new Set(j.regras);
    const citados = [...this.fatosCitados(j, n), ...anteriores];
    const tenta = (v          ) => (v.ok ? null : v.motivo);

    if (R.has("absurdo")) return this.absurdo(f, j, n);
    if (f.tipo === "absurdo") return this.contradicao(j, n, citados);
    if (R.has("hipotese") || j.refs.some((r) => r.tipo === "hipotese")) {
      const hs = this.hipoteses.flat();
      if (hs.some((h) => mesmoFato(h, f)) && j.regras.length === 0) return null;
    }
    for (const r of R) if (r.startsWith("prop:")) {
      const motivo = this.usaTeorema(r.slice(5), f, citados);
      if (motivo === null) return null;
      if (R.size === 1) return motivo;
    }

    if (f.tipo === "num") return this.verificaConta(f, R, citados);

    if (f.tipo === "cong") {
      if (R.has("lal")) return this.casoCongruencia("LAL", f, citados);
      if (R.has("lll")) return this.casoCongruencia("LLL", f, citados);
      if (citados.some((c) => mesmoFato(c, f))) return null;
      return "uma congruência se justifica por LAL, LLL, uma proposição ou uma linha anterior";
    }

    if (ehDiagramatico(f) && !(f.tipo === "pontos" && f.op === "=")) {
      if (citados.some((c) => mesmoFato(c, f))) return null;
      const ls = this.literais(f);
      const falta = ls.filter((l) => !this.consultaForte(l));
      if (falta.length === 0) return null;
      return `o diagrama não garante: ${falta.map((l) => this.textoLiteral(l)).join("; ")}`;
    }

    if (f.tipo === "paralelo" && f.neg && R.has("post5")) {
      const motivo = this.postulado5(f, citados);
      if (motivo === null) return null;
      if (R.size === 1) return motivo;
    }
    if (f.tipo === "paralelo" && R.has("diagrama")) {
      try {
        if (this.literais(f).every((l) => this.consultaForte(l))) return null;
        if (f.neg) {
          // retas distintas com um ponto comum se cortam
          const [r, t] = [this.reta(f.r), this.reta(f.s)];
          const distintas = [...f.r, ...f.s].some((p) => this.consultaForte(nao(sobre(p, r === this.reta(f.r) ? t : r)))) ||
            f.r.some((p) => this.consultaForte(nao(sobre(p, t)))) || f.s.some((p) => this.consultaForte(nao(sobre(p, r))));
          if (distintas && this.d.objetos("ponto").some((p) => this.consulta(sobre(p, r)) && this.consulta(sobre(p, t)))) {
            for (const l of this.literais(f)) this.d.afirma(l, "Diagrama");
            return null;
          }
        }
      } catch { /* retas desconhecidas */ }
    }
    if (f.tipo === "perp" && R.has("post4")) {
      const motivo = this.perpendicular(f, citados);
      if (motivo === null) return null;
    }
    if (f.tipo === "toque") {
      if (citados.some((c) => mesmoFato(c, f))) return null;
      if (R.has("ttoque")) {
        // T-Toque, introdução: por fora, T entre os centros; por dentro, P entre O e T
        const l = f.dentro ? entre(f.o, f.p, f.t) : entre(f.o, f.t, f.p);
        return this.consultaForte(l) ? null : `T-Toque exige ${this.textoLiteral(l)}`;
      }
      return "o toque de dois círculos se justifica por T-Toque, por uma proposição ou por uma linha anterior";
    }
    if (f.tipo === "tangente") {
      if (citados.some((c) => mesmoFato(c, f))) return null;
      if (R.has("ttang")) return this.tangencia(f, citados);
      return "a tangência se justifica por T-Tang (a reta é perpendicular ao raio no ponto de contato), por uma proposição ou por uma linha anterior";
    }
    if (f.tipo === "paralelo" || f.tipo === "perp" || f.tipo === "pontos") {
      if (citados.some((c) => mesmoFato(c, f))) return null;
      return "este fato precisa de uma proposição ou de uma linha anterior";
    }

    // relações entre grandezas
    const g = f           ;
    if (subLin(diferenca(g), new Map()).size === 0 && g.op === "=") return null; // NC 4: identidade
    let premissas = this.expande(citados);
    const termos = new Set        ([...g.esq.keys(), ...g.dir.keys()]);
    for (const p of premissas) for (const k of [...p.esq.keys(), ...p.dir.keys()]) termos.add(k);
    if (R.has("diagrama")) premissas = [...premissas, ...this.transferencia(termos)];
    if (R.has("def15")) premissas = [...premissas, ...this.raios()];
    if (R.has("ttoque")) {
      // T-Toque (Def. III.3): os pontos de um círculo, fora o de contato, ficam
      // fora do outro (toque por fora) ou dentro dele (o menor, por dentro)
      const novas = this.foraDoToque(citados);
      if (novas.length === 0) return "T-Toque conclui a posição dos pontos de um círculo em relação ao outro: cite a linha do toque";
      premissas = [...premissas, ...novas];
      if (consequenciaLinear(premissas, g).ok) return null;
      if (inconsistentes(premissas).ok && g.esq.size === 0 && g.dir.size === 0) return null;
      if (R.size === 1) return `${fatoTex(g)} não segue do toque citado`;
    }
    if (R.has("ttang")) {
      // T-Tang (Def. III.2): os pontos da tangente, fora o de contato, estão fora do círculo
      const novas = this.foraDaTangente(citados);
      if (novas.length === 0) return "T-Tang conclui que os pontos da tangente estão fora do círculo: cite a linha da tangência";
      premissas = [...premissas, ...novas];
      if (consequenciaLinear(premissas, g).ok) return null;
      if (R.size === 1) return `${fatoTex(g)} não segue da tangência citada`;
    }
    if (premissas.length > 9 && !R.has("grandezas") && !R.has("diagrama")) premissas = premissas.slice(-9);

    if (R.has("def22")) {
      const motivo = this.defQuadrado(g, premissas);
      if (motivo === null) return null;
      if (R.size === 1) return motivo;
    }
    if (R.has("defret")) {
      const motivo = this.defRetangulo(g, premissas);
      if (motivo === null) return null;
      if (R.size === 1) return motivo;
    }
    if (R.has("tret")) {
      const motivo = this.transfRetangulo(g, premissas);
      if (motivo === null) return null;
      if (R.size === 1) return motivo;
    }
    if (R.has("tquad")) {
      const motivo = this.transfQuadrado(g, premissas);
      if (motivo === null) return null;
      if (R.size === 1) return motivo;
    }
    if (R.has("post4") && this.retoPorPerpendicular(g, citados)) return null;
    if (R.has("post4")) {
      const motivo = this.anguloReto(g, premissas);
      if (motivo === null) return null;
      if (R.size === 1) return motivo;
    }
    const motivos           = [];
    const usa = (nome        , v          ) => { if (v.ok) return true; motivos.push(`${nome}: ${(v                      ).motivo}`); return false; };
    if (premissas.some((p) => mesmoFato(p, g))) return null;
    if (R.has("nc1") && usa("NC 1", nc1(premissas.filter((p) => p.op === "="), g))) return null;
    if ((R.has("nc2") || R.has("nc3")) && usa("NC 2/3", poucas(premissas, (ps) => nc2(ps.filter((p) => p.op === "="), g)))) return null;
    if (R.has("nc2m") && usa("NC 2'", poucas(premissas, (ps) => nc2Monotonia(ps, g)))) return null;
    if (R.has("nc5") && usa("NC 5", poucas(premissas, (ps) => nc5(ps.filter((p) => p.op === "="), g)))) return null;
    if (R.has("ord") && usa("Ord", ord(premissas, g))) return null;
    if ((R.has("grandezas") || R.has("diagrama")) && usa(R.has("grandezas") ? "Grandezas" : "Diagrama", consequenciaLinear(premissas, g))) return null;
    if ((R.has("def15") || R.has("corresp") || R.size === 0) && usa("igualdades", nc1(premissas.filter((p) => p.op === "="), g))) return null;
    if (R.size === 0 && usa("Ord", ord(premissas, g))) return null;
    return motivos.length ? motivos.join("; ") : `${fatoTex(g)}: nenhuma regra citada o justifica`;
  }

  // ── medidas (capítulo da aritmetização) ─────────────────────────────

  /** Medida e Conta: os fatos entre medidas |AB|. */
          verificaConta(f         , R             , citados        )                {
    if (citados.some((c) => mesmoFato(c, f))) return null;
    const motivos           = [];
    if (R.has("medida")) {
      // a medida de um fato citado: segmentos viram |AB|, quadrados |AB|^2,
      // retângulos |AB|·|CD| (as proporções já são igualdades de retângulos)
      const traduzidos = this.expande(citados).flatMap((c) => { const t = medidaDe(c); return t ? [t] : []; });
      const df = f.esq.sub(f.dir);
      for (const t of traduzidos) {
        if (t.op !== f.op) continue;
        const k = df.multiploDe(t.esq.sub(t.dir));
        if (k && (f.op === "=" || f.op === "≠" || k.sinal() > 0)) return null;
      }
      motivos.push(traduzidos.length
        ? `Medida: $${fatoNumTex(f)}$ não é a medida de um fato citado`
        : "Medida: cite um fato entre segmentos, quadrados, retângulos ou áreas");
    }
    if (R.has("conta")) {
      const motivo = conta(citados.filter((c)               => c.tipo === "num"), f);
      if (motivo === null) return null;
      motivos.push(`Conta: ${motivo}`);
    }
    if (!R.has("medida") && !R.has("conta")) motivos.push("um fato entre medidas se justifica por Medida, Conta ou uma linha anterior");
    return motivos.join("; ");
  }

  /** Def. 22: o quadrado sobre AB é a área de um quadrilátero ABCD (AB um
   *  dos lados) com os quatro lados iguais e os quatro ângulos retos. */
          defQuadrado(g         , citadas           )                {
    if (g.op !== "=") return "a Def. 22 conclui uma igualdade";
    const umTermo = (l        ) => (l.size === 1 && [...l.values()][0].igual(Racional.UM) ? grandezaDeChave([...l.keys()][0]) : null);
    let [q, a] = [umTermo(g.esq), umTermo(g.dir)];
    if (q?.tipo !== "quad") [q, a] = [a, q];
    if (q?.tipo !== "quad" || a?.tipo !== "area" || a.pts.length !== 4)
      return "a Def. 22 iguala o quadrado sobre um segmento à área de um quadrilátero";
    const v = a.pts;
    const i = v.findIndex((x, k) => [x, v[(k + 1) % 4]].sort().join() === [q .a, q .b].sort().join());
    if (i < 0) return `${q.a}${q.b} não é lado do quadrilátero ${v.join("")}`;
    const premissas = [...citadas, ...this.fatosMetricos()];
    const seg = (x       , y       ) => linearDe({ tipo: "seg", a: x, b: y });
    const falta           = [];
    for (let k = 0; k < 4; k++) {
      const [x, y, z] = [v[k], v[(k + 1) % 4], v[(k + 2) % 4]];
      const lado          = { tipo: "rel", op: "=", esq: seg(x, y), dir: seg(q.a, q.b) };
      if (!consequenciaLinear(premissas, lado).ok) falta.push(`$${x}${y}=${q.a}${q.b}$`);
      const reto          = { tipo: "rel", op: "=", esq: linearDe({ tipo: "ang", a: x, v: y, b: z }), dir: linearDe({ tipo: "reto" }) };
      if (!consequenciaLinear(premissas, reto).ok) falta.push(`$\\Angle{${x}${y}${z}}=\\perp$`);
    }
    return falta.length ? `${v.join("")} não é sabidamente um quadrado: falta ${falta.join(", ")}` : null;
  }

  /** Def. II.1: o retângulo contido por AB e BC (lados com o vértice B em
   *  comum) é a área de um quadrilátero ABCD com os quatro ângulos retos. */
          defRetangulo(g         , citadas           )                {
    if (g.op !== "=") return "a Def. II.1 conclui uma igualdade";
    const umTermo = (l        ) => (l.size === 1 && [...l.values()][0].igual(Racional.UM) ? grandezaDeChave([...l.keys()][0]) : null);
    let [r, a] = [umTermo(g.esq), umTermo(g.dir)];
    if (r?.tipo !== "ret") [r, a] = [a, r];
    if (r?.tipo !== "ret" || a?.tipo !== "area" || a.pts.length !== 4)
      return "a Def. II.1 iguala o retângulo contido por dois segmentos à área de um quadrilátero";
    const v = a.pts;
    const ehLado = (x       , y       ) => v.some((p, k) => [p, v[(k + 1) % 4]].sort().join() === [x, y].sort().join());
    const comum = [r.a, r.b].find((p) => p === r .c || p === r .d);
    if (!ehLado(r.a, r.b) || !ehLado(r.c, r.d) || !comum || [r.a, r.b].sort().join() === [r.c, r.d].sort().join())
      return `${r.a}${r.b} e ${r.c}${r.d} não são lados consecutivos do quadrilátero ${v.join("")}`;
    const premissas = [...citadas, ...this.fatosMetricos()];
    const falta           = [];
    for (let k = 0; k < 4; k++) {
      const [x, y, z] = [v[k], v[(k + 1) % 4], v[(k + 2) % 4]];
      const reto          = { tipo: "rel", op: "=", esq: linearDe({ tipo: "ang", a: x, v: y, b: z }), dir: linearDe({ tipo: "reto" }) };
      if (!consequenciaLinear(premissas, reto).ok) falta.push(`$\\Angle{${x}${y}${z}}=\\perp$`);
    }
    return falta.length ? `${v.join("")} não é sabidamente um retângulo: falta ${falta.join(", ")}` : null;
  }

  /** T-Ret: retângulos (e quadrados, o retângulo de um segmento por ele
   *  mesmo) contidos por segmentos iguais são iguais. */
          transfRetangulo(g         , citadas           )                {
    if (g.op !== "=") return "T-Ret conclui uma igualdade";
    const umTermo = (l        ) => (l.size === 1 && [...l.values()][0].igual(Racional.UM) ? grandezaDeChave([...l.keys()][0]) : null);
    const lados = (x                 )                              => {
      if (x?.tipo === "ret") return [{ tipo: "seg", a: x.a, b: x.b }, { tipo: "seg", a: x.c, b: x.d }];
      if (x?.tipo === "quad") return [{ tipo: "seg", a: x.a, b: x.b }, { tipo: "seg", a: x.a, b: x.b }];
      return null;
    };
    const [e, d] = [lados(umTermo(g.esq)), lados(umTermo(g.dir))];
    if (!e || !d) return "T-Ret compara dois retângulos (ou quadrados)";
    const premissas = [...citadas, ...this.fatosMetricos()];
    const igual = (x          , y          ) => chave(x) === chave(y) ||
      consequenciaLinear(premissas, { tipo: "rel", op: "=", esq: linearDe(x), dir: linearDe(y) }).ok;
    if ((igual(e[0], d[0]) && igual(e[1], d[1])) || (igual(e[0], d[1]) && igual(e[1], d[0]))) return null;
    return `T-Ret: os lados de ${linearTex(g.esq)} e ${linearTex(g.dir)} não são sabidamente iguais`;
  }

  /** T-Quad: lados e quadrados se comparam do mesmo modo
   *  (AB = CD ⇔ AB² = CD², AB < CD ⇔ AB² < CD²). */
          transfQuadrado(g         , citadas           )                {
    const umTermo = (l        ) => (l.size === 1 && [...l.values()][0].igual(Racional.UM) ? grandezaDeChave([...l.keys()][0]) : null);
    const [e, d] = [umTermo(g.esq), umTermo(g.dir)];
    if (!e || !d || e.tipo !== d.tipo || (e.tipo !== "seg" && e.tipo !== "quad"))
      return "T-Quad compara dois segmentos ou dois quadrados";
    const outro = (x          )           => ({ tipo: x.tipo === "seg" ? "quad" : "seg", a: (x                ).a, b: (x                ).b }            );
    const alvo          = { tipo: "rel", op: g.op, esq: linearDe(outro(e)), dir: linearDe(outro(d)) };
    const premissas = [...citadas, ...this.fatosMetricos()];
    if (premissas.some((p) => mesmoFato(p, alvo)) || consequenciaLinear(premissas, alvo).ok) return null;
    return `T-Quad: falta ${fatoTex(alvo)}`;
  }

  /** Def. 10 e Post. 4 (T-Reto): se A–B–C e D fora da reta AC, então
   *  ∠ABD = ∠DBC se e só se ∠ABD = ⊥. */
  /** Def. 10, no sentido inverso: de r ⊥ s, o ângulo ∠XVY é reto quando V é
   *  o ponto comum e X, Y estão um em cada reta. */
          retoPorPerpendicular(g         , citados        )          {
    if (g.op !== "=") return false;
    const um = (l        ) => (l.size === 1 && [...l.values()][0].igual(Racional.UM) ? grandezaDeChave([...l.keys()][0]) : null);
    let [a, b] = [um(g.esq), um(g.dir)];
    if (a?.tipo === "reto") [a, b] = [b, a];
    if (a?.tipo !== "ang" || b?.tipo !== "reto") return false;
    for (const c of citados) {
      if (c.tipo !== "perp") continue;
      try {
        const [r, s] = [this.reta(c.r), this.reta(c.s)];
        const em = (p       , x        ) => this.consulta(sobre(p, x));
        if (!em(a.v, r) || !em(a.v, s)) continue;
        if ((em(a.a, r) && em(a.b, s)) || (em(a.a, s) && em(a.b, r))) return true;
      } catch { /* retas desconhecidas */ }
    }
    return false;
  }
          anguloReto(g         , premissas           )                {
    if (premissas.some((p) => mesmoFato(p, g))) return null;
    if (g.op !== "=") return "a regra do ângulo reto conclui uma igualdade";
    const umTermo = (l        ) => (l.size === 1 && [...l.values()][0].igual(Racional.UM) ? grandezaDeChave([...l.keys()][0]) : null);
    const [e, d] = [umTermo(g.esq), umTermo(g.dir)];
    if (!e || !d) return "a regra do ângulo reto relaciona dois ângulos, ou um ângulo e o reto";
    const eqs = premissas.filter((p) => p.op === "=");
    const segue = (x          , y          ) => {
      const alvo          = { tipo: "rel", op: "=", esq: linearDe(x), dir: linearDe(y) };
      return premissas.some((p) => mesmoFato(p, alvo)) || nc1(eqs, alvo).ok;
    };
    /** ∠ABD e ∠DBC adjacentes, com A–B–C e D fora da reta AC? */
    const adjacentes = (p          , q          )          => {
      if (p.tipo !== "ang" || q.tipo !== "ang" || p.v !== q.v) return false;
      for (const [A, D] of [[p.a, p.b], [p.b, p.a]]) for (const [D2, C] of [[q.a, q.b], [q.b, q.a]]) {
        if (D !== D2 || A === C) continue;
        try {
          if (this.consulta(entre(A, p.v, C)) && this.consultaForte(nao(sobre(D, this.reta([A, C]))))) return true;
        } catch { /* reta desconhecida */ }
      }
      return false;
    };
    const reto           = { tipo: "reto" };
    // ∠ABD = ⊥, a partir de ∠ABD = ∠DBC
    for (const [ang, outro] of [[e, d], [d, e]]) {
      if (ang.tipo !== "ang" || outro.tipo !== "reto") continue;
      for (const p of premissas) for (const k of [...p.esq.keys(), ...p.dir.keys()]) {
        const q = grandezaDeChave(k);
        if (q.tipo === "ang" && chave(q) !== chave(ang) && adjacentes(ang, q) && segue(ang, q)) return null;
      }
    }
    // ∠ABD = ∠DBC, a partir de um deles ser reto
    if (e.tipo === "ang" && d.tipo === "ang" && adjacentes(e, d) && (segue(e, reto) || segue(d, reto))) return null;
    return "a regra do ângulo reto exige ângulos adjacentes (A–B–C, D fora de AC) iguais entre si ou a um reto";
  }

  /** Post. 5: as retas r e s se cortam se uma transversal EF (E em r, F em s)
   *  faz ângulos internos do mesmo lado, ∠XEF e ∠EFY, somando menos de dois retos. */
          postulado5(f                                     , citados        )                {
    let r        , s        ;
    try { r = this.reta(f.r); s = this.reta(f.s); } catch (e) { return (e         ).message; }
    const premissas = [...this.expande(citados), ...this.fatosMetricos()];
    const doisRetos = linearDe({ tipo: "reto" }, new Racional(2));
    const emR = this.d.pontosSobre(r), emS = this.d.pontosSobre(s);
    for (const E of emR) for (const F of emS) {
      if (E === F || !this.d.dif(E, F)) continue;
      let t        ;
      try { t = this.reta([E, F]); } catch { continue; }
      for (const X of emR) for (const Y of emS) {
        if (X === E || Y === F || !this.d.dif(X, E) || !this.d.dif(Y, F)) continue;
        if (!this.consultaForte(mesmoLado(X, Y, t))) continue;
        const soma = somaLin(linearDe({ tipo: "ang", a: X, v: E, b: F }), linearDe({ tipo: "ang", a: E, v: F, b: Y }));
        const alvo          = { tipo: "rel", op: "<", esq: soma, dir: doisRetos };
        if (premissas.some((p) => mesmoFato(p, alvo)) || consequenciaLinear(premissas, alvo).ok) return null;
        // com as transferências do diagrama (ângulo interior ⇒ soma de ângulos)
        const termos = new Set        (soma.keys());
        for (const p of premissas) for (const k of [...p.esq.keys(), ...p.dir.keys()]) termos.add(k);
        // ângulos complementares: ∠ZFE (conhecido) e ∠EFY (da soma) pedem ∠ZFY
        for (const k of [...termos]) {
          if (!k.startsWith("ang:")) continue;
          const g = grandezaDeChave(k)                                      ;
          for (const [v, lado, livre] of [[F, E, Y], [E, F, X]]) {
            if (g.v !== v || (g.a !== lado && g.b !== lado)) continue;
            const z = g.a === lado ? g.b : g.a;
            if (z !== livre) termos.add(chave({ tipo: "ang", a: z, v, b: livre }));
          }
        }
        if (consequenciaLinear([...premissas, ...this.transferencia(termos)], alvo).ok) return null;
      }
    }
    return "o Post. 5 exige uma transversal com ângulos internos do mesmo lado somando menos de dois retos";
  }

  /** Def. 10: CD ⊥ AB quando as retas se cortam em P e um ângulo em P,
   *  entre um ponto de cada reta, é reto. */
  /** T-Tang, introdução: AB toca em T o círculo de centro O por T quando T
   *  está sobre AB e OT é perpendicular a AB (o ângulo em T é reto). É o
   *  conteúdo da III.16: pela I.19, todo outro ponto P de AB tem OP > OT. */
          tangencia(f                                     , citados        )                {
    let r        ;
    try { r = this.reta(f.r); } catch (e) { return (e         ).message; }
    if (!this.obriga(sobre(f.t, r))) return `${f.t} precisa estar sobre ${f.r.join("")}`;
    if (!this.obriga(diferente(f.o, f.t))) return `${f.o} ≠ ${f.t}`;
    const raio                                  = { tipo: "perp", r: [f.o, f.t], s: f.r };
    if (citados.some((c) => mesmoFato(c, raio))) return null;
    const premissas = [...this.expande(citados), ...this.fatosMetricos()];
    const eqs = premissas.filter((p) => p.op === "=");
    for (const x of this.d.objetos("ponto")) {
      if (x === f.t || !this.consulta(sobre(x, r)) || !this.d.dif(x, f.t)) continue;
      const alvo          = { tipo: "rel", op: "=", esq: linearDe({ tipo: "ang", a: f.o, v: f.t, b: x }), dir: linearDe({ tipo: "reto" }) };
      if (premissas.some((q) => mesmoFato(q, alvo)) || nc1(eqs, alvo).ok) return null;
    }
    return `T-Tang exige que ${f.o}${f.t} seja perpendicular a ${f.r.join("")} em ${f.t} (um ângulo reto em ${f.t})`;
  }
  /** T-Toque, eliminação: para cada toque citado, cada ponto X conhecido sobre
   *  o círculo de centro P (PX = PT), distinto de T, tem OX > OT (por fora) ou
   *  OX < OT (por dentro); por fora vale também com os papéis trocados. Se o
   *  próprio centro O está sobre o círculo de centro P (por fora), há
   *  contradição: o centro é interior ao seu círculo. */
          foraDoToque(citados        )            {
    const out            = [];
    const fm = this.fatosMetricos();
    const seg = (a       , b       ) => linearDe({ tipo: "seg", a, b });
    const sobreCirc = (x       , c       , t       ) => x === t ||
      consequenciaLinear(fm, { tipo: "rel", op: "=", esq: seg(c, x), dir: seg(c, t) }).ok;
    for (const c of citados) {
      if (c.tipo !== "toque") continue;
      const pares                   = c.dentro ? [[c.o, c.p]] : [[c.o, c.p], [c.p, c.o]];
      for (const [o, p] of pares) for (const x of this.d.objetos("ponto")) {
        if (x === c.t || x === p || !(this.d.dif(x, c.t) || this.consultaForte(diferente(x, c.t)))) continue;
        if (!sobreCirc(x, p, c.t)) continue;
        if (x === o) {
          if (!c.dentro) out.push({ tipo: "rel", op: "<", esq: seg(o, c.t), dir: seg(o, c.t) }); // impossível
          continue;
        }
        out.push(c.dentro
          ? { tipo: "rel", op: "<", esq: seg(o, x), dir: seg(o, c.t) }
          : { tipo: "rel", op: "<", esq: seg(o, c.t), dir: seg(o, x) });
      }
    }
    return out;
  }
  /** T-Tang, eliminação: de cada tangência citada, OT < OP para os pontos P
   *  da reta sabidamente distintos de T. */
          foraDaTangente(citados        )            {
    const out            = [];
    for (const c of citados) {
      if (c.tipo !== "tangente") continue;
      let r        ;
      try { r = this.reta(c.r); } catch { continue; }
      for (const p of this.d.objetos("ponto")) {
        if (p === c.t || p === c.o || !this.consulta(sobre(p, r)) || !(this.d.dif(p, c.t) || this.consultaForte(diferente(p, c.t)))) continue;
        out.push({ tipo: "rel", op: "<", esq: linearDe({ tipo: "seg", a: c.o, b: c.t }), dir: linearDe({ tipo: "seg", a: c.o, b: p }) });
      }
    }
    return out;
  }

          perpendicular(f                                 , citados        )                {
    const premissas = [...this.expande(citados), ...this.fatosMetricos()];
    const eqs = premissas.filter((p) => p.op === "=");
    let r        , s        ;
    try { r = this.reta(f.r); s = this.reta(f.s); } catch (e) { return (e         ).message; }
    const P = this.d.objetos("ponto");
    for (const p of P) {
      if (!this.consulta(sobre(p, r)) || !this.consulta(sobre(p, s))) continue;
      for (const x of P) for (const y of P) {
        if (x === p || y === p || !this.consulta(sobre(x, s)) || !this.consulta(sobre(y, r))) continue;
        const alvo          = { tipo: "rel", op: "=", esq: linearDe({ tipo: "ang", a: x, v: p, b: y }), dir: linearDe({ tipo: "reto" }) };
        if (premissas.some((q) => mesmoFato(q, alvo)) || nc1(eqs, alvo).ok) return null;
      }
    }
    return "a perpendicularidade exige um ângulo reto entre as duas retas, no ponto em que se cortam";
  }

          casoCongruencia(caso               , f                                 , citados        )                {
    const disponiveis = this.expande(citados).length ? this.expande(citados) : this.fatosMetricos();
    const vale = (g          , h          ) => {
      const alvo          = { tipo: "rel", op: "=", esq: linearDe(g), dir: linearDe(h) };
      return disponiveis.some((p) => mesmoFato(p, alvo)) || nc1(disponiveis.filter((p) => p.op === "="), alvo).ok;
    };
    const s = (a       , b       )           => ({ tipo: "seg", a, b });
    const ang = (a       , v       , b       )           => ({ tipo: "ang", a, v, b });
    const [t1, t2] = [f.t1, f.t2];
    // os dois triângulos não podem ser degenerados
    for (const tri of [t1, t2]) for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
      this.obriga(nao(sobre(tri[c], this.reta([tri[a], tri[b]]))));
    }
    if (caso === "LLL") {
      const ok = vale(s(t1[0], t1[1]), s(t2[0], t2[1])) && vale(s(t1[1], t1[2]), s(t2[1], t2[2])) && vale(s(t1[2], t1[0]), s(t2[2], t2[0]));
      return ok ? null : "LLL exige os três pares de lados correspondentes iguais entre as linhas citadas";
    }
    for (const [v, a, b] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
      if (vale(s(t1[v], t1[a]), s(t2[v], t2[a])) && vale(ang(t1[a], t1[v], t1[b]), ang(t2[a], t2[v], t2[b])) && vale(s(t1[v], t1[b]), s(t2[v], t2[b])))
        return null;
    }
    return "LAL exige dois lados e o ângulo entre eles iguais, na correspondência de vértices da conclusão";
  }

          usaTeorema(id        , f      , citados        )                {
    const T = this.bib.get(id);
    if (!T) return `Prop. ${id} não encontrada`;
    if (T.versao !== 1) return `Prop. ${id} ainda não foi formalizada (versão 1)`;
    if (T.tipo === "problema") return `Prop. ${id} é um problema: use-a numa construção (X := ${id}(...))`;
    const hips = T.hipotese.flatMap((h) => formulasDoTexto(h.conteudo).flatMap(lerFormula));
    const teses = T.tese.flatMap((t) => formulasDoTexto(t.conteudo).flatMap(lerFormula));
    const dados = T.dado.map((d) => lerDado(d.conteudo));
    const disponiveis         = citados.length ? [...citados, ...this.expande(citados)] : [...this.fatosMetricos()];
    // identidades (BD = DB) dos segmentos entre os pontos da conclusão: um lado comum
    const pts = [...new Set(pontosDe(f))];
    for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) {
      const seg = linearDe({ tipo: "seg", a: pts[i], b: pts[k] });
      disponiveis.push({ tipo: "rel", op: "=", esq: seg, dir: seg });
    }
    let falhou                = null;
    let tentativa              = [];
    // paralelismo é um fato de figura: conferido no diagrama, como os co-exatos
    const deFigura = (h      ) => ehDiagramatico(h) || h.tipo === "paralelo";
    const metricasH = hips.filter((h) => !deFigura(h));
    const coexatasH = hips.filter(deFigura);
    for (const t of teses) for (const s0 of une(t, f, new Map())) {
      for (const s1 of uneTodas(metricasH, disponiveis, s0)) {
        const livres = [...new Set([...dados.flatMap(pontosDoDado), ...coexatasH.flatMap(pontosDe)].filter((p) => !s1.has(p)))];
        // pontos que só aparecem nas hipóteses de figura: procurados no diagrama
        let s = s1;
        if (livres.length) {
          const achado = this.completaPontos(livres, s1, coexatasH);
          if (!achado) continue;
          s = achado;
        }
        // tenta esta rotulação; se as condições falharem, tenta a próxima
        const antes = this.obrigacoes.length;
        let ok = true;
        try {
          for (const d of dados) if (d.k === "triangulo" || d.k === "angulo") {
            const [a, b, c] = pontosDoDado(d).map((p) => s.get(p) );
            for (const [x, y, z] of [[a, b, c], [b, c, a], [c, a, b]]) ok = this.obriga(nao(sobre(z, this.reta([x, y])))) && ok;
          }
          for (const h of coexatasH) for (const l of this.literais(substitui(h, s))) ok = this.obriga(l) && ok;
        } catch (e) { if (e instanceof Recusa) ok = false; else throw e; }
        if (ok) return null;
        falhou = `as condições da Prop. ${id} não são garantidas pelo diagrama`;
        tentativa = this.obrigacoes.splice(antes);
      }
    }
    // conclusão de paralelismo: a tese pode nomear as mesmas retas por outros pontos
    if (f.tipo === "paralelo") {
      for (const s1 of uneTodas(metricasH, disponiveis, new Map())) {
        const livres = [...new Set([...dados.flatMap(pontosDoDado), ...coexatasH.flatMap(pontosDe), ...teses.flatMap(pontosDe)].filter((p) => !s1.has(p)))];
        // a atribuição precisa também levar alguma tese às retas da conclusão
        const bate = (sub                     ) => teses.some((t) => {
          if (t.tipo !== "paralelo" || t.neg !== f.neg) return false;
          const g = substitui(t, sub)                                       ;
          try {
            const [gr, gs, fr, fs] = [this.reta(g.r), this.reta(g.s), this.reta(f.r), this.reta(f.s)].map((x) => this.d.rep(x));
            return (gr === fr && gs === fs) || (gr === fs && gs === fr);
          } catch { return false; }
        });
        const pontosTese = [...new Set(teses.filter((t) => t.tipo === "paralelo").flatMap(pontosDe))];
        const s = livres.length ? this.completaPontos(livres, s1, coexatasH, bate, pontosTese) : bate(s1) ? s1 : null;
        if (!s) continue;
        for (const t of teses) {
          if (t.tipo !== "paralelo" || t.neg !== f.neg) continue;
          const g = substitui(t, s)                                       ;
          let igual = false;
          try {
            const [gr, gs, fr, fs] = [this.reta(g.r), this.reta(g.s), this.reta(f.r), this.reta(f.s)].map((x) => this.d.rep(x));
            igual = (gr === fr && gs === fs) || (gr === fs && gs === fr);
          } catch { igual = false; }
          if (!igual) continue;
          const antes = this.obrigacoes.length;
          let ok = true;
          try {
            for (const h of coexatasH) for (const l of this.literais(substitui(h, s))) ok = this.obriga(l) && ok;
          } catch (e) { if (e instanceof Recusa) ok = false; else throw e; }
          if (ok) return null;
          this.obrigacoes.splice(antes);
        }
      }
    }
    if (falhou) { this.obrigacoes.push(...tentativa); return falhou; }
    return `não reconheço ${descreve(f)} como caso da Prop. ${id} a partir das linhas citadas`;
  }

  /** Atribui pontos do diagrama aos pontos livres de uma proposição de modo
   *  que as hipóteses de figura valham (busca pequena, só com o fecho). */
          completaPontos(livres0         , s                     , coexatas        , aceita                                      , pontosAceita          )                             {
    const candidatos = this.d.objetos("ponto");
    // ordem gulosa: primeiro os pontos que completam mais hipóteses
    const restricoes = coexatas.map((h) => pontosDe(h));
    if (aceita) restricoes.push(pontosAceita ?? []);
    const livres          = [];
    const conhecidos = new Set(s.keys());
    const falta = new Set(livres0);
    while (falta.size) {
      let melhor               = null, nota = -1;
      for (const p of falta) {
        let n = 0;
        for (const r of restricoes) if (r.includes(p)) n += r.every((q) => q === p || conhecidos.has(q)) ? 100 : r.filter((q) => conhecidos.has(q)).length + 1;
        if (n > nota) { nota = n; melhor = p; }
      }
      livres.push(melhor ); conhecidos.add(melhor ); falta.delete(melhor );
    }
    // as restrições que ficam completas em cada passo
    const pos = new Map(livres.map((p, i) => [p, i]));
    const nivel = (pts         ) => Math.max(-1, ...pts.map((q) => pos.get(q) ?? -1));
    const porNivel                      = livres.map(() => []);
    let t                      = new Map(s);
    const testaH = (h      ) => () => {
      try { return this.literais(substitui(h, t)).every((l) => this.consulta(l)); } catch { return false; }
    };
    const iniciais                    = [];
    for (const h of coexatas) { const k = nivel(pontosDe(h)); (k < 0 ? iniciais : porNivel[k]).push(testaH(h)); }
    if (aceita) {
      const k = pontosAceita ? nivel(pontosAceita) : livres.length - 1;
      (k < 0 ? iniciais : porNivel[k]).push(() => aceita(t));
    }
    this.d.fecho();
    const antes0 = this.d.soExistentes;
    this.d.soExistentes = true;
    try { if (!iniciais.every((f) => f())) return null; } finally { this.d.soExistentes = antes0; }
    if (livres.length === 0) return t;
    const usados = new Set(t.values());
    const passo = (i        )          => {
      if (i === livres.length) return true;
      for (const c of candidatos) {
        if (usados.has(c)) continue;
        t.set(livres[i], c); usados.add(c);
        if (porNivel[i].every((f) => f()) && passo(i + 1)) return true;
        t.delete(livres[i]); usados.delete(c);
      }
      return false;
    };
    const antes = this.d.soExistentes;
    this.d.soExistentes = true;
    try { return passo(0) ? new Map(t) : null; } finally { this.d.soExistentes = antes; }
  }

          contradicao(j               , n        , citados        )                {
    for (const a of citados) for (const b of citados) {
      try { if (negacao(a).some((x) => mesmoFato(x, b))) return null; } catch { /* sem negação */ }
    }
    let metricas = this.expande(citados);
    if (j.regras.includes("ttoque")) metricas = [...metricas, ...this.foraDoToque(citados)];
    if (j.regras.includes("ttang")) metricas = [...metricas, ...this.foraDaTangente(citados)];
    if (inconsistentes(metricas).ok) return null;
    if (j.regras.includes("diagrama")) {
      const termos = new Set        ();
      for (const f of metricas) for (const k of [...f.esq.keys(), ...f.dir.keys()]) termos.add(k);
      if (inconsistentes([...metricas, ...this.transferencia(termos)]).ok) return null;
    }
    this.d.fecho();
    if (this.d.contradicoes.length && (j.regras.includes("diagrama") || j.refs.length === 0)) return null;
    return "as linhas citadas não são contraditórias";
  }

          absurdo(f      , j               , n        )                {
    const topo = this.caixas[this.caixas.length - 1];
    if (!topo) return "não há suposição aberta para encerrar";
    const refs = j.refs.filter((r)                                       => r.tipo === "linha").map((r) => r.n);
    if (!refs.includes(topo.inicio)) return `Absurdo deve citar a suposição aberta (${topo.inicio})`;
    const bot = refs.find((m) => m > topo.inicio && this.linhas.get(m)?.fatos.some((x) => x.tipo === "absurdo"));
    if (!bot) return `Absurdo deve citar a linha da contradição (⊥) dentro da suposição (${topo.inicio})`;
    // encerra a caixa
    if (topo.tipo !== "suposicao") return `Absurdo encerra uma suposição, mas a caixa aberta é o caso (${topo.inicio})`;
    this.caixas.pop();
    this.d = topo.diagrama;
    this.iguais = topo.iguais;
    const negs = topo.suposicao.flatMap(negacao);
    if (negs.some((x) => mesmoFato(x, f))) return null;
    if (ehRel(f)) {
      const v = consequenciaLinear(negs.filter(ehRel), f);
      if (v.ok) return null;
    }
    return `${descreve(f)} não é a negação da suposição (${topo.inicio})`;
  }

  // ── casos ───────────────────────────────────────────────────────────
          encerraCaso()       {
    const topo = this.caixas[this.caixas.length - 1];
    const g = this.grupos.get(topo.grupo ) ;
    const nivel = this.caixas.map((c) => c.inicio).join(",");
    const fatosTopo         = [];
    let impossivel = false;
    for (const [, info] of this.linhas) {
      if (info.caixas.join(",") !== nivel) continue;
      for (const f of info.fatos) { fatosTopo.push(this.norm(f)); if (f.tipo === "absurdo") impossivel = true; }
    }
    this.d.fecho();
    if (this.d.contradicoes.length) impossivel = true;
    const novos = new Set(this.d.objetos("ponto").filter((p) => !g.pontosAntes.has(p)));
    const caso = g.casos.find((c) => c.inicio === topo.inicio) ;
    Object.assign(caso, { diagrama: this.d, iguais: this.iguais, topo: fatosTopo, novos, impossivel });
    this.caixas.pop();
    this.d = g.antes.clone();
    this.iguais = new Map(g.iguaisAntes);
  }

  /** "caso: ... | Casos (g)": encerra o caso anterior do grupo g e devolve g
   *  (undefined para o primeiro caso de um grupo novo). */
          encerraCasoAnterior(j               )                     {
    const linhaRefs = j.refs.filter((r) => r.tipo === "linha").map((r) => (r                 ).n);
    if (linhaRefs.length === 0) return undefined;
    const grupo = linhaRefs[0];
    const topo = this.caixas[this.caixas.length - 1];
    if (!this.grupos.has(grupo) || topo?.tipo !== "caso" || topo.grupo !== grupo)
      throw new Recusa(`"Casos (${grupo})": não há grupo de casos aberto na linha (${grupo})`);
    this.encerraCaso();
    return grupo;
  }

          abreCaso(fs        , j               , n        , grupoAnterior         )       {
    if (fs.length !== 1) throw new Recusa("cada caso supõe um único fato");
    let grupo        ;
    if (grupoAnterior === undefined) {
      grupo = n;
      this.grupos.set(n, { antes: this.d.clone(), iguaisAntes: new Map(this.iguais), pontosAntes: new Set(this.d.objetos("ponto")), casos: [] });
    } else {
      grupo = grupoAnterior;
    }
    this.caixas.push({ inicio: n, tipo: "caso", diagrama: this.d, iguais: this.iguais, suposicao: fs, grupo });
    this.grupos.get(grupo) .casos.push({
      inicio: n, fatos: fs, diagrama: this.d, iguais: this.iguais, topo: [], novos: new Set(), impossivel: false,
    });
    const f = fs[0];
    if (f.tipo === "pontos" && f.op === "=") {
      // caso "A = C": os dois nomes passam a designar o mesmo ponto
      if (this.d.tipo(f.a) !== "ponto" || this.d.tipo(f.b) !== "ponto") throw new Recusa(`${f.a} e ${f.b} devem ser pontos já existentes`);
      this.iguais = new Map(this.iguais).set(f.b, f.a);
      this.d.identificaPontos(f.b, f.a);
    } else {
      this.afirmaNoDiagrama(f, `caso (${n})`);
    }
  }

  /** Os casos esgotam as possibilidades? Registra as obrigações necessárias. */
          exaustivos(casos        )                {
    const negaveis = (a      , b      ) => { try { return negacao(a).some((x) => mesmoFato(x, b)); } catch { return false; } };
    if (casos.length === 2) {
      const [a, b] = casos;
      if (a.tipo === "lado" && b.tipo === "lado" && a.mesmo !== b.mesmo && a.a === b.a && a.b === b.b) {
        const r = this.reta(a.r);
        this.obriga(nao(sobre(a.a, r)));
        this.obriga(nao(sobre(a.b, r)));
        return null;
      }
      if (negaveis(a, b) || negaveis(b, a)) return null;
      if (ehRel(a) && ehRel(b) && a.op === "<" && b.op === "<" && somaLin(diferenca(a), diferenca(b)).size === 0) {
        const ne          = { tipo: "rel", op: "≠", esq: a.esq, dir: a.dir };
        const ok = this.fatosMetricos().some((f) => mesmoFato(f, ne)) ||
          [...this.linhas.values()].some((info) => info.fatos.some((f) => mesmoFato(this.norm(f), ne))) ||
          this.hipoteses.flat().some((f) => mesmoFato(f, ne));
        this.obrigacoes.push({ texto: `$${linearTex(a.esq)} \\neq ${linearTex(a.dir)}$`, ok });
        return ok ? null : "os dois casos estritos exigem saber que as grandezas são diferentes";
      }
    }
    if (casos.length === 3 && casos.every(ehRel)) {
      const rs = casos             ;
      const igual = rs.find((x) => x.op === "=");
      if (igual) {
        const D = diferenca(igual);
        const sinais = rs.filter((x) => x.op === "<").map((x) => {
          const d = diferenca(x);
          return subLin(d, D).size === 0 ? 1 : somaLin(d, D).size === 0 ? -1 : 0;
        });
        if (sinais.length === 2 && sinais.includes(1) && sinais.includes(-1)) return null;
      }
    }
    if (casos.length === 3 && casos.every((x) => x.tipo === "entre")) {
      const es = casos                                      ;
      const pts = new Set(es.flatMap((e) => [e.a, e.b, e.c]));
      const meios = new Set(es.map((e) => e.b));
      if (pts.size === 3 && meios.size === 3) {
        const [a, b, c] = [...pts];
        this.obriga(diferente(a, b)); this.obriga(diferente(b, c)); this.obriga(diferente(a, c));
        this.obriga(sobre(c, this.reta([a, b])));
        return null;
      }
    }
    if (casos.length === 3) {
      // K na semirreta AB: ou K entre A e B, ou B entre A e K, ou K = B
      const es = casos.filter((x) => x.tipo === "entre")                                      ;
      const ig = casos.find((x) => x.tipo === "pontos" && x.op === "=")                                                 ;
      if (es.length === 2 && ig) {
        const [k, b] = [ig.a, ig.b];
        for (const [K, B] of [[k, b], [b, k]]) {
          const e1 = es.find((e) => e.b === K && (e.a === B || e.c === B));
          const e2 = es.find((e) => e.b === B && (e.a === K || e.c === K));
          if (!e1 || !e2) continue;
          const A = e1.a === B ? e1.c : e1.a;
          if ((e2.a === K ? e2.c : e2.a) !== A) continue;
          this.obriga(diferente(K, A));
          this.obriga(diferente(B, A));
          this.obriga(sobre(K, this.reta([A, B])));
          this.obriga(nao(entre(K, A, B)));
          return null;
        }
      }
      const sob = casos.find((x) => x.tipo === "sobre" && !x.neg)                                                ;
      const lados = casos.filter((x) => x.tipo === "lado")                                     ;
      if (sob && lados.length === 2 && lados[0].mesmo !== lados[1].mesmo &&
          lados.every((l) => (l.a === sob.p || l.b === sob.p))) {
        const outro = lados[0].a === sob.p ? lados[0].b : lados[0].a;
        this.obriga(nao(sobre(outro, this.reta(sob.r))));
        return null;
      }
    }
    return "os casos não esgotam as possibilidades (use um fato e sua negação, a tricotomia <, =, >, as três ordens de três pontos colineares ou os lados de uma reta)";
  }

  /** Encerra o último caso do grupo citado (antes de ler a conclusão, que
   *  deve ser lida no nível de fora, sem as identificações do caso). */
          encerraGrupo(j               )        {
    const linhaRefs = j.refs.filter((r) => r.tipo === "linha").map((r) => (r                 ).n);
    const grupo = linhaRefs[0];
    const g = grupo !== undefined ? this.grupos.get(grupo) : undefined;
    const topo = this.caixas[this.caixas.length - 1];
    if (!g || topo?.tipo !== "caso" || topo.grupo !== grupo)
      throw new Recusa(`"Casos (n)" encerra o grupo de casos aberto na linha (n)`);
    this.encerraCaso();
    this.grupos.delete(grupo);
    return g;
  }

          fechaCasos(fs        , g       )                {
    if (g.casos.length < 2) return "um grupo de casos precisa de pelo menos dois casos";
    const exaustao = this.exaustivos(g.casos.map((c) => c.fatos[0]));
    if (exaustao) return exaustao;
    // a conclusão vale ao fim de cada caso possível
    const [dAgora, iAgora] = [this.d, this.iguais];
    try {
      for (const caso of g.casos) {
        if (caso.impossivel) continue;
        this.d = caso.diagrama;
        this.iguais = caso.iguais;
        for (const f0 of fs) {
          const f = this.norm(f0);
          if (caso.topo.some((x) => mesmoFato(x, f))) continue;
          let vale = false;
          if (ehRel(f)) vale = consequenciaLinear([...this.fatosMetricos(), ...this.expande(caso.topo)], f).ok;
          else if (ehDiagramatico(f) && !(f.tipo === "pontos" && f.op === "=")) {
            try { vale = this.literais(f).every((l) => this.consulta(l)); } catch { vale = false; }
          }
          if (!vale) return `no caso (${caso.inicio}), não foi demonstrado ${descreve(f0)}`;
        }
      }
    } finally {
      this.d = dAgora;
      this.iguais = iAgora;
    }
    // pontos construídos em todos os casos continuam existindo
    const mencionados = new Set(fs.flatMap(pontosDe));
    for (const p of mencionados) {
      if (this.d.tipo(p)) continue;
      if (g.casos.every((c) => c.impossivel || c.novos.has(p))) this.declaraPonto(p, false);
    }
    return null;
  }

  // ── análogo ─────────────────────────────────────────────────────────
          analogo(fs        , j               , n        )                {
    // dentro de outro Análogo, o trecho chega com a numeração virtual da reaplicação externa
    const trecho = j.refs.filter((r) => r.tipo === "linha").map((r) => (r                 ).n % 1_000_000).sort((x, y) => x - y);
    if (trecho.length === 0) return "Análogo deve indicar o trecho reaplicado, por exemplo (3-9)";
    const [a, b] = [trecho[0], trecho[trecho.length - 1]];
    if (b - a + 1 !== trecho.length || b >= n % 1_000_000) return "o trecho do Análogo deve ser um intervalo de linhas anteriores";
    if (j.troca.length === 0) return "Análogo deve indicar a troca de pontos, por exemplo (3-9; B↔C)";
    const sigma = new Map                ();
    for (const [x, y] of j.troca) { sigma.set(x, y); sigma.set(y, x); }
    const bloco = this.prop.prova.slice(a - 1, b);
    // Análogo dentro de um Análogo: as trocas externas valem antes desta
    const externas = [...this.trocasAtivas];
    const trocaTudo = (t        ) => trocaPontos(externas.reduce((x, sg) => trocaPontos(x, sg), t), sigma);
    const substituiTudo = (f      ) => substitui(externas.reduce((x, sg) => substitui(x, sg), f), sigma);
    // nomes novos para os objetos construídos no trecho
    const usados = new Set([...this.d.objetos("ponto"), ...this.d.objetos("circulo"), ...sigma.values()]);
    for (const L of bloco) {
      if (L.tipo !== "construcao") continue;
      for (const o of novosConstrucao(L.conteudo)) {
        if (sigma.has(o)) continue;
        let nome = o;
        do nome = /\d$/.test(nome) ? `${nome}a` : `${nome}'`; while (usados.has(nome));
        usados.add(nome);
        sigma.set(o, nome);
      }
    }
    // estado salvo: o trecho reaplicado é descartado no fim
    const salvo = {
      d: this.d.clone(), linhas: new Map(this.linhas), caixas: [...this.caixas], circulos: new Map(this.circulos),
      iguais: new Map(this.iguais), grupos: new Map(this.grupos), obrigacoes: this.obrigacoes,
    };
    const BASE = 1_000_000 * (externas.length + 1), EXT = BASE - 500_000, HIP = BASE - 600_000;
    this.trocasAtivas.push(sigma);
    const caixasAgora = this.caixas.map((c) => c.inicio);
    const virtual = (num        , fatos        ) => this.linhas.set(num, { fatos, caixas: caixasAgora, tipo: "afirmacao" });
    try {
      for (const [i, L] of bloco.entries()) {
        const jL = lerJustificativa(L.justificativa);
        const refs        = [];
        for (const r of jL.refs) {
          if (r.tipo === "linha" && r.n >= a && r.n <= b) { refs.push({ ...r, n: BASE + r.n }); continue; }
          // referência de fora do trecho: a versão trocada precisa ser conhecida
          // (pode ser de uma caixa já encerrada: só a versão trocada é usada, e ela
          // precisa ser conhecida aqui)
          const origem = r.tipo === "hipotese" ? (r.n === undefined ? this.hipoteses.flat() : this.hipoteses[r.n - 1] ?? [])
            : r.n < n && this.linhas.has(r.n) ? this.linhas.get(r.n) .fatos : this.fatosDaRef(r, n);
          // linhas virtuais da reaplicação externa já estão trocadas por ela
          const jaTrocada = r.tipo === "linha" && r.n >= 400_000;
          const trocados = origem.map((f) => (jaTrocada ? substitui(this.norm(f), sigma) : substituiTudo(this.norm(f))));
          for (const g of trocados) {
            if (!this.conhecido(g)) return `a troca não preserva ${r.tipo === "hipotese" ? "a hipótese" : "a linha"} ${r.tipo === "hipotese" ? r.n ?? "" : `(${r.n})`}: ${descreve(g)} não é conhecido`;
          }
          const num = r.tipo === "hipotese" ? HIP + (r.n ?? 0) : EXT + r.n;
          virtual(num, trocados);
          refs.push({ tipo: "linha", n: num, papel: r.tipo === "linha" ? r.papel : undefined });
        }
        const Lt             = { ...L, conteudo: trocaTudo(L.conteudo), texto: undefined };
        const res = this.processaLinha(Lt, BASE + a + i, { ...jL, refs });
        if (!res.ok) return `linha (${a + i}) reaplicada com ${j.troca.map(([x, y]) => `${x}↔${y}`).join(", ")}: ${[...res.mensagens, ...res.obrigacoes.filter((o) => !o.ok).map((o) => `obrigação ${o.texto}`)].join("; ")}`;
      }
      // a conclusão é uma das linhas reaplicadas (no nível atual)
      const obtidos         = [];
      for (let k = a; k <= b; k++) if (this.acessivel(BASE + k)) obtidos.push(...this.linhas.get(BASE + k) .fatos.map((f) => this.norm(f)));
      // fatos de figura (AH ∦ EF quando H está na reta AB) também valem pelo diagrama
      const falta = fs.filter((f) => !obtidos.some((x) => mesmoFato(x, this.norm(f))) &&
        !(f.tipo === "paralelo" && obtidos.some((x) => this.mesmasRetas(x, this.norm(f)))));
      return falta.length ? `a reaplicação não produz ${falta.map(descreve).join("; ")}` : null;
    } finally {
      this.trocasAtivas.pop();
      Object.assign(this, { d: salvo.d, linhas: salvo.linhas, caixas: salvo.caixas, circulos: salvo.circulos, iguais: salvo.iguais, grupos: salvo.grupos });
      this.obrigacoes = salvo.obrigacoes;
    }
  }

  /** Um fato já conhecido: hipótese, linha acessível, consequência métrica ou diagrama. */
          conhecido(g      )          {
    const todos = [...this.hipoteses.flat(), ...[...this.linhas.keys()].filter((k) => this.acessivel(k)).flatMap((k) => this.linhas.get(k) .fatos)].map((f) => this.norm(f));
    if (todos.some((f) => mesmoFato(f, g))) return true;
    if (ehRel(g)) return consequenciaLinear(this.fatosMetricos(), g).ok;
    if (g.tipo === "cong") return false;
    if (ehDiagramatico(g) && !(g.tipo === "pontos" && g.op === "=")) {
      try { return this.literais(g).every((l) => this.consulta(l)); } catch { return false; }
    }
    return false;
  }

  // ── percurso ────────────────────────────────────────────────────────
          processaLinha(L            , n        , jDada                )                 {
    const anteriores = this.obrigacoes;
    this.obrigacoes = [];
    const res                 = {
      n, tipo: L.tipo, texto: L.texto ?? L.conteudo, justificativa: L.justificativa,
      ok: true, mensagens: [], obrigacoes: [],
    };
    const caixasAgora = () => this.caixas.map((c) => c.inicio);
    let fatos         = [];
    let caixasLinha                  = null;
    try {
      const j = jDada ?? lerJustificativa(L.justificativa);
      const grupoFechado = L.tipo === "afirmacao" && j.regras.includes("casos") ? this.encerraGrupo(j) : null;
      // um novo caso do mesmo grupo encerra o anterior antes de ser lido
      // (as identificações de pontos do caso anterior não valem mais)
      const grupoCaso = L.tipo === "caso" && j.regras.includes("casos") ? this.encerraCasoAnterior(j) : undefined;
      const conteudo = trocaPontos(L.conteudo, this.iguais);
      if (L.tipo === "construcao") {
        if (!L.texto) res.texto = textoConstrucao(lerConstrucao(L.conteudo), (nome) => this.circulos.get(nome));
        fatos = this.construir(lerConstrucao(conteudo), j, n);
      } else {
        const fs = formulasDoTexto(conteudo).flatMap(lerFormula);
        if (fs.length === 0) throw new Recusa("a afirmação não tem fórmula");
        // a contradição é exibida por extenso, como no livro: "(5) e (6) não podem
        // ser ambos verdadeiros" (o símbolo ⊥ é o do ângulo reto e da perpendicular)
        if (!L.texto && fs.length === 1 && fs[0].tipo === "absurdo") {
          const refs = j.refs.map((r) => (r.tipo === "linha" ? `(${r.n})` : r.n ? `a hipótese ${r.n}` : "as hipóteses"));
          if (j.regras.includes("casos")) res.texto = "todos os casos são impossíveis";
          else if (refs.length >= 2)
            res.texto = `${refs.slice(0, -1).join(", ")} e ${refs[refs.length - 1]} não podem ser ${refs.length === 2 ? "ambos verdadeiros" : "todos verdadeiros"}`;
          else if (refs.length === 1) res.texto = j.regras.includes("diagrama") ? `${refs[0]} contradiz a figura` : `contradição com ${refs[0]}`;
          else res.texto = j.regras.includes("diagrama") ? "contradição na figura" : "contradição";
        }
        if (L.tipo === "suposicao") {
          if (!j.regras.includes("absurdo")) throw new Recusa("uma suposição abre uma redução ao absurdo (justificativa: Absurdo)");
          this.caixas.push({ inicio: n, tipo: "suposicao", diagrama: this.d.clone(), iguais: new Map(this.iguais), suposicao: fs });
          for (const f of fs) this.afirmaNoDiagrama(f, `suposição (${n})`);
          fatos = fs;
        } else if (L.tipo === "caso") {
          if (!j.regras.includes("casos")) throw new Recusa("uma linha caso: é justificada por Casos (ou Casos (n) a partir do segundo)");
          fatos = fs;
          this.abreCaso(fs, j, n, grupoCaso);
        } else if (grupoFechado) {
          const motivo = this.fechaCasos(fs, grupoFechado);
          if (motivo) { res.ok = false; res.mensagens.push(motivo); }
          fatos = fs;
          for (const f of fs) this.afirmaNoDiagrama(f, `(${n})`);
        } else if (j.regras.includes("analogo")) {
          const motivo = this.analogo(fs, j, n);
          if (motivo) { res.ok = false; res.mensagens.push(motivo); }
          fatos = fs;
          for (const f of fs) this.afirmaNoDiagrama(f, `(${n})`);
        } else {
          const ja         = [];
          for (const f of fs) {
            const motivo = this.verificaFato(f, j, n, ja);
            if (motivo) { res.ok = false; res.mensagens.push(motivo); }
            ja.push(f);
          }
          fatos = fs;
          for (const f of fs) this.afirmaNoDiagrama(f, `(${n})`);
        }
      }
    } catch (e) {
      res.ok = false;
      res.mensagens.push((e         ).message);
    }
    res.obrigacoes = this.obrigacoes;
    if (res.obrigacoes.some((o) => !o.ok)) res.ok = false;
    this.linhas.set(n, { fatos, caixas: caixasLinha ?? caixasAgora(), tipo: L.tipo });
    this.obrigacoes = anteriores;
    return res;
  }

  verifica()            {
    const erros           = [];
    this.enunciado(erros);
    if (this.prop.primitiva) {
      // aceita sem demonstração: só o enunciado é conferido (lido e bem formado)
      for (const t of this.prop.tese) {
        try { if (formulasDoTexto(t.conteudo).flatMap(lerFormula).length === 0) erros.push(`tese sem fórmula: ${t.conteudo}`); }
        catch (e) { erros.push(`tese "${t.conteudo}": ${(e         ).message}`); }
      }
      const linhas = this.prop.prova.map((L, i)                 => ({
        n: i + 1, tipo: L.tipo, texto: L.texto ?? L.conteudo, justificativa: L.justificativa, ok: true, mensagens: [], obrigacoes: [],
      }));
      return { id: this.prop.id, ok: erros.length === 0, linhas, teses: this.prop.tese.map((t) => ({ texto: t.conteudo, ok: true })), erros };
    }
    const linhas = this.prop.prova.map((L, i) => this.processaLinha(L, i + 1));

    if (this.caixas.length) {
      const tipos = this.caixas.map((c) => `${c.tipo === "caso" ? "caso" : "suposição"} (${c.inicio})`);
      erros.push(`${tipos.join(", ")} não encerrado(s)`);
    }

    // teses
    const teses                  = this.prop.tese.map((t) => {
      try {
        const fs = formulasDoTexto(t.conteudo).flatMap(lerFormula);
        const topo = [...this.linhas.entries()].filter(([n, info]) => n < 400_000 && info.caixas.length === 0).flatMap(([, info]) => info.fatos);
        const falta = fs.filter((f) => !topo.some((x) => mesmoFato(x, f)) &&
          !(ehRel(f) && nc1(this.expande(topo).filter((p) => p.op === "="), f).ok) &&
          !(ehDiagramatico(f) && f.tipo !== "pontos" && (() => { try { return this.literais(f).every((l) => this.consulta(l)); } catch { return false; } })()));
        return falta.length
          ? { texto: t.conteudo, ok: false, mensagem: `não demonstrada: ${falta.map(descreve).join("; ")}` }
          : { texto: t.conteudo, ok: true };
      } catch (e) { return { texto: t.conteudo, ok: false, mensagem: (e         ).message }; }
    });
    for (const item of this.prop.construir) {
      try {
        for (const p of lerConstruir(item.conteudo)) if (!this.d.tipo(p)) erros.push(`o ponto ${p} não foi construído`);
      } catch (e) { erros.push((e         ).message); }
    }
    const ok = erros.length === 0 && linhas.every((l) => l.ok) && teses.every((t) => t.ok);
    return { id: this.prop.id, ok, linhas, teses, erros };
  }
}

/** Nomes dos objetos que uma linha de construção introduz (sem verificar). */
function novosConstrucao(texto        )           {
  try { return novosDe(lerConstrucao(texto)).map((o) => o.nome); } catch { return []; }
}

// ── substituição e unificação (uso de proposições) ─────────────────────

function pontosDe(f      )          {
  switch (f.tipo) {
    case "sobre": return [f.p, ...f.r];
    case "entre": return [f.a, f.b, f.c];
    case "lado": return [f.a, f.b, ...f.r];
    case "pontos": return [f.a, f.b];
    case "cong": return [...f.t1, ...f.t2];
    case "paralelo": case "perp": return [...f.r, ...f.s];
    case "tangente": return [...f.r, f.o, f.t];
    case "toque": return [f.o, f.p, f.t];
    case "rel": return [...f.esq.keys(), ...f.dir.keys()].flatMap((k) => pontosGrandeza(grandezaDeChave(k)));
    case "num": return [...f.esq.variaveis(), ...f.dir.variaveis()].flatMap(pontosDaVariavel);
    default: return [];
  }
}
function pontosGrandeza(g          )          {
  switch (g.tipo) {
    case "seg": case "quad": return [g.a, g.b];
    case "ret": return [g.a, g.b, g.c, g.d];
    case "ang": return [g.a, g.v, g.b];
    case "area": return g.pts;
    default: return [];
  }
}

function substituiGrandeza(g          , s                     )           {
  const m = (p       ) => s.get(p) ?? p;
  switch (g.tipo) {
    case "seg": case "quad": return { tipo: g.tipo, a: m(g.a), b: m(g.b) };
    case "ret": return { tipo: "ret", a: m(g.a), b: m(g.b), c: m(g.c), d: m(g.d) };
    case "ang": return { tipo: "ang", a: m(g.a), v: m(g.v), b: m(g.b) };
    case "area": return { tipo: "area", pts: g.pts.map(m) };
    default: return g;
  }
}
function substituiLin(l        , s                     )         {
  let out         = new Map();
  for (const [k, c] of l) out = somaLin(out, linearDe(substituiGrandeza(grandezaDeChave(k), s), c));
  return out;
}
function substitui(f      , s                     )       {
  const m = (p       ) => s.get(p) ?? p;
  switch (f.tipo) {
    case "rel": return { ...f, esq: substituiLin(f.esq, s), dir: substituiLin(f.dir, s) };
    case "num": return { ...f, esq: renomeiaPoli(f.esq, m), dir: renomeiaPoli(f.dir, m) };
    case "cong": return { tipo: "cong", t1: f.t1.map(m)                         , t2: f.t2.map(m)                          };
    case "paralelo": return { ...f, r: [m(f.r[0]), m(f.r[1])], s: [m(f.s[0]), m(f.s[1])] };
    case "perp": return { ...f, r: [m(f.r[0]), m(f.r[1])], s: [m(f.s[0]), m(f.s[1])] };
    case "pontos": return { ...f, a: m(f.a), b: m(f.b) };
    case "sobre": return { ...f, p: m(f.p), r: [m(f.r[0]), m(f.r[1])] };
    case "entre": return { tipo: "entre", a: m(f.a), b: m(f.b), c: m(f.c) };
    case "lado": return { ...f, a: m(f.a), b: m(f.b), r: [m(f.r[0]), m(f.r[1])] };
    case "tangente": return { ...f, r: [m(f.r[0]), m(f.r[1])], o: m(f.o), t: m(f.t) };
    case "toque": return { ...f, o: m(f.o), p: m(f.p), t: m(f.t) };
    default: return f;
  }
}

// A substituição não precisa ser injetiva: pontos distintos no enunciado podem
// coincidir na aplicação (dois triângulos com um lado comum); as distinções que
// importam são hipóteses (triângulos não degenerados) e são conferidas.
function* unePonto(p       , a       , s                     )                                 {
  const atual = s.get(p);
  if (atual !== undefined) { if (atual === a) yield s; return; }
  yield new Map(s).set(p, a);
}
function* unePontos(ps         , as         , s                     )                                 {
  if (ps.length !== as.length) return;
  if (ps.length === 0) { yield s; return; }
  for (const s1 of unePonto(ps[0], as[0], s)) yield* unePontos(ps.slice(1), as.slice(1), s1);
}
function variantes(g          )            {
  switch (g.tipo) {
    case "seg": case "quad": return [[g.a, g.b], [g.b, g.a]];
    case "ret": {
      const out            = [];
      for (const [x, y] of [[[g.a, g.b], [g.c, g.d]], [[g.c, g.d], [g.a, g.b]]])
        for (const u of [x, [x[1], x[0]]]) for (const v of [y, [y[1], y[0]]]) out.push([...u, ...v]);
      return out;
    }
    case "ang": return [[g.a, g.v, g.b], [g.b, g.v, g.a]];
    case "area": {
      const n = g.pts.length, out            = [];
      for (const seq of [g.pts, [...g.pts].reverse()]) for (let i = 0; i < n; i++) out.push([...seq.slice(i), ...seq.slice(0, i)]);
      return out;
    }
    default: return [[]];
  }
}
function* uneGrandeza(p          , a          , s                     )                                 {
  if (p.tipo !== a.tipo) return;
  if (p.tipo === "reto") { yield s; return; }
  if (p.tipo === "nome") { if ((a                    ).nome === p.nome) yield s; return; }
  const pp = pontosGrandeza(p);
  for (const v of variantes(a)) yield* unePontos(pp, v, s);
}
function* uneLin(p        , a        , s                     )                                 {
  if (p.size !== a.size) return;
  const ps = [...p.entries()], as = [...a.entries()];
  function* passo(i        , usados             , s1                     )                                 {
    if (i === ps.length) { yield s1; return; }
    const [kp, cp] = ps[i];
    for (let j = 0; j < as.length; j++) {
      if (usados.has(j) || !as[j][1].igual(cp)) continue;
      for (const s2 of uneGrandeza(grandezaDeChave(kp), grandezaDeChave(as[j][0]), s1)) yield* passo(i + 1, new Set(usados).add(j), s2);
    }
  }
  yield* passo(0, new Set(), s);
}
function* une(p      , a      , s                     )                                 {
  if (p.tipo === "rel" && a.tipo === "rel") {
    if (p.op !== a.op) return;
    for (const s1 of uneLin(p.esq, a.esq, s)) yield* uneLin(p.dir, a.dir, s1);
    if (p.op === "=" || p.op === "≠") for (const s1 of uneLin(p.esq, a.dir, s)) yield* uneLin(p.dir, a.esq, s1);
    return;
  }
  if (p.tipo === "cong" && a.tipo === "cong") {
    for (const [x, y] of [[a.t1, a.t2], [a.t2, a.t1]]) for (const pr of PERMS3)
      yield* unePontos([...p.t1, ...p.t2], [...pr.map((j) => x[j]), ...pr.map((j) => y[j])], s);
    return;
  }
  if (p.tipo === "paralelo" && a.tipo === "paralelo") {
    if (p.neg !== a.neg) return;
    for (const [r, t] of [[a.r, a.s], [a.s, a.r]]) for (const r2 of [r, [r[1], r[0]]]) for (const t2 of [t, [t[1], t[0]]])
      yield* unePontos([...p.r, ...p.s], [...r2, ...t2], s);
    return;
  }
  if (p.tipo === "perp" && a.tipo === "perp") {
    for (const [r, t] of [[a.r, a.s], [a.s, a.r]]) for (const r2 of [r, [r[1], r[0]]]) for (const t2 of [t, [t[1], t[0]]])
      yield* unePontos([...p.r, ...p.s], [...r2, ...t2], s);
    return;
  }
  if (p.tipo === "toque" && a.tipo === "toque" && p.dentro === a.dentro) {
    yield* unePontos([p.o, p.p, p.t], [a.o, a.p, a.t], s);
    if (!a.dentro) yield* unePontos([p.o, p.p, p.t], [a.p, a.o, a.t], s);
    return;
  }
  if (p.tipo === "tangente" && a.tipo === "tangente") {
    for (const r2 of [a.r, [a.r[1], a.r[0]]]) yield* unePontos([...p.r, p.o, p.t], [...r2, a.o, a.t], s);
    return;
  }
  if (p.tipo === "lado" && a.tipo === "lado" && p.mesmo === a.mesmo) {
    for (const [x, y] of [[a.a, a.b], [a.b, a.a]]) for (const r2 of [a.r, [a.r[1], a.r[0]]])
      yield* unePontos([p.a, p.b, ...p.r], [x, y, ...r2], s);
    return;
  }
  if (p.tipo === "entre" && a.tipo === "entre") {
    yield* unePontos([p.a, p.b, p.c], [a.a, a.b, a.c], s);
    yield* unePontos([p.a, p.b, p.c], [a.c, a.b, a.a], s);
    return;
  }
  if (p.tipo === "sobre" && a.tipo === "sobre" && p.neg === a.neg) {
    yield* unePontos([p.p, ...p.r], [a.p, ...a.r], s);
    yield* unePontos([p.p, ...p.r], [a.p, a.r[1], a.r[0]], s);
    return;
  }
  if (p.tipo === "pontos" && a.tipo === "pontos" && p.op === a.op) {
    yield* unePontos([p.a, p.b], [a.a, a.b], s);
    yield* unePontos([p.a, p.b], [a.b, a.a], s);
  }
  if (p.tipo === "num" && a.tipo === "num" && p.op === a.op) {
    const dp = p.esq.sub(p.dir), da = a.esq.sub(a.dir);
    const alvos = p.op === "=" || p.op === "≠" ? [da, da.neg()] : [da];
    for (const alvo of alvos) for (const s1 of uneTermos([...dp.termos], [...alvo.termos], s)) {
      const m = (x       ) => s1.get(x) ?? x;
      if (renomeiaPoli(dp, m).sub(alvo).ehZero()) yield s1;
    }
  }
}

// ── unificação de contas: termo a termo, medida a medida ─────────────────

                              
function fatores(m        )                     {
  return m ? m.split("*").map((f) => { const [v, e] = f.split("^"); return [v, e ? Number(e) : 1]; }) : [];
}
function* uneTermos(ps         , as         , s                     )                                 {
  if (ps.length === 0) { if (as.length === 0) yield s; return; }
  const [m, c] = ps[0];
  for (let j = 0; j < as.length; j++) {
    if (!as[j][1].igual(c)) continue;
    const resto = [...as.slice(0, j), ...as.slice(j + 1)];
    for (const s1 of uneFatores(fatores(m), fatores(as[j][0]), s)) yield* uneTermos(ps.slice(1), resto, s1);
  }
}
function* uneFatores(ps                    , as                    , s                     )                                 {
  if (ps.length !== as.length) return;
  if (ps.length === 0) { yield s; return; }
  const [v, e] = ps[0];
  for (let j = 0; j < as.length; j++) {
    if (as[j][1] !== e) continue;
    const resto = [...as.slice(0, j), ...as.slice(j + 1)];
    for (const s1 of uneMedida(v, as[j][0], s)) yield* uneFatores(ps.slice(1), resto, s1);
  }
}
/** Medida com medida: segmento em qualquer ordem; polígono girado ou refletido. */
function* uneMedida(v        , w        , s                     )                                 {
  const [p, a] = [pontosDaVariavel(v), pontosDaVariavel(w)];
  if (p.length !== a.length) return;
  for (const seq of [a, [...a].reverse()]) for (let i = 0; i < seq.length; i++)
    yield* unePontos(p, [...seq.slice(i), ...seq.slice(0, i)], s);
}
function* uneTodas(ps        , disponiveis        , s                     )                                 {
  if (ps.length === 0) { yield s; return; }
  for (const a of disponiveis) for (const s1 of une(ps[0], a, s)) yield* uneTodas(ps.slice(1), disponiveis, s1);
}

/** Limita a busca de NC 2/3/5 às premissas mais recentes quando há muitas. */
function poucas(ps           , f                             )           {
  return f(ps.length > 9 ? ps.slice(-9) : ps);
}

function descreve(f      )         {
  if (f.tipo === "rel") return `$${fatoTex(f)}$`;
  if (f.tipo === "num") return `$${fatoNumTex(f)}$`;
  if (f.tipo === "cong") return `$\\triangle ${f.t1.join("")} \\cong \\triangle ${f.t2.join("")}$`;
  return JSON.stringify(f);
}

/** Atalho: verifica uma proposição contra uma biblioteca. */
export function verificar(p            , bib            )            {
  return new Verificador(p, bib).verifica();
}

// ── medidas e contas ────────────────────────────────────────────────────

                                              
const OP_NUM                         = { "=": " = ", "<": " < ", "≤": " \\leq ", "≠": " \\neq " };
function fatoNumTex(f         )         { return `${poliTex(f.esq)}${OP_NUM[f.op]}${poliTex(f.dir)}`; }

/** A medida de uma relação entre grandezas, se ela só tem segmentos,
 *  quadrados, retângulos e áreas; null se houver ângulos ou nomes. */
function medidaDe(f         )                 {
  const lado = (l        )              => {
    let p = Poli.ZERO;
    for (const [k, c] of l) {
      const g = grandezaDeChave(k);
      let t      ;
      if (g.tipo === "seg") t = Poli.medida(g.a, g.b);
      else if (g.tipo === "quad") t = Poli.medida(g.a, g.b).potencia(2);
      else if (g.tipo === "ret") t = Poli.medida(g.a, g.b).mul(Poli.medida(g.c, g.d));
      else if (g.tipo === "area") t = Poli.area(g.pts);
      else return null;
      p = p.soma(t.escala(Numero.racional(c)));
    }
    return p;
  };
  const [e, d] = [lado(f.esq), lado(f.dir)];
  return e && d ? { tipo: "num", op: f.op, esq: e, dir: d } : null;
}

/** Conta: o fato segue das igualdades citadas por substituição. As
 *  medidas são positivas. Repete, enquanto houver novidade, nesta ordem:
 *  - uma igualdade com uma só medida desconhecida, de grau 1 ou 2, dá o seu
 *    valor (a raiz positiva que deixa positivas as medidas já expressas);
 *  - uma medida que aparece só no grau 1, multiplicada por um número ou por
 *    outras medidas, é isolada (divide-se por algo positivo) e substituída;
 *  - uma igualdade homogênea de grau 2 em duas medidas u, w dá u = t·w;
 *  - duas igualdades com um termo comum (de coeficiente numérico)
 *    combinam-se para eliminá-lo, se a nova tiver menos medidas.
 *  As medidas isoladas viram frações cujos denominadores são produtos de
 *  medidas, que não se anulam. No fim, o fato, com as substituições, deve
 *  ser uma identidade, um múltiplo de uma igualdade citada ou, para <, ≤ e
 *  ≠, uma desigualdade entre números. Devolve o motivo da recusa, ou null. */
function conta(citadas           , f         )                {
  const eqs = citadas.filter((c) => c.op === "=").map((c) => c.esq.sub(c.dir));
  let combinacoes = 0;
  const subst = new Map                ();
  const aplica = (p      ) => substituiFracao(p, subst);
  const fixa = (v        , x        ) => {
    const so = new Map([[v, x]]);
    for (const [k, e] of subst) subst.set(k, substituiFracao(e.n, so).div(substituiFracao(e.d, so)));
    subst.set(v, x);
  };
  // o numerador de uma igualdade, já substituída (o denominador não se anula)
  const numerador = (p      ) => aplica(p).n.semFatorComum();
  const passo = ()          => {
    const qs = eqs.map(numerador).filter((q) => !q.ehZero());
    for (const q of qs) {
      const vs = [...q.variaveis()];
      if (vs.length !== 1) continue;
      const cs = q.coeficientesEm(vs[0]);
      const rs = (cs && raizesPositivasDe(cs) || []).filter((x) => [...subst.values()].every((e) => {
        const so = new Map([[vs[0], Fracao.de(Poli.constante(x))]]);
        const c = substituiFracao(e.n, so).div(substituiFracao(e.d, so)).valor();
        return !c || c.sinal() > 0;
      }));
      if (rs.length === 1) { fixa(vs[0], Fracao.de(Poli.constante(rs[0]))); return true; }
    }
    for (const q of qs) for (const v of q.variaveis()) {
      const ab = q.linearEm(v);
      if (ab && ab[0].ehMonomio()) { fixa(v, new Fracao(ab[1].neg(), ab[0])); return true; }
    }
    for (const q of qs) {
      const h = q.homogeneo2();
      const t = h && raizPositivaDe(h[2]);
      if (h && t) { fixa(h[0], Fracao.de(Poli.daVariavel(h[1]).escala(t))); return true; }
    }
    // eliminação: c_j·q_i − c_i·q_j, com c o coeficiente do termo comum
    if (combinacoes < 30) for (let i = 0; i < qs.length; i++) for (let j = i + 1; j < qs.length; j++) {
      const [qi, qj] = [qs[i], qs[j]];
      const vi = qi.variaveis(), vj = qj.variaveis();
      for (const [m, ci] of qi.termos) {
        const cj = qj.termos.get(m);
        if (!m || !cj) continue;
        const r = qi.escala(cj).sub(qj.escala(ci)).semFatorComum();
        const vr = r.variaveis();
        if (r.ehZero() || vr.size >= Math.max(vi.size, vj.size)) continue;
        if (qs.some((q) => r.multiploDe(q))) continue;
        eqs.push(r);
        combinacoes++;
        return true;
      }
    }
    return false;
  };
  while (passo());
  const conhecidos = [...subst].flatMap(([v, e]) => { const x = e.valor(); return x ? [`$|${v}| = ${x.tex()}$`] : []; }).join(", ");
  const comValores = conhecidos ? ` (com ${conhecidos})` : "";
  if (f.op === "=") {
    const g = numerador(f.esq.sub(f.dir));
    if (g.ehZero()) return null;
    if (eqs.some((p) => g.multiploDe(numerador(p)))) return null;
    return `$${fatoNumTex(f)}$ não segue das igualdades citadas${comValores}`;
  }
  const c = aplica(f.esq.sub(f.dir)).valor();
  if (!c) return `para concluir $${fatoNumTex(f)}$ as medidas precisam de valores conhecidos${comValores}`;
  const sg = c.sinal();
  const vale = f.op === "<" ? sg < 0 : f.op === "≤" ? sg <= 0 : sg !== 0;
  return vale ? null : `$${fatoNumTex(f)}$ é falso${comValores}`;
}
