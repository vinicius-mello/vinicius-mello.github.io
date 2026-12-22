// Comandos de construção da Pharos v1 e o texto em português gerado.
//
//   segmento AB | segmentos AC, BC          Post. 1
//   circulo C1 centro A por B                Post. 3
//   prolongar AB ate D                       Post. 2
//   prolongar AB ate E com BE = CD           Post. 2 e Prop. I.3
//   ponto C em C1 ∩ C2 [mesmo lado de AB que X | lado oposto de AB a X]
//   ponto G em EF ∩ C1 alem de B             reta e círculo (B interior)
//   ponto E em AB ∩ C1 entre A e B           reta e círculo (A interior, B exterior)
//   ponto F em AC ∩ C1 na semirreta AC       reta e círculo (A interior)
//   ponto M em AB ∩ CD                       duas retas
//   pontos E, F em AB ∩ C1                   os dois pontos de reta e círculo
//   ponto E em AB | entre A e B | fora de AB
//   ponto P do lado de AB oposto a C | do mesmo lado de AB que C
//   marcar E em AB com AE = CD               Prop. I.3
//   E := I.1(A, B)                           proposição-problema já demonstrada

                                         

                                                                    
                                                                     

                        
                                               
                                                             
                                                                     
                                                                                                                                         
                                                                                                                
                                                                 
                                                            
                                                                                       

export class ErroConstrucao extends Error {}

const PONTO = /^[A-Z]'*$/;

function pontosDe(s        )          {
  const m = s.match(/[A-Z]'*/g) ?? [];
  if (m.join("") !== s) throw new ErroConstrucao(`pontos inválidos: "${s}"`);
  return m;
}
function par(s        )                 {
  const p = pontosDe(s.trim());
  if (p.length !== 2) throw new ErroConstrucao(`esperava dois pontos (reta ou segmento): "${s}"`);
  return [p[0], p[1]];
}
function ponto(s        )        {
  if (!PONTO.test(s.trim())) throw new ErroConstrucao(`esperava um ponto: "${s}"`);
  return s.trim();
}
function objeto(s        )         {
  const t = s.trim();
  return /^[A-Z]'*[A-Z]'*$/.test(t) && pontosDe(t).length === 2 ? { reta: par(t) } : { circulo: t };
}
function lado(s        )                   {
  let m = s.match(/^(?:do\s+)?mesmo lado de (\S+) que (\S+)$/);
  if (m) return { mesmo: true, r: par(m[1]), ref: ponto(m[2]) };
  m = s.match(/^(?:do\s+)?lado (?:oposto de (\S+) a|de (\S+) oposto a) (\S+)$/);
  if (m) return { mesmo: false, r: par(m[1] ?? m[2]), ref: ponto(m[3]) };
  return undefined;
}

export function lerConstrucao(texto        )             {
  const t = texto.trim().replace(/\s+/g, " ");
  let m                         ;
  if ((m = t.match(/^segmentos? (.+)$/)))
    return { k: "segmentos", pares: m[1].split(/\s*(?:,| e )\s*/).map(par) };
  if ((m = t.match(/^circulo (\S+) centro (\S+) por (\S+)$/)))
    return { k: "circulo", nome: m[1], centro: ponto(m[2]), por: ponto(m[3]) };
  if ((m = t.match(/^prolongar (\S+) at[eé] (\S+)(?: com (.+))?$/))) {
    const [a, b] = par(m[1]);
    return { k: "prolongar", a, b, novo: ponto(m[2]), com: m[3] };
  }
  if ((m = t.match(/^pontos (\S+), (\S+) em (\S+) ?∩ ?(\S+)$/))) {
    const o = objeto(m[3]);
    if (!("reta" in o)) throw new ErroConstrucao(`"pontos X, Y em r ∩ c": r deve ser uma reta`);
    return { k: "intersecao2", novos: [ponto(m[1]), ponto(m[2])], reta: o.reta, circulo: m[4] };
  }
  if ((m = t.match(/^ponto (\S+) em (\S+) ?∩ ?(\S+)(?: (.+))?$/))) {
    const c             = { k: "intersecao", novo: ponto(m[1]), x: objeto(m[2]), y: objeto(m[3]) };
    if (m[4]) {
      const al = m[4].match(/^al[eé]m de (\S+)$/);
      const en = m[4].match(/^entre (\S+) e (\S+)$/);
      const sr = m[4].match(/^na semirreta (\S+)$/);
      if (al) c.alem = ponto(al[1]);
      else if (sr) c.semirreta = par(sr[1]);
      else if (en) c.entre = [ponto(en[1]), ponto(en[2])];
      else {
        const l = lado(m[4]);
        if (!l) throw new ErroConstrucao(`qualificador desconhecido: "${m[4]}"`);
        c.lado = l;
      }
    }
    return c;
  }
  if ((m = t.match(/^ponto (\S+) em (\S+)$/))) return { k: "ponto", novo: ponto(m[1]), em: par(m[2]) };
  if ((m = t.match(/^ponto (\S+) entre (\S+) e (\S+)$/))) return { k: "ponto", novo: ponto(m[1]), entre: [ponto(m[2]), ponto(m[3])] };
  if ((m = t.match(/^ponto (\S+) fora de (\S+)$/))) return { k: "ponto", novo: ponto(m[1]), fora: par(m[2]) };
  if ((m = t.match(/^ponto (\S+) (.+)$/))) {
    const l = lado(m[2]);
    if (l) return { k: "ponto", novo: ponto(m[1]), lado: l };
  }
  if ((m = t.match(/^marcar (\S+) em (\S+) com (.+)$/)))
    return { k: "marcar", novo: ponto(m[1]), em: par(m[2]), com: m[3] };
  if ((m = t.match(/^(.+?) ?:= ?([IVX]+\.\d+[a-z]*) ?\((.*)\)$/)))
    return {
      k: "prop", id: m[2],
      novos: m[1].split(/\s*,\s*/).map(ponto),
      args: m[3].split(/\s*,\s*/).filter(Boolean).map(ponto),
    };
  throw new ErroConstrucao(`construção desconhecida: "${texto}"`);
}

/** Objetos que a construção introduz. */
export function novosDe(c            )                                                {
  switch (c.k) {
    case "circulo": return [{ nome: c.nome, tipo: "circulo" }];
    case "prolongar": case "intersecao": case "ponto": case "marcar": return [{ nome: c.novo, tipo: "ponto" }];
    case "prop": return c.novos.map((nome) => ({ nome, tipo: "ponto"          }));
    case "intersecao2": return c.novos.map((nome) => ({ nome, tipo: "ponto"          }));
    case "segmentos": return [];
  }
}

// ── texto em português ─────────────────────────────────────────────────

const m$ = (s        ) => `$${s}$`;
const lista = (xs          ) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);

/** Texto da construção para o livro. `ondeCirculo` dá a linha em que cada
 *  círculo foi traçado, para escrever "o círculo de (2)", como Euclides. */
export function textoConstrucao(c            , ondeCirculo                                       = () => undefined)         {
  const circ = (nome        ) => {
    const n = ondeCirculo(nome);
    return n ? `o círculo de (${n})` : `o círculo $${nome}$`;
  };
  const obj = (o        ) => ("reta" in o ? m$(o.reta.join("")) : circ(o.circulo));
  const ladoTxt = (l      ) => (l.mesmo ? `do mesmo lado de ${m$(l.r.join(""))} que ${m$(l.ref)}` : `do lado de ${m$(l.r.join(""))} oposto a ${m$(l.ref)}`);
  switch (c.k) {
    case "segmentos": return `Traçar ${lista(c.pares.map((p) => m$(p.join(""))))}`;
    case "circulo": return `Traçar o círculo de centro ${m$(c.centro)} por ${m$(c.por)}`;
    case "prolongar": return `Prolongar ${m$(c.a + c.b)} até ${m$(c.novo)}${c.com ? `, com ${m$(c.com.replace(/\s/g, ""))}` : ""}`;
    case "intersecao": {
      const ambosCirc = "circulo" in c.x && "circulo" in c.y;
      const onde = ambosCirc
        ? (() => {
            const nx = ondeCirculo((c.x                       ).circulo), ny = ondeCirculo((c.y                       ).circulo);
            return nx && ny ? `comum a ambos os círculos de (${nx}) e (${ny})` : `comum a ${obj(c.x)} e ${obj(c.y)}`;
          })()
        : `comum a ${obj(c.x)} e ${"circulo" in c.y ? obj(c.y).replace(/^o /, "ao ") : obj(c.y)}`;
      const qual = c.alem ? `, além de ${m$(c.alem)}` : c.semirreta ? `, na semirreta ${m$(c.semirreta.join(""))}` : c.entre ? `, entre ${m$(c.entre[0])} e ${m$(c.entre[1])}`
        : c.lado ? `, ${ladoTxt(c.lado)}` : "";
      return `Marcar ${ambosCirc ? "um ponto" : "o ponto"} ${m$(c.novo)} ${onde}${qual}`;
    }
    case "ponto":
      if (c.em) return `Marcar um ponto ${m$(c.novo)} em ${m$(c.em.join(""))}`;
      if (c.entre) return `Marcar um ponto ${m$(c.novo)} entre ${m$(c.entre[0])} e ${m$(c.entre[1])}`;
      if (c.fora) return `Marcar um ponto ${m$(c.novo)} fora de ${m$(c.fora.join(""))}`;
      return `Marcar um ponto ${m$(c.novo)} ${ladoTxt(c.lado )}`;
    case "marcar": return `Marcar ${m$(c.novo)} sobre ${m$(c.em.join(""))} com ${m$(c.com.replace(/\s/g, ""))}`;
    case "prop": return `Construir ${lista(c.novos.map(m$))} pela Prop. ${c.id}, a partir de ${lista(c.args.map(m$))}`;
    case "intersecao2": return `Marcar os pontos ${m$(c.novos[0])} e ${m$(c.novos[1])} comuns a ${m$(c.reta.join(""))} e ${circ(c.circulo).replace(/^o /, "ao ")}`;
  }
}

// ── itens do enunciado (versão 1) ──────────────────────────────────────

                  
                                 
                                         
                                                  
                                                  

export function lerDado(texto        )       {
  const t = texto.trim().replace(/\s+/g, " ");
  let m                         ;
  if ((m = t.match(/^pontos? (.+)$/))) return { k: "pontos", pts: m[1].split(/\s*(?:,| e )\s*/).map(ponto) };
  if ((m = t.match(/^segmento (\S+)$/))) { const [a, b] = par(m[1]); return { k: "segmento", a, b }; }
  if ((m = t.match(/^tri[aâ]ngulo (\S+)$/))) {
    const p = pontosDe(m[1]);
    if (p.length !== 3) throw new ErroConstrucao(`triângulo precisa de três vértices: "${texto}"`);
    return { k: "triangulo", pts: [p[0], p[1], p[2]] };
  }
  if ((m = t.match(/^[aâ]ngulo (\S+)$/))) {
    const p = pontosDe(m[1]);
    if (p.length !== 3) throw new ErroConstrucao(`ângulo precisa de três pontos: "${texto}"`);
    return { k: "angulo", a: p[0], v: p[1], b: p[2] };
  }
  throw new ErroConstrucao(`dado desconhecido: "${texto}"`);
}

export function pontosDoDado(d      )          {
  switch (d.k) {
    case "pontos": return d.pts;
    case "segmento": return [d.a, d.b];
    case "triangulo": return d.pts;
    case "angulo": return [d.a, d.v, d.b];
  }
}

export function textoDado(d      )         {
  switch (d.k) {
    case "pontos": return d.pts.length === 1 ? `Ponto ${m$(d.pts[0])}` : `Pontos ${lista(d.pts.map(m$))}`;
    case "segmento": return `Segmento ${m$(d.a + d.b)}`;
    case "triangulo": return `Triângulo ${m$(d.pts.join(""))}`;
    case "angulo": return `Ângulo ${m$(`\\Angle{${d.a}${d.v}${d.b}}`)}`;
  }
}

/** "ponto C" ou "pontos D, E" no campo construir. */
export function lerConstruir(texto        )          {
  const m = texto.trim().match(/^pontos? (.+)$/);
  if (!m) throw new ErroConstrucao(`construir: esperava "ponto X": "${texto}"`);
  return m[1].split(/\s*(?:,| e )\s*/).map(ponto);
}
