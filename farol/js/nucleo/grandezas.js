// Motor de grandezas: as Noções Comuns e a aritmética linear das grandezas.
//
// Segmentos, ângulos e áreas são grandezas positivas (sem zero), somáveis e
// comparáveis, como em Euclides. Duas camadas:
//
//  1. Regras por forma — cada uma confere que o passo tem exatamente a forma
//     da noção comum citada (níveis de rigor 0–2):
//       NC 1   coisas iguais a uma terceira são iguais (cadeias de igualdades)
//       NC 2/3 somar ou subtrair iguais a iguais
//       NC 2'  monotonia: a < b  ⇒  a + c < b + c
//       NC 5   o todo é maior que a parte
//       Ord    cadeias de =, < e ≤ (transitividade)
//
//  2. Consequência linear geral (nível 3, justificativa "Grandezas"):
//     eliminação de Fourier–Motzkin sobre ℚ, com todas as grandezas > 0.
//     Cada sucesso traz um certificado de Farkas, conferido à parte por
//     `confereCertificado` (critério de de Bruijn: o núcleo não confia no
//     motor). A correção sobre ℚ vale para todo monoide cancelativo
//     ordenado de grandezas positivas (especificação, Prop. 4.1).

import { Racional } from "./racional.js";
import {              chaveLin, subLin, somaLin, escalaLin, linearTex } from "./termos.js";
                                          

                                                     

/** Diferença esquerda − direita de uma relação. */
export const diferenca = (f         )         => subLin(f.esq, f.dir);

                                                                                                  
const aceito = (certificados                )           => ({ ok: true, certificados });
const recusado = (motivo        )           => ({ ok: false, motivo });

export function fatoTex(f         )         {
  return `${linearTex(f.esq)} ${f.op} ${linearTex(f.dir)}`;
}

// ── 1. Regras por forma ─────────────────────────────────────────────────

/** Combinações de coeficientes −1, 0 e +1 para n premissas (0 = premissa
 *  não usada; as citadas a mais não atrapalham). */
function* sinais(n        )                      {
  const total = 3 ** n;
  for (let m = 0; m < total; m++) {
    const eps           = [];
    let x = m;
    for (let i = 0; i < n; i++) { eps.push((x % 3) - 1); x = Math.floor(x / 3); }
    yield eps;
  }
}

function combinacao(difs          , eps          )         {
  let total         = new Map();
  difs.forEach((d, i) => { total = somaLin(total, d, new Racional(eps[i])); });
  return total;
}

const LIMITE_PREMISSAS = 9;

/** NC 1: a conclusão a = b segue por cadeias de igualdades entre as premissas. */
export function nc1(premissas           , conclusao         )           {
  if (conclusao.op !== "=") return recusado("a NC 1 conclui uma igualdade");
  if (premissas.some((p) => p.op !== "=")) return recusado("a NC 1 só usa igualdades");
  const pai = new Map                ();
  const raiz = (k        )         => {
    while (pai.has(k) && pai.get(k) !== k) k = pai.get(k) ;
    return k;
  };
  for (const p of premissas) pai.set(raiz(chaveLin(p.esq)), raiz(chaveLin(p.dir)));
  if (raiz(chaveLin(conclusao.esq)) === raiz(chaveLin(conclusao.dir))) return aceito();
  return recusado(`${fatoTex(conclusao)} não segue das igualdades citadas por transitividade`);
}

/** NC 2 e NC 3: somar ou subtrair iguais. A diferença da conclusão é uma
 *  soma ±1 das diferenças das premissas (todas igualdades). */
export function nc2(premissas           , conclusao         )           {
  if (conclusao.op !== "=") return recusado("somar ou subtrair iguais conclui uma igualdade");
  if (premissas.some((p) => p.op !== "=")) return recusado("só se somam ou subtraem igualdades");
  if (premissas.length > LIMITE_PREMISSAS) return recusado("premissas demais");
  const alvo = diferenca(conclusao);
  const difs = premissas.map(diferenca);
  for (const eps of sinais(difs.length)) {
    if (subLin(combinacao(difs, eps), alvo).size === 0) return aceito();
  }
  return recusado(`${fatoTex(conclusao)} não resulta de somar ou subtrair as igualdades citadas`);
}

/** NC 2': de a < b (ou a ≤ b) e igualdades, conclui a + c < b + c. */
export function nc2Monotonia(premissas           , conclusao         )           {
  if (conclusao.op !== "<" && conclusao.op !== "≤") return recusado("a monotonia conclui uma desigualdade");
  const desig = premissas.filter((p) => p.op === "<" || p.op === "≤");
  const iguais = premissas.filter((p) => p.op === "=");
  if (desig.length !== 1 || iguais.length + 1 !== premissas.length)
    return recusado("a monotonia parte de exatamente uma desigualdade (e, se preciso, igualdades)");
  if (conclusao.op === "<" && desig[0].op !== "<")
    return recusado("de uma desigualdade não estrita não sai uma estrita");
  const alvo = diferenca(conclusao);
  const base = diferenca(desig[0]);
  const difs = iguais.map(diferenca);
  for (const eps of sinais(difs.length)) {
    if (subLin(somaLin(base, combinacao(difs, eps)), alvo).size === 0) return aceito();
  }
  return recusado(`${fatoTex(conclusao)} não resulta de somar o mesmo aos dois lados de ${fatoTex(desig[0])}`);
}

/** NC 5: o todo é maior que a parte. Conclui P < T quando, pelas
 *  igualdades citadas, T − P é uma soma de grandezas (coeficientes > 0). */
export function nc5(premissas           , conclusao         )           {
  if (conclusao.op !== "<") return recusado("a NC 5 conclui uma desigualdade estrita");
  if (premissas.some((p) => p.op !== "=")) return recusado("a NC 5 usa igualdades (o todo = soma das partes)");
  if (premissas.length > LIMITE_PREMISSAS) return recusado("premissas demais");
  const todoMenosParte = subLin(conclusao.dir, conclusao.esq);
  const difs = premissas.map(diferenca);
  for (const eps of sinais(difs.length)) {
    const resto = subLin(todoMenosParte, combinacao(difs, eps));
    if (resto.size > 0 && [...resto.values()].every((c) => c.sinal > 0)) return aceito();
  }
  return recusado(`não se vê ${linearTex(conclusao.esq)} como parte de ${linearTex(conclusao.dir)} pelas igualdades citadas`);
}

/** Ord: cadeias de =, < e ≤ entre as expressões (transitividade). */
export function ord(premissas           , conclusao         )           {
  if (conclusao.op === "≠") return recusado("Ord não conclui ≠");
  if (conclusao.op === "=") return nc1(premissas.filter((p) => p.op === "="), conclusao);
  // nós: expressões canônicas; arestas a → b significam a < b (estrita) ou a ≤ b
  const arestas = new Map                                              ();
  const liga = (a        , b        , estrita         ) => {
    if (!arestas.has(a)) arestas.set(a, []);
    arestas.get(a) .push({ para: b, estrita });
  };
  for (const p of premissas) {
    const a = chaveLin(p.esq), b = chaveLin(p.dir);
    if (p.op === "=") { liga(a, b, false); liga(b, a, false); }
    else if (p.op === "<") liga(a, b, true);
    else if (p.op === "≤") liga(a, b, false);
  }
  const ini = chaveLin(conclusao.esq), fim = chaveLin(conclusao.dir);
  const querEstrita = conclusao.op === "<";
  // busca em largura sobre (nó, já passou por aresta estrita?)
  const visto = new Set        ();
  const fila                      = [[ini, false]];
  while (fila.length) {
    const [no, estrita] = fila.shift() ;
    if (no === fim && no !== ini && (estrita || !querEstrita)) return aceito();
    const id = `${no}|${estrita}`;
    if (visto.has(id)) continue;
    visto.add(id);
    for (const a of arestas.get(no) ?? []) fila.push([a.para, estrita || a.estrita]);
  }
  return recusado(`${fatoTex(conclusao)} não segue das relações citadas por transitividade`);
}

// ── 2. Consequência linear (Fourier–Motzkin com certificado) ────────────

/** Restrição homogênea Σ coef·x  (> | ≥)  0, com sua origem. */
                                                                                 

/** Restrição de base: a origem de cada linha do certificado. */
                                                                      

/** Multiplicadores λ ≥ 0 sobre as restrições de base: Σ λᵢ·coefᵢ = 0, com
 *  algum λᵢ > 0 numa restrição estrita — isto é, 0 > 0, uma contradição. */
                                                                          

function restricoesDe(f         , origem        )         {
  const d = diferenca(f); // esq − dir
  const menosD = escalaLin(d, Racional.UM.neg());
  switch (f.op) {
    case "=": return [{ coef: d, estrita: false, origem }, { coef: menosD, estrita: false, origem }];
    case "<": return [{ coef: menosD, estrita: true, origem }];   // dir − esq > 0
    case "≤": return [{ coef: menosD, estrita: false, origem }];  // dir − esq ≥ 0
    case "≠": return [];                                          // não convexo: ignorado
  }
}

function chaveRestricao(c        , estrita         )         {
  // normaliza pela primeira parcela, para eliminar múltiplos positivos
  const pares = [...c.entries()].sort(([x], [y]) => (x < y ? -1 : 1));
  if (pares.length === 0) return estrita ? ">0" : "≥0";
  const f = pares[0][1].sinal < 0 ? pares[0][1].neg() : pares[0][1];
  return (estrita ? ">" : "≥") + pares.map(([k, v]) => `${v.div(f)}*${k}`).join("+");
}

const LIMITE_RESTRICOES = 20000;

/** Procura uma contradição (0 > 0) no sistema; devolve os multiplicadores. */
function refuta(base        )                                                {
  let atuais              = base.map((b, i) => ({
    coef: b.coef, estrita: b.estrita, mult: new Map([[i, Racional.UM]]),
  }));
  for (;;) {
    for (const c of atuais) if (c.coef.size === 0 && c.estrita) return c.mult;
    atuais = atuais.filter((c) => c.coef.size > 0);
    const vars = new Set        ();
    for (const c of atuais) for (const k of c.coef.keys()) vars.add(k);
    if (vars.size === 0) return null;
    // elimina a variável que gera menos combinações
    let melhor = "", custo = Infinity;
    for (const v of vars) {
      let p = 0, n = 0;
      for (const c of atuais) { const s = c.coef.get(v)?.sinal ?? 0; if (s > 0) p++; else if (s < 0) n++; }
      if (p * n - p - n < custo) { custo = p * n - p - n; melhor = v; }
    }
    const pos              = [], neg              = [], resto              = [];
    for (const c of atuais) {
      const s = c.coef.get(melhor)?.sinal ?? 0;
      (s > 0 ? pos : s < 0 ? neg : resto).push(c);
    }
    const novas = new Map                   ();
    for (const c of resto) novas.set(chaveRestricao(c.coef, c.estrita), c);
    for (const p of pos) for (const n of neg) {
      const a = p.coef.get(melhor) , b = n.coef.get(melhor) .neg(); // a, b > 0
      const coef = somaLin(escalaLin(p.coef, b), n.coef, a);
      const mult = new Map                  ();
      for (const [i, l] of p.mult) mult.set(i, l.mul(b));
      for (const [i, l] of n.mult) mult.set(i, (mult.get(i) ?? Racional.ZERO).soma(l.mul(a)));
      const estrita = p.estrita || n.estrita;
      const k = chaveRestricao(coef, estrita);
      if (!novas.has(k)) novas.set(k, { coef, estrita, mult });
    }
    atuais = [...novas.values()];
    if (atuais.length > LIMITE_RESTRICOES) return "inconclusivo";
  }
}

/** Confere um certificado sem usar o motor: Σλᵢ·coefᵢ = 0, λ ≥ 0, e algum λ>0 estrito. */
export function confereCertificado(c             )          {
  let soma         = new Map();
  let algumEstrito = false;
  for (const [i, l] of c.lambda) {
    if (l.sinal < 0) return false;
    if (l.sinal === 0) continue;
    soma = somaLin(soma, c.base[i].coef, l);
    if (c.base[i].estrita) algumEstrito = true;
  }
  return soma.size === 0 && algumEstrito;
}

/** As premissas são contraditórias entre si (para a regra Contradição)? */
export function inconsistentes(premissas           )           {
  const base         = [];
  premissas.forEach((p, i) => base.push(...restricoesDe(p, `premissa ${i + 1}`)));
  base.push(...positividade(premissas));
  const r = refuta(base);
  if (r === "inconclusivo") return recusado("cálculo grande demais (inconclusivo)");
  if (r === null) return recusado("as premissas citadas não são contraditórias");
  const cert = { base, lambda: r };
  if (!confereCertificado(cert)) throw new Error("certificado inválido: erro interno do motor");
  return aceito([cert]);
}

/** As grandezas citadas são positivas: x > 0 para cada termo que aparece. */
function positividade(fatos           )         {
  const termos = new Set        ();
  for (const f of fatos) for (const k of [...f.esq.keys(), ...f.dir.keys()]) termos.add(k);
  return [...termos].sort().map((k) => ({ coef: new Map([[k, Racional.UM]]), estrita: true, origem: `${k} > 0` }));
}

/** A conclusão é consequência linear das premissas (grandezas positivas)? */
export function consequenciaLinear(premissas           , conclusao         )           {
  const base         = [];
  premissas.forEach((p, i) => base.push(...restricoesDe(p, `premissa ${i + 1}`)));
  base.push(...positividade([...premissas, conclusao]));
  // negações da conclusão: cada uma precisa ser refutada
  const d = diferenca(conclusao); // esq − dir
  const menosD = escalaLin(d, Racional.UM.neg());
  const negacoes           = {
    "=": [[{ coef: d, estrita: true, origem: "negação" }], [{ coef: menosD, estrita: true, origem: "negação" }]],
    "<": [[{ coef: d, estrita: false, origem: "negação" }]],
    "≤": [[{ coef: d, estrita: true, origem: "negação" }]],
    "≠": [[{ coef: d, estrita: false, origem: "negação" }, { coef: menosD, estrita: false, origem: "negação" }]],
  }[conclusao.op];
  const certificados                = [];
  for (const neg of negacoes) {
    const sistema = [...base, ...neg];
    const r = refuta(sistema);
    if (r === "inconclusivo") return recusado("cálculo grande demais (inconclusivo)");
    if (r === null) return recusado(`${fatoTex(conclusao)} não é consequência das premissas citadas`);
    const cert = { base: sistema, lambda: r };
    if (!confereCertificado(cert)) throw new Error("certificado inválido: erro interno do motor");
    certificados.push(cert);
  }
  return aceito(certificados);
}
