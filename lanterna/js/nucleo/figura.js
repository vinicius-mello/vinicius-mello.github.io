// Figura numérica: a execução de um programa de construção.
//
// Os pontos dados são livres (o usuário os arrasta); cada construção é uma
// função dos objetos anteriores. A figura serve para desenhar, para o aluno
// escolher objetos e para o Cético procurar contraexemplos — nunca para provar.
//
// Uma proposição-problema citada numa construção (E := I.23(...)) é executada
// recursivamente pela sua própria demonstração. Nos grupos de casos, só o
// ramo cujo caso vale na figura é executado; numa suposição (redução ao
// absurdo), as construções são executadas quando possível.

                                                           
import { grandezaDeChave } from "./termos.js";
import {            lerFormula, formulasDoTexto } from "./formulas.js";
import {                 } from "./pharos.js";
import { lerConstrucao, lerDado, pontosDoDado, lerConstruir,                              } from "./construcoes.js";
import { lerJustificativa } from "./justificativas.js";
                                                   

                                          
                                        

/** Um traço desenhado: segmento entre dois pontos nomeados, ou círculo. */
                   
                                                   
                                                                          

                      
                      
                           
                                                                      
                                                      
                  
                                                            
                  
                                                                    
                             
                                                                  
                                              
                                                                                             
                        
  

const EPS = 1e-7;

// ── geometria elementar ───────────────────────────────────────────────

const sub = (p    , q    )     => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p    , q    )     => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p    , k        )     => ({ x: p.x * k, y: p.y * k });
const dot = (p    , q    ) => p.x * q.x + p.y * q.y;
const cruz = (p    , q    ) => p.x * q.y - p.y * q.x;
export const dist = (p    , q    ) => Math.hypot(p.x - q.x, p.y - q.y);
const unit = (p    )     => { const n = Math.hypot(p.x, p.y); return { x: p.x / n, y: p.y / n }; };
/** Lado de P em relação à reta AB: positivo, negativo ou ~0. */
export const lado = (a    , b    , p    ) => cruz(sub(b, a), sub(p, a)) / (dist(a, b) || 1);

function interRetas(a    , b    , c    , d    )            {
  const r = sub(b, a), s = sub(d, c);
  const den = cruz(r, s);
  if (Math.abs(den) < EPS * dist(a, b) * dist(c, d)) return null;
  const t = cruz(sub(c, a), s) / den;
  return add(a, mul(r, t));
}
function interRetaCirc(a    , b    , k      )       {
  const d = unit(sub(b, a));
  const f = sub(a, k.c);
  const bb = dot(f, d), cc = dot(f, f) - k.r * k.r;
  const disc = bb * bb - cc;
  if (disc < -EPS) return [];
  const raiz = Math.sqrt(Math.max(disc, 0));
  // em ordem ao longo da direção a → b
  return [add(a, mul(d, -bb - raiz)), add(a, mul(d, -bb + raiz))];
}
function interCircs(k      , m      )       {
  const d = dist(k.c, m.c);
  if (d < EPS || d > k.r + m.r + EPS || d < Math.abs(k.r - m.r) - EPS) return [];
  const a = (k.r * k.r - m.r * m.r + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(k.r * k.r - a * a, 0));
  const u = unit(sub(m.c, k.c));
  const base = add(k.c, mul(u, a));
  const n = { x: -u.y, y: u.x };
  // primeiro o ponto à esquerda da reta dos centros (orientada de k para m)
  return [add(base, mul(n, h)), add(base, mul(n, -h))];
}

/** Pontos comuns de duas retas ou círculos da figura (retas dadas por dois pontos). */
export function intersecoesNum(fig        , x                                                , y                                                )       {
  const P = fig.pts;
  const reta = (o                          ) => [P.get(o.reta[0]), P.get(o.reta[1])]                                    ;
  if ("reta" in x && "reta" in y) {
    const [a, b] = reta(x), [c, d] = reta(y);
    if (!a || !b || !c || !d) return [];
    const q = interRetas(a, b, c, d);
    return q ? [q] : [];
  }
  if ("circulo" in x && "circulo" in y) {
    const [k, m] = [fig.circs.get(x.circulo), fig.circs.get(y.circulo)];
    return k && m ? interCircs(k, m) : [];
  }
  const r = ("reta" in x ? x : y)                            ;
  const k = fig.circs.get(("circulo" in x ? x : y                       ).circulo          );
  const [a, b] = reta(r);
  return a && b && k ? interRetaCirc(a, b, k) : [];
}

/** Ângulo AVB em radianos (0..π). */
export function anguloNum(a    , v    , b    )         {
  const u = sub(a, v), w = sub(b, v);
  return Math.atan2(Math.abs(cruz(u, w)), dot(u, w));
}
function areaNum(ps      )         {
  let s = 0;
  for (let i = 0; i < ps.length; i++) s += cruz(ps[i], ps[(i + 1) % ps.length]);
  return Math.abs(s) / 2;
}

// ── avaliação numérica de fatos ───────────────────────────────────────

/** Valor numérico de uma grandeza na figura (ou undefined se faltar algo). */
export function valorGrandeza(g          , P                )                     {
  const p = (n       ) => P.get(n);
  switch (g.tipo) {
    case "seg": { const [a, b] = [p(g.a), p(g.b)]; return a && b ? dist(a, b) : undefined; }
    case "quad": { const [a, b] = [p(g.a), p(g.b)]; return a && b ? dist(a, b) ** 2 : undefined; }
    case "ret": { const [a, b, c, d] = [p(g.a), p(g.b), p(g.c), p(g.d)]; return a && b && c && d ? dist(a, b) * dist(c, d) : undefined; }
    case "ang": { const [a, v, b] = [p(g.a), p(g.v), p(g.b)]; return a && v && b ? anguloNum(a, v, b) : undefined; }
    case "area": { const ps = g.pts.map(p); return ps.every(Boolean) ? areaNum(ps        ) : undefined; }
    case "reto": return Math.PI / 2;
    case "nome": return undefined;
  }
}
function valorLinear(l        , P                )                     {
  let s = 0;
  for (const [k, c] of l) {
    const v = valorGrandeza(grandezaDeChave(k), P);
    if (v === undefined) return undefined;
    s += v * (Number(c.num) / Number(c.den));
  }
  return s;
}

/** O fato vale na figura? (undefined quando não dá para avaliar) */
export function avaliaFato(f      , P                )                      {
  const p = (n       ) => P.get(n);
  const tol = (x        ) => 1e-6 * Math.max(1, Math.abs(x));
  switch (f.tipo) {
    case "rel": {
      const [e, d] = [valorLinear(f.esq, P), valorLinear(f.dir, P)];
      if (e === undefined || d === undefined) return undefined;
      const t = tol(Math.max(Math.abs(e), Math.abs(d)));
      switch (f.op) {
        case "=": return Math.abs(e - d) <= t;
        case "<": return e < d - t;
        case "≤": return e <= d + t;
        case "≠": return Math.abs(e - d) > t;
      }
      return undefined;
    }
    case "pontos": {
      const [a, b] = [p(f.a), p(f.b)];
      if (!a || !b) return undefined;
      const igual = dist(a, b) < 1e-6;
      return f.op === "=" ? igual : !igual;
    }
    case "sobre": {
      const [x, a, b] = [p(f.p), p(f.r[0]), p(f.r[1])];
      if (!x || !a || !b) return undefined;
      const em = Math.abs(lado(a, b, x)) < 1e-6;
      return f.neg ? !em : em;
    }
    case "entre": {
      const [a, b, c] = [p(f.a), p(f.b), p(f.c)];
      if (!a || !b || !c) return undefined;
      if (Math.abs(lado(a, c, b)) > 1e-6) return false;
      const t = dot(sub(b, a), sub(c, a)) / dot(sub(c, a), sub(c, a));
      return t > 1e-9 && t < 1 - 1e-9;
    }
    case "lado": {
      const [x, y, a, b] = [p(f.a), p(f.b), p(f.r[0]), p(f.r[1])];
      if (!x || !y || !a || !b) return undefined;
      const [sx, sy] = [lado(a, b, x), lado(a, b, y)];
      if (Math.abs(sx) < 1e-6 || Math.abs(sy) < 1e-6) return false;
      return f.mesmo ? sx * sy > 0 : sx * sy < 0;
    }
    case "paralelo": {
      const [a, b, c, d] = [p(f.r[0]), p(f.r[1]), p(f.s[0]), p(f.s[1])];
      if (!a || !b || !c || !d) return undefined;
      const par = Math.abs(cruz(unit(sub(b, a)), unit(sub(d, c)))) < 1e-6 && Math.abs(lado(a, b, c)) > 1e-6;
      return f.neg ? !par : par;
    }
    case "toque": {
      const [o, q, t] = [p(f.o), p(f.p), p(f.t)];
      if (!o || !q || !t) return undefined;
      const tol = 1e-6 * Math.max(1, dist(o, t) + dist(q, t));
      return f.dentro ? Math.abs(dist(o, t) - dist(o, q) - dist(q, t)) < tol && dist(o, q) > tol
        : Math.abs(dist(o, q) - dist(o, t) - dist(q, t)) < tol;
    }
    case "tangente": {
      const [a, b, o, t] = [p(f.r[0]), p(f.r[1]), p(f.o), p(f.t)];
      if (!a || !b || !o || !t) return undefined;
      return Math.abs(lado(a, b, t)) < 1e-6 * Math.max(1, dist(a, b)) && Math.abs(dot(unit(sub(b, a)), unit(sub(t, o)))) < 1e-6;
    }
    case "perp": {
      const [a, b, c, d] = [p(f.r[0]), p(f.r[1]), p(f.s[0]), p(f.s[1])];
      if (!a || !b || !c || !d) return undefined;
      return Math.abs(dot(unit(sub(b, a)), unit(sub(d, c)))) < 1e-6;
    }
    case "cong": {
      const [t1, t2] = [f.t1.map(p), f.t2.map(p)];
      if (![...t1, ...t2].every(Boolean)) return undefined;
      const [a, b, c] = t1        , [d, e, g] = t2        ;
      const ok = (x        , y        ) => Math.abs(x - y) < 1e-6 * Math.max(1, x);
      return ok(dist(a, b), dist(d, e)) && ok(dist(b, c), dist(e, g)) && ok(dist(c, a), dist(g, d));
    }
    case "absurdo": return false;
  }
}

/** Todos os fatos de um texto valem na figura? */
export function avaliaTexto(texto        , P                )                      {
  let fs        ;
  try { fs = formulasDoTexto(texto).flatMap(lerFormula); } catch { return undefined; }
  if (fs.length === 0) return undefined;
  let tudo                      = true;
  for (const f of fs) {
    const v = avaliaFato(f, P);
    if (v === false) return false;
    if (v === undefined) tudo = undefined;
  }
  return tudo;
}

/** Segmentos mencionados num fato (para desenhar). */
function segmentosDoFato(f      )                   {
  const out                   = [];
  if (f.tipo === "rel") {
    for (const k of [...f.esq.keys(), ...f.dir.keys()]) {
      const g = grandezaDeChave(k);
      if (g.tipo === "seg") out.push([g.a, g.b]);
    }
  }
  if (f.tipo === "paralelo" || f.tipo === "perp") out.push(f.r, f.s);
  if (f.tipo === "cong") for (const t of [f.t1, f.t2]) out.push([t[0], t[1]], [t[1], t[2]], [t[2], t[0]]);
  return out;
}

// ── execução ──────────────────────────────────────────────────────────

/** Posições padrão para pontos dados sem posição conhecida. */
function posicaoPadrao(i        , n        )     {
  if (n === 2) return [{ x: -2, y: 0 }, { x: 2, y: 0 }][i];
  if (n === 3) return [{ x: -2.5, y: 0 }, { x: 2.5, y: 0 }, { x: -0.5, y: 3 }][i];
  const ang = Math.PI / 2 + (2 * Math.PI * i) / n;
  return { x: 3 * Math.cos(ang), y: 3 * Math.sin(ang) };
}

/** Pontos dados de uma proposição, na ordem dos argumentos (I.23(B, A, C, ...)). */
export function pontosDados(p            )          {
  const out          = [];
  for (const d of p.dado) { try { out.push(...pontosDoDado(lerDado(d.conteudo))); } catch { /* inválido */ } }
  return out;
}

/** Comprimento pedido em "com BE = CD": o lado da igualdade que não tem o ponto novo. */
function comprimento(com        , novo       , P                )                     {
  const lados = com.split("=").map((x) => x.replace(/\s/g, ""));
  if (lados.length !== 2) return undefined;
  const outro = lados.find((x) => !x.includes(novo)) ?? lados[1];
  const m = outro.match(/^([A-Z]'*)([A-Z]'*)$/);
  if (!m) return undefined;
  const [a, b] = [P.get(m[1]), P.get(m[2])];
  return a && b ? dist(a, b) : undefined;
}

export function executar(prop            , bib            , posicoes                 = new Map(), profundidade = 0)         {
  const fig         = { pts: new Map(), circs: new Map(), defCirc: new Map(), tracos: [], livres: [], origem: new Map(), falhas: [], hipoteticas: [] };
  const P = fig.pts;
  const dados = pontosDados(prop);
  dados.forEach((n, i) => {
    if (P.has(n)) return;
    P.set(n, posicoes.get(n) ?? posicaoPadrao(i, dados.length));
    fig.livres.push(n);
    fig.origem.set(n, 0);
  });
  // traços dos dados
  for (const d of prop.dado) {
    try {
      const x = lerDado(d.conteudo);
      if (x.k === "segmento") fig.tracos.push({ k: "seg", a: x.a, b: x.b, linha: 0 });
      if (x.k === "triangulo") for (let i = 0; i < 3; i++) fig.tracos.push({ k: "seg", a: x.pts[i], b: x.pts[(i + 1) % 3], linha: 0 });
      if (x.k === "angulo") fig.tracos.push({ k: "seg", a: x.v, b: x.a, linha: 0 }, { k: "seg", a: x.v, b: x.b, linha: 0 });
    } catch { /* inválido */ }
  }

  // caixas: casos (executa só o ramo verdadeiro) e suposições
                                                                                             
  const caixas          = [];
  const escolhido = new Map                 (); // grupo → algum ramo verdadeiro já escolhido
  const execAtual = () => (caixas.length ? caixas[caixas.length - 1].exec : true);

  // numa proposição primitiva, a "prova" é texto histórico
  if (!prop.primitiva) prop.prova.forEach((L, i) => {
    const n = i + 1;
    let refs           = [];
    let regras           = [];
    try { const j = lerJustificativa(L.justificativa); refs = j.refs.filter((r) => r.tipo === "linha").map((r) => (r                 ).n); regras = j.regras; } catch { /* inválida */ }
    if (L.tipo === "caso") {
      let grupo = n;
      if (refs.length) {
        grupo = refs[0];
        // fecha o caso anterior do grupo
        while (caixas.length && !(caixas[caixas.length - 1].tipo === "caso" && caixas[caixas.length - 1].grupo === grupo)) caixas.pop();
        caixas.pop();
      } else escolhido.set(grupo, false);
      const pai = execAtual();
      const vale = avaliaTexto(L.conteudo, P) !== false;
      const exec = pai && !escolhido.get(grupo) && vale;
      if (exec) escolhido.set(grupo, true);
      caixas.push({ tipo: "caso", inicio: n, grupo, exec });
      return;
    }
    if (L.tipo === "suposicao") { caixas.push({ tipo: "suposicao", inicio: n, exec: execAtual() }); return; }
    if (L.tipo === "afirmacao") {
      if (regras.includes("casos") && refs.length) {
        const g = refs[0];
        while (caixas.length && !(caixas[caixas.length - 1].tipo === "caso" && caixas[caixas.length - 1].grupo === g)) caixas.pop();
        caixas.pop();
      } else if (regras.includes("absurdo") && refs.length) {
        const k = caixas.map((c) => c.inicio).lastIndexOf(refs[0]);
        if (k >= 0) caixas.splice(k);
      }
      return;
    }
    // construção
    if (!execAtual()) return;
    try {
      construir(lerConstrucao(L.conteudo), n);
    } catch (e) {
      if (caixas.some((c) => c.tipo === "suposicao")) fig.hipoteticas.push(n);
      else fig.falhas.push({ linha: n, motivo: (e         ).message });
    }
  });
  return fig;

  function poe(nome       , p    , n        ) {
    P.set(nome, p);
    fig.origem.set(nome, n);
  }
  function precisa(nome       )     {
    const p = P.get(nome);
    if (!p) throw new Error(`o ponto ${nome} não está na figura`);
    return p;
  }
  function circ(nome        )       {
    const k = fig.circs.get(nome);
    if (!k) throw new Error(`o círculo ${nome} não está na figura`);
    return k;
  }
  function escolhe(cands      , c                                          , retaDir           )     {
    let cs = cands;
    if (c.lado) {
      const [a, b, ref] = [precisa(c.lado.r[0]), precisa(c.lado.r[1]), precisa(c.lado.ref)];
      const s = Math.sign(lado(a, b, ref));
      cs = cs.filter((p) => (c.lado .mesmo ? Math.sign(lado(a, b, p)) === s : Math.sign(lado(a, b, p)) === -s));
    }
    if (c.alem && retaDir) {
      const al = precisa(c.alem);
      const outro = dist(retaDir[0], al) > EPS ? retaDir[0] : retaDir[1];
      const dir = sub(al, outro);
      cs = cs.filter((p) => dot(sub(p, al), dir) > EPS);
    }
    if (c.entre) {
      const [a, b] = [precisa(c.entre[0]), precisa(c.entre[1])];
      cs = cs.filter((p) => { const t = dot(sub(p, a), sub(b, a)) / dot(sub(b, a), sub(b, a)); return t > EPS && t < 1 - EPS; });
    }
    if (c.semirreta) {
      const [a, b] = [precisa(c.semirreta[0]), precisa(c.semirreta[1])];
      cs = cs.filter((p) => dot(sub(p, a), sub(b, a)) > EPS);
    }
    if (!cs.length) throw new Error("a interseção pedida não existe nesta figura");
    return cs[cs.length > 1 && retaDir && !c.alem && !c.entre && !c.semirreta && !c.lado ? 0 : 0];
  }
  function construir(c            , n        ) {
    switch (c.k) {
      case "segmentos":
        for (const [a, b] of c.pares) { precisa(a); precisa(b); fig.tracos.push({ k: "seg", a, b, linha: n }); }
        return;
      case "circulo": {
        const [o, b] = [precisa(c.centro), precisa(c.por)];
        fig.circs.set(c.nome, { c: o, r: dist(o, b) });
        fig.defCirc.set(c.nome, { centro: c.centro, por: c.por });
        fig.tracos.push({ k: "circ", nome: c.nome, centro: c.centro, por: c.por, linha: n });
        return;
      }
      case "prolongar": {
        const [a, b] = [precisa(c.a), precisa(c.b)];
        const len = c.com ? comprimento(c.com, c.novo, P) : dist(a, b) * 0.6;
        if (len === undefined) throw new Error(`não entendi o comprimento "${c.com}"`);
        poe(c.novo, add(b, mul(unit(sub(b, a)), len)), n);
        fig.tracos.push({ k: "seg", a: c.b, b: c.novo, linha: n });
        return;
      }
      case "marcar": {
        const [a, b] = [precisa(c.em[0]), precisa(c.em[1])];
        const len = comprimento(c.com, c.novo, P);
        if (len === undefined) throw new Error(`não entendi o comprimento "${c.com}"`);
        poe(c.novo, add(a, mul(unit(sub(b, a)), len)), n);
        return;
      }
      case "ponto": {
        if (c.em) {
          const [a, b] = [precisa(c.em[0]), precisa(c.em[1])];
          const t = 0.3 + (c.novo.charCodeAt(0) % 7) * 0.07;
          poe(c.novo, add(a, mul(sub(b, a), t)), n);
        } else if (c.entre) {
          const [a, b] = [precisa(c.entre[0]), precisa(c.entre[1])];
          poe(c.novo, add(a, mul(sub(b, a), 0.4)), n);
        } else if (c.fora) {
          const [a, b] = [precisa(c.fora[0]), precisa(c.fora[1])];
          const m = mul(add(a, b), 0.5), u = unit(sub(b, a));
          poe(c.novo, add(m, mul({ x: -u.y, y: u.x }, dist(a, b) * 0.6)), n);
        } else if (c.lado) {
          const [a, b, ref] = [precisa(c.lado.r[0]), precisa(c.lado.r[1]), precisa(c.lado.ref)];
          const m = mul(add(a, b), 0.5), u = unit(sub(b, a));
          const s = Math.sign(lado(a, b, ref)) || 1;
          const sinal = c.lado.mesmo ? s : -s;
          poe(c.novo, add(m, mul({ x: -u.y, y: u.x }, sinal * dist(a, b) * 0.6)), n);
        }
        return;
      }
      case "intersecao": {
        const ehReta = (o        )                                => "reta" in o;
        let cands      ;
        let retaDir                      ;
        if (ehReta(c.x) && ehReta(c.y)) {
          const q = interRetas(precisa(c.x.reta[0]), precisa(c.x.reta[1]), precisa(c.y.reta[0]), precisa(c.y.reta[1]));
          cands = q ? [q] : [];
        } else if (!ehReta(c.x) && !ehReta(c.y)) {
          cands = interCircs(circ(c.x.circulo), circ(c.y.circulo));
        } else {
          const r = (ehReta(c.x) ? c.x : c.y)                            ;
          const k = (ehReta(c.x) ? c.y : c.x)                       ;
          retaDir = [precisa(r.reta[0]), precisa(r.reta[1])];
          cands = interRetaCirc(retaDir[0], retaDir[1], circ(k.circulo));
          if (!c.alem && !c.entre && !c.semirreta && !c.lado) cands = cands.slice(1); // padrão: no sentido da reta
        }
        poe(c.novo, escolhe(cands, c, retaDir), n);
        for (const o of [c.x, c.y]) if (ehReta(o)) {
          fig.tracos.push({ k: "seg", a: o.reta[0], b: c.novo, linha: n });
        }
        return;
      }
      case "intersecao2": {
        const cs = interRetaCirc(precisa(c.reta[0]), precisa(c.reta[1]), circ(c.circulo));
        if (cs.length < 2) throw new Error("a reta não corta o círculo nesta figura");
        poe(c.novos[0], cs[0], n); poe(c.novos[1], cs[1], n);
        fig.tracos.push({ k: "seg", a: c.novos[0], b: c.novos[1], linha: n });
        return;
      }
      case "prop": {
        const sub = bib.get(c.id);
        if (!sub) throw new Error(`a Prop. ${c.id} não está disponível`);
        if (profundidade > 12) throw new Error("construções aninhadas demais");
        const formais = pontosDados(sub);
        const pos = new Map           ();
        formais.forEach((f, k) => { if (c.args[k] !== undefined) pos.set(f, precisa(c.args[k])); });
        const r = executar(sub, bib, pos, profundidade + 1);
        const saidas = sub.construir.flatMap((x) => { try { return lerConstruir(x.conteudo); } catch { return []; } });
        const nomeReal = new Map              ();
        formais.forEach((f, k) => { if (c.args[k] !== undefined) nomeReal.set(f, c.args[k]); });
        saidas.forEach((s, k) => {
          const q = r.pts.get(s);
          if (!q) throw new Error(`a Prop. ${c.id} não construiu ${s} nesta figura`);
          if (c.novos[k]) { poe(c.novos[k], q, n); nomeReal.set(s, c.novos[k]); }
        });
        // desenha os segmentos das teses (os lados do quadrado da I.46, por exemplo)
        for (const t of sub.tese) {
          let fs         = [];
          try { fs = formulasDoTexto(t.conteudo).flatMap(lerFormula); } catch { continue; }
          for (const f of fs) for (const [x, y] of segmentosDoFato(f)) {
            const [a, b] = [nomeReal.get(x), nomeReal.get(y)];
            if (a && b && a !== b && !fig.tracos.some((tr) => tr.k === "seg" && ((tr.a === a && tr.b === b) || (tr.a === b && tr.b === a))))
              fig.tracos.push({ k: "seg", a, b, linha: n });
          }
        }
        return;
      }
    }
  }
}

// ── círculos implícitos ────────────────────────────────────────────────

/** Um círculo que o enunciado supõe sem traçá-lo: de centro `centro`,
 *  passando pelos pontos `por` (todos à mesma distância do centro). */
                                                               

/** Os círculos que um enunciado supõe, para a figura desenhá-los:
 *  - de uma tangência \tangente{AB}{O}{T}: o círculo de centro O por T;
 *  - de um toque \tocamfora / \tocamdentro{O}{P}{T}: os de centros O e P por T;
 *  - de raios iguais com uma extremidade comum (OA = OB = ...), quando o texto
 *    de alguma hipótese nomeia o "centro $O$"; no Livro III, quando nenhum
 *    texto nomeia um centro, também sem isso, menos o ponto médio de um
 *    segmento (AM = MB com M entre A e B);
 *  - num problema, os raios iguais das teses (o círculo construído). */
export function circulosImplicitos(prop            )                     {
  const fatos = (itens                        ) => itens.flatMap((h) => {
    try { return formulasDoTexto(h.conteudo).flatMap(lerFormula); } catch { return []; }
  });
  const hips = fatos(prop.hipotese);
  const textos = prop.hipotese.map((h) => h.texto ?? "").join(" ");
  const nomeados = new Set       ();
  for (const m of textos.matchAll(/centros? \$([A-Z]'*)\$(?: e \$([A-Z]'*)\$)?/g)) { nomeados.add(m[1]); if (m[2]) nomeados.add(m[2]); }
  const livroIII = /^(Ex\.)?III\./.test(prop.id);
  const out                     = [];
  /** por centro, a maior classe de raios iguais encontrada */
  const porRaios = new Map                   ();
  const poeClasse = (c       , ps         ) => {
    const atual = porRaios.get(c);
    if (!atual || atual.size < ps.length) porRaios.set(c, new Set(ps));
  };

  for (const f of hips) {
    if (f.tipo === "tangente") out.push({ centro: f.o, por: [f.t] });
    if (f.tipo === "toque") out.push({ centro: f.o, por: [f.t] }, { centro: f.p, por: [f.t] });
  }

  const seg = (l        ) => {
    if (l.size !== 1) return null;
    const [k, c] = [...l][0];
    const g = grandezaDeChave(k);
    return g.tipo === "seg" && c.num === c.den ? g : null;
  };
  // classes de segmentos iguais (união das igualdades entre um segmento e outro)
  const raios = (fs        , filtra                                    ) => {
    const pai = new Map                ();
    const acha = (k        )         => { const p = pai.get(k) ?? k; if (p === k) return k; const r = acha(p); pai.set(k, r); return r; };
    const segs = new Map                                ();
    for (const f of fs) {
      if (f.tipo !== "rel" || f.op !== "=") continue;
      const [x, y] = [seg(f.esq), seg(f.dir)];
      if (!x || !y || x.tipo !== "seg" || y.tipo !== "seg") continue;
      const [kx, ky] = [[x.a, x.b].sort().join(""), [y.a, y.b].sort().join("")];
      segs.set(kx, x); segs.set(ky, y);
      pai.set(acha(kx), acha(ky));
    }
    const classes = new Map                                  ();
    for (const [k, s] of segs) (classes.get(acha(k)) ?? classes.set(acha(k), []).get(acha(k)) ).push(s);
    for (const cl of classes.values()) {
      const porPonto = new Map                ();
      for (const s of cl) for (const [c, p] of [[s.a, s.b], [s.b, s.a]]) (porPonto.get(c) ?? porPonto.set(c, []).get(c) ).push(p);
      for (const [c, ps] of porPonto) if (ps.length >= 2 && filtra(c, ps)) poeClasse(c, ps);
    }
  };
  const medio = (c       , ps         ) => ps.length === 2 &&
    hips.some((f) => f.tipo === "entre" && f.b === c && [f.a, f.c].sort().join() === [...ps].sort().join());
  if (nomeados.size) raios(hips, (c) => nomeados.has(c));
  else if (livroIII) raios(hips, (c, ps) => !medio(c, ps));
  if (livroIII && prop.tipo === "problema") raios(fatos(prop.tese), (c, ps) => nomeados.has(c) || ps.length >= 3);

  // centro nomeado sem raios iguais: o raio dito no texto ("raio $OT$") ou o
  // maior lado de uma desigualdade OB < OC (B interior, C sobre o círculo)
  for (const c of nomeados) {
    if (porRaios.has(c) || out.some((x) => x.centro === c)) continue;
    const m = textos.match(new RegExp(`raio \\$(?:${c}([A-Z]'*)|([A-Z]'*)${c})\\$`));
    if (m) { poeClasse(c, [m[1] ?? m[2]]); continue; }
    for (const f of hips) {
      if (f.tipo !== "rel" || f.op !== "<") continue;
      const [x, y] = [seg(f.esq), seg(f.dir)];
      if (x?.tipo === "seg" && y?.tipo === "seg" && [x.a, x.b].includes(c) && [y.a, y.b].includes(c))
        poeClasse(c, [y.a === c ? y.b : y.a]);
    }
  }
  for (const [centro, ps] of porRaios) out.push({ centro, por: [...ps] });
  return out;
}
