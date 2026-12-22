// Motor diagramático: as inferências co-exatas do Sistema E (Avigad, Dean e
// Mumma, 2009), que dão significado preciso à justificativa "Diagrama".
//
// Objetos: pontos, retas e círculos (por nome). Literais, positivos ou
// negados:
//   sobre(P, x)       P está sobre a reta ou o círculo x
//   dentro(P, c)      P é interior ao círculo c
//   centro(P, c)      P é o centro de c
//   entre(A, B, C)    B está entre A e C
//   mesmoLado(A,B,r)  A e B do mesmo lado de r (ambos fora de r)
//   diferente(A, B)   A ≠ B
//   corta(x, y)       as retas/círculos x e y se intersectam
//
// O fecho é calculado por saturação (cláusulas de Horn sobre os objetos
// presentes). As regras disjuntivas do E (tricotomia do "entre", três pontos
// e dois lados) entram por propagação unitária: falsas duas alternativas,
// vale a terceira. Raciocínio por casos fica para a camada lógica.
// Cada fato guarda a regra e as premissas que o produziram (certificado).

                                                

                     
                                                       
                                                        
                                                        
                                                                  
                                                                      
                                                           
                                                        

                                                               

export class ErroDiagrama extends Error {}

const ord2 = (a        , b        )                   => (a <= b ? [a, b] : [b, a]);

export class Diagrama {
          tipos = new Map              ();
          repr = new Map                (); // retas e círculos identificados
          fatos = new Map                   ();
          retaAuto = 0;
  contradicoes                     = [];
  /** O fecho já foi feito e nada mudou desde então. */
          saturado = false;
  /** Durante buscas: consultas não traçam retas novas. */
  soExistentes = false;
  /** Pares sabidamente não distinguíveis por diferença, com o tamanho dos fatos na consulta. */
          semDiferenca = new Map                ();

  // ── objetos ────────────────────────────────────────────────────────
  declara(nome        , tipo      )       {
    const t = this.tipos.get(nome);
    if (t && t !== tipo) throw new ErroDiagrama(`${nome} já é ${t}`);
    this.tipos.set(nome, tipo);
    this.saturado = false;
  }
  tipo(nome        )                   { return this.tipos.get(this.rep(nome)) ?? this.tipos.get(nome); }
  objetos(tipo      )           {
    return [...this.tipos].filter(([n, t]) => t === tipo && this.rep(n) === n).map(([n]) => n);
  }
  rep(n        )         {
    while (this.repr.has(n)) n = this.repr.get(n) ;
    return n;
  }

  /** Reta pelos pontos a e b, que precisam ser sabidamente distintos: a já
   *  existente, ou uma nova (sua existência é o Post. 1). */
  retaPor(a        , b        )         {
    if (!this.dif(a, b)) this.fecho();
    if (!this.dif(a, b)) throw new ErroDiagrama(`não se sabe se ${a} ≠ ${b}`);
    for (const r of this.objetos("reta")) if (this.vale(sobre(a, r)) && this.vale(sobre(b, r))) return r;
    if (this.soExistentes) throw new ErroDiagrama(`a reta ${a}${b} ainda não foi traçada`);
    let nome = `${a}${b}`;
    while (this.tipos.has(nome)) nome = `${a}${b}#${++this.retaAuto}`;
    this.declara(nome, "reta");
    this.afirma(sobre(a, nome), "Post. 1");
    this.afirma(sobre(b, nome), "Post. 1");
    return nome;
  }

  // ── literais ───────────────────────────────────────────────────────
  chave(l         )         {
    const n = l.neg ? "¬" : "";
    const R = (x        ) => this.rep(x);
    switch (l.p) {
      case "sobre": return `${n}sobre:${R(l.a)}:${R(l.x)}`;
      case "dentro": return `${n}dentro:${R(l.a)}:${R(l.c)}`;
      case "centro": return `${n}centro:${R(l.a)}:${R(l.c)}`;
      case "entre": { const [a, c] = ord2(R(l.a), R(l.c)); return `${n}entre:${a}:${R(l.b)}:${c}`; }
      case "mesmoLado": { const [a, b] = ord2(R(l.a), R(l.b)); return `${n}lado:${a}:${b}:${R(l.r)}`; }
      case "diferente": { const [a, b] = ord2(R(l.a), R(l.b)); return `${n}dif:${a}:${b}`; }
      case "corta": { const [x, y] = ord2(R(l.x), R(l.y)); return `${n}corta:${x}:${y}`; }
    }
  }
          negacao(k        )         { return k.startsWith("¬") ? k.slice(1) : `¬${k}`; }

  vale(l         )          {
    if (this.fatos.has(this.chave(l))) return true;
    if (l.p === "diferente" && !l.neg && l.a !== l.b) {
      // A ≠ B por diferença: o resultado positivo vira fato; o negativo fica
      // guardado enquanto o conjunto de fatos não mudar
      const k = `${this.rep(l.a)}|${this.rep(l.b)}`;
      if (this.semDiferenca.get(k) === this.fatos.size) return false;
      if (this.distintosPorDiferenca(l.a, l.b)) { this.adiciona(l, "diferença", []); return true; }
      this.semDiferenca.set(k, this.fatos.size);
    }
    return false;
  }
  derivacao(l         )                        { return this.fatos.get(this.chave(l)); }

  /** Afirma um fato (hipótese, construção ou conclusão de regra). */
  afirma(l         , regra        , premissas           = [])          {
    for (const o of objetosDe(l)) if (!this.tipos.has(o)) throw new ErroDiagrama(`objeto não declarado: ${o}`);
    if (l.p === "diferente" && l.a === l.b && !l.neg) throw new ErroDiagrama(`${l.a} ≠ ${l.a}`);
    if (l.p === "entre" && !l.neg) {
      // os três pontos são colineares: garante uma reta por a e c
      if (!this.fatos.has(this.chave(l))) {
        this.adiciona(diferente(l.a, l.c), "entre ⇒ distintos", [this.chave(l)]);
        this.retaPor(l.a, l.c);
      }
    }
    return this.adiciona(l, regra, premissas);
  }

          adiciona(l         , regra        , premissas          )          {
    const k = this.chave(l);
    if (this.fatos.has(k)) return false;
    this.fatos.set(k, { regra, premissas });
    this.saturado = false;
    const nk = this.negacao(k);
    if (this.fatos.has(nk)) this.contradicoes.push([k, nk]);
    return true;
  }

  /** A ≠ B segue de um predicado que vale para A e cuja negação vale para B. */
          distintosPorDiferenca(a        , b        )          {
    const [ra, rb] = [this.rep(a), this.rep(b)];
    for (const k of this.fatos.keys()) {
      const neg = k.startsWith("¬");
      const [tipo, ...args] = k.replace(/^¬/, "").split(":");
      if (tipo === "dif" || tipo === "corta") continue;
      for (let i = 0; i < args.length; i++) {
        if (args[i] !== ra) continue;
        const outro = [...args];
        outro[i] = rb;
        if (tipo === "entre") [outro[0], outro[2]] = ord2(outro[0], outro[2]);
        if (tipo === "lado") [outro[0], outro[1]] = ord2(outro[0], outro[1]);
        if (this.fatos.has((neg ? "" : "¬") + [tipo, ...outro].join(":"))) return true;
      }
    }
    return false;
  }

  // ── consultas auxiliares ───────────────────────────────────────────
          sobreR(a        , r        ) { return this.fatos.has(`sobre:${a}:${this.rep(r)}`); }
          foraR(a        , r        ) { return this.fatos.has(`¬sobre:${a}:${this.rep(r)}`); }
          dentroC(a        , c        ) { return this.fatos.has(`dentro:${a}:${this.rep(c)}`); }
          sobreC(a        , c        ) { return this.fatos.has(`sobre:${a}:${this.rep(c)}`); }
          foraC(a        , c        ) {
    return this.fatos.has(`¬dentro:${a}:${this.rep(c)}`) && this.fatos.has(`¬sobre:${a}:${this.rep(c)}`);
  }
  dif(a        , b        ) { return a !== b && this.vale(diferente(a, b)); }
          retasDistintas(r        , s        )          {
    if (this.rep(r) === this.rep(s)) return false;
    for (const p of this.objetos("ponto")) {
      if ((this.sobreR(p, r) && this.foraR(p, s)) || (this.sobreR(p, s) && this.foraR(p, r))) return true;
    }
    return false;
  }
  /** Todos os fatos "entre" conhecidos, nas duas orientações. */
  listaEntre()                             { return this.entres(); }
  /** Centro do círculo c, se conhecido. */
  centroDe(c        )                     {
    for (const p of this.objetos("ponto")) if (this.fatos.has(`centro:${p}:${this.rep(c)}`)) return p;
    return undefined;
  }
  /** Pontos sabidamente sobre a reta ou o círculo x. */
  pontosSobre(x        )           {
    return this.objetos("ponto").filter((p) => this.fatos.has(`sobre:${p}:${this.rep(x)}`));
  }
          entres()                             {
    const out                             = [];
    for (const k of this.fatos.keys()) {
      if (!k.startsWith("entre:")) continue;
      const [, a, b, c] = k.split(":");
      out.push([a, b, c], [c, b, a]);
    }
    return out;
  }

  // ── fecho ──────────────────────────────────────────────────────────
  /** Satura os fatos pelas regras; devolve o número de fatos novos. */
  fecho(maxRodadas = 50)         {
    if (this.saturado) return 0;
    let total = 0;
    for (let i = 0; i < maxRodadas; i++) {
      const n = this.rodada();
      total += n;
      if (n === 0) { this.saturado = true; return total; }
    }
    return total;
  }

          rodada()         {
    let novos = 0;
    const add = (l         , regra        , ...prem           ) => {
      if (this.adiciona(l, regra, prem.map((p) => this.chave(p)))) novos++;
    };
    const P = this.objetos("ponto"), R = this.objetos("reta"), C = this.objetos("circulo");
    // índices da rodada (os fatos novos desta rodada entram na seguinte)
    const on = new Map                     (), off = new Map                     ();
    const dentroIx = new Map                     (), naoDentro = new Map                     ();
    const centros = new Map                ();
    const poe = (m                          , x        , a        ) => { let st = m.get(x); if (!st) m.set(x, st = new Set()); st.add(a); };
    for (const k of this.fatos.keys()) {
      const neg = k.charCodeAt(0) === 172; // "¬"
      const partes = (neg ? k.slice(1) : k).split(":");
      if (partes[0] === "sobre") poe(neg ? off : on, partes[2], partes[1]);
      else if (partes[0] === "dentro") poe(neg ? naoDentro : dentroIx, partes[2], partes[1]);
      else if (partes[0] === "centro" && !neg) centros.set(partes[2], partes[1]);
    }
    const VAZIO = new Set        ();
    const sob = (a        , x        ) => (on.get(x) ?? VAZIO).has(a);
    const fora = (a        , x        ) => (off.get(x) ?? VAZIO).has(a);
    const den = (a        , c        ) => (dentroIx.get(c) ?? VAZIO).has(a);
    const foraC = (a        , c        ) => (naoDentro.get(c) ?? VAZIO).has(a) && fora(a, c);
    const em = (x        ) => [...(on.get(x) ?? VAZIO)];
    const F = this.fatos;
    const kLado = (a        , b        , x        ) => (a < b ? `lado:${a}:${b}:${x}` : `lado:${b}:${a}:${x}`);
    const kEntre = (a        , b        , c        ) => (a < c ? `entre:${a}:${b}:${c}` : `entre:${c}:${b}:${a}`);
    const ml = (a        , b        , x        ) => F.has(kLado(a, b, x));
    const lo = (a        , b        , x        ) => F.has("¬" + kLado(a, b, x));
    const ent = (a        , b        , c        ) => F.has(kEntre(a, b, c));
    const naoEnt = (a        , b        , c        ) => F.has("¬" + kEntre(a, b, c));
    const distintasIx = new Map                 ();
    const distintas = (x        , y        ) => {
      if (x === y) return false;
      const k = x < y ? `${x}|${y}` : `${y}|${x}`;
      let v = distintasIx.get(k);
      if (v === undefined) {
        v = false;
        for (const p of on.get(x) ?? VAZIO) if (fora(p, y)) { v = true; break; }
        if (!v) for (const p of on.get(y) ?? VAZIO) if (fora(p, x)) { v = true; break; }
        distintasIx.set(k, v);
      }
      return v;
    };

    // Generalidades: retas com dois pontos distintos em comum são a mesma
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const comuns = em(R[i]).filter((p) => sob(p, R[j]));
      for (let a = 0; a < comuns.length; a++) for (let b = a + 1; b < comuns.length; b++) {
        if (this.dif(comuns[a], comuns[b])) { this.identifica(R[j], R[i]); return novos + 1; }
      }
    }
    // centro é interior; interior não está sobre
    for (const c of C) for (const a of P) {
      if (centros.get(c) === a) add(dentro(a, c), "centro ⇒ interior", centro(a, c));
      if (den(a, c)) add(nao(sobre(a, c)), "interior ⇒ não sobre", dentro(a, c));
    }
    // entre: distintos, não-entre das outras ordens, colinearidade
    const ENT = this.entres();
    const porPrimeiro = new Map                                    ();
    for (const t of ENT) { const l = porPrimeiro.get(t[0]); if (l) l.push(t); else porPrimeiro.set(t[0], [t]); }
    for (const [a, b, c] of ENT) {
      const e = entre(a, b, c);
      add(diferente(a, b), "entre ⇒ distintos", e);
      add(diferente(b, c), "entre ⇒ distintos", e);
      add(nao(entre(b, a, c)), "entre: uma só ordem", e);
      for (const r of R) {
        if (sob(a, r) && sob(b, r)) add(sobre(c, r), "entre: colinearidade", e, sobre(a, r), sobre(b, r));
        if (sob(a, r) && sob(c, r)) add(sobre(b, r), "entre: colinearidade", e, sobre(a, r), sobre(c, r));
        // Pasch (E, regras de Pasch)
        if (sob(b, r)) add(nao(mesmoLado(a, c, r)), "Pasch: o ponto entre separa", e, sobre(b, r));
        if (sob(a, r) && fora(b, r)) add(mesmoLado(b, c, r), "Pasch", e, sobre(a, r), nao(sobre(b, r)));
        if (ml(a, c, r)) add(mesmoLado(a, b, r), "Pasch", e, mesmoLado(a, c, r));
      }
      // encadeamentos
      for (const [x, y, z] of porPrimeiro.get(a) ?? []) {
        if (z === b && y !== c) add(entre(a, y, c), "entre: encadeamento", e, entre(a, y, b));
        if (y === b && z !== c) add(nao(entre(c, b, z)), "entre: mesmo lado de b", e, entre(a, b, z));
        if (y === c && z !== b) add(entre(b, c, z), "entre: encadeamento", e, entre(a, c, z));
      }
      for (const [, y, z] of porPrimeiro.get(b) ?? []) {
        if (y === c && z !== a) add(entre(a, b, z), "entre: encadeamento", e, entre(b, c, z));
      }
      // círculos
      for (const k of C) {
        const dentroOuSobre = (p        ) => den(p, k) || sob(p, k);
        if (sob(a, k) && sob(c, k)) add(dentro(b, k), "corda: pontos internos", e);
        if (dentroOuSobre(a) && den(c, k)) add(dentro(b, k), "círculo: interior é convexo", e);
        if (dentroOuSobre(a) && foraC(b, k)) {
          add(nao(dentro(c, k)), "círculo: além de um ponto exterior", e);
          add(nao(sobre(c, k)), "círculo: além de um ponto exterior", e);
        }
      }
    }
    // reta e círculo: no máximo dois pontos comuns; corda pelo centro
    for (const r of R) for (const k of C) {
      const comuns = em(r).filter((p) => sob(p, k));
      for (let i = 0; i < comuns.length; i++) for (let j = i + 1; j < comuns.length; j++) {
        const [a, b] = [comuns[i], comuns[j]];
        if (!this.dif(a, b)) continue;
        const base = [sobre(a, r), sobre(b, r), sobre(a, k), sobre(b, k)];
        for (const c of P) {
          if (c === a || c === b || !this.dif(c, a) || !this.dif(c, b)) continue;
          if (sob(c, r)) add(nao(sobre(c, k)), "reta e círculo: dois pontos comuns no máximo", ...base, sobre(c, r));
          if (sob(c, k)) add(nao(sobre(c, r)), "reta e círculo: dois pontos comuns no máximo", ...base, sobre(c, k));
        }
        const o = centros.get(k);
        if (o && sob(o, r)) add(entre(a, o, b), "corda pelo centro", ...base, centro(o, k), sobre(o, r));
        // um ponto interior sobre a reta da corda está entre as extremidades
        for (const c of em(r)) {
          if (c === a || c === b || !den(c, k) || !this.dif(c, a) || !this.dif(c, b)) continue;
          add(entre(a, c, b), "corda: ponto interior na reta", ...base, sobre(c, r), dentro(c, k));
        }
      }
    }
    // tricotomia do "entre" (propagação unitária)
    for (const r of R) {
      const pts = em(r);
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) {
        const [a, b, c] = [pts[i], pts[j], pts[k]];
        const tr                             = [[a, b, c], [b, a, c], [a, c, b]];
        const nf = tr.map(([x, y, z]) => naoEnt(x, y, z));
        const nv = tr.map(([x, y, z]) => ent(x, y, z));
        const nfalsas = nf.filter(Boolean).length;
        const iv = nv.indexOf(true);
        if (nfalsas !== 2 && iv < 0) continue;
        if (!(this.dif(a, b) && this.dif(b, c) && this.dif(a, c))) continue;
        const ops = tr.map(([x, y, z]) => entre(x, y, z));
        if (nfalsas === 2) {
          const falsas = ops.filter((_, q) => nf[q]);
          add(ops[nf.indexOf(false)], "tricotomia do entre", ...falsas.map(nao), sobre(a, r), sobre(b, r), sobre(c, r));
        }
        if (iv >= 0) for (let q = 0; q < 3; q++) if (q !== iv) add(nao(ops[q]), "entre: uma só ordem", ops[iv]);
      }
    }
    // lados de uma reta: "mesmo lado" é uma equivalência entre os pontos fora
    // da reta, com duas classes; o fecho é o de uma 2-coloração (paridade)
    const ladoPorReta = new Map                                     ();
    for (const k of this.fatos.keys()) {
      const neg = k.charCodeAt(0) === 172;
      const partes = (neg ? k.slice(1) : k).split(":");
      if (partes[0] !== "lado") continue;
      const [, x, y, rr] = partes;
      if (!neg) {
        add(nao(sobre(x, rr)), "mesmo lado ⇒ fora da reta", mesmoLado(x, y, rr));
        add(nao(sobre(y, rr)), "mesmo lado ⇒ fora da reta", mesmoLado(x, y, rr));
      } else if (fora(x, rr) && fora(y, rr)) {
        add(diferente(x, y), "lados opostos ⇒ distintos", nao(mesmoLado(x, y, rr)), nao(sobre(x, rr)), nao(sobre(y, rr)));
      } else continue;
      let l = ladoPorReta.get(rr);
      if (!l) ladoPorReta.set(rr, l = []);
      l.push([x, y, !neg]);
    }
    for (const [rr, arestas] of ladoPorReta) {
      const viz = new Map                             ();
      for (const [x, y, mesmo] of arestas) {
        if (!viz.has(x)) viz.set(x, []); if (!viz.has(y)) viz.set(y, []);
        viz.get(x) .push([y, mesmo]); viz.get(y) .push([x, mesmo]);
      }
      const cor = new Map                ();
      for (const inicio of viz.keys()) {
        if (cor.has(inicio)) continue;
        cor.set(inicio, 0);
        const comp = [inicio], fila = [inicio];
        while (fila.length) {
          const u = fila.pop() ;
          for (const [v, mesmo] of viz.get(u) ) {
            const c = cor.get(u)  ^ (mesmo ? 0 : 1);
            if (!cor.has(v)) { cor.set(v, c); comp.push(v); fila.push(v); }
            else if (cor.get(v) !== c) {
              // contradição: registra o fato oposto ao conhecido
              add(mesmo ? nao(mesmoLado(u, v, rr)) : mesmoLado(u, v, rr), "lados de uma reta: contradição");
            }
          }
        }
        for (let i = 0; i < comp.length; i++) for (let j = i + 1; j < comp.length; j++) {
          const [x, y] = [comp[i], comp[j]];
          if (cor.get(x) === cor.get(y)) add(mesmoLado(x, y, rr), "mesmo lado: transitividade");
          else add(nao(mesmoLado(x, y, rr)), "lados: dois apenas");
        }
      }
    }
    // duas retas distintas têm no máximo um ponto em comum
    for (let i = 0; i < R.length; i++) for (let j = 0; j < R.length; j++) {
      if (i === j || !distintas(R[i], R[j])) continue;
      for (const b of em(R[i])) {
        if (!sob(b, R[j])) continue;
        for (const a of em(R[j])) if (this.dif(a, b)) add(nao(sobre(a, R[i])), "retas distintas: um só ponto comum", sobre(b, R[i]), sobre(b, R[j]), sobre(a, R[j]));
      }
    }
    // retas que não se cortam (paralelas): nenhum ponto comum; os pontos de
    // uma ficam todos do mesmo lado da outra
    for (const r of R) for (const s2 of R) {
      if (r === s2 || !F.has("¬corta:" + (r < s2 ? `${r}:${s2}` : `${s2}:${r}`))) continue;
      const ems = em(s2);
      for (const a0 of ems) add(nao(sobre(a0, r)), "paralelas: sem ponto comum", nao(corta(r, s2)), sobre(a0, s2));
      for (let i = 0; i < ems.length; i++) for (let j = i + 1; j < ems.length; j++)
        if (fora(ems[i], r) && fora(ems[j], r)) add(mesmoLado(ems[i], ems[j], r), "paralelas: mesmo lado", nao(corta(r, s2)), sobre(ems[i], s2), sobre(ems[j], s2));
    }
    // semirreta: a em r, b fora de r, c na reta ab, c ≠ a e a não entre c e b
    // ⇒ c do mesmo lado de r que b
    const retasDe = new Map                  ();
    for (const x of R) for (const p0 of on.get(x) ?? VAZIO) { const l = retasDe.get(p0); if (l) l.push(x); else retasDe.set(p0, [x]); }
    for (const r of R) for (const a0 of em(r)) {
      for (const s2 of retasDe.get(a0) ?? []) {
        if (s2 === r) continue;
        for (const b of em(s2)) {
          if (b === a0 || !fora(b, r)) continue;
          for (const c of em(s2)) {
            if (c === a0 || c === b || !naoEnt(c, a0, b) || !this.dif(c, a0)) continue;
            add(mesmoLado(c, b, r), "semirreta: mesmo lado", sobre(a0, r), nao(sobre(b, r)), sobre(c, s2), nao(entre(c, a0, b)));
          }
        }
      }
    }
    // incidência tripla (Sistema E): retas L, M, N distintas por um ponto a;
    // b em L, c em M, d em N (distintos de a)
    for (const a0 of P) {
      const retas = retasDe.get(a0) ?? [];
      if (retas.length < 3) continue;
      for (const L of retas) for (const M of retas) for (const N of retas) {
        if (L === M || M === N || L === N) continue;
        if (!distintas(L, M) || !distintas(M, N) || !distintas(L, N)) continue;
        const emA = (r        ) => em(r).filter((p) => p !== a0 && this.dif(p, a0));
        const bs = emA(L), cs = emA(M), ds = emA(N);
        for (const b of bs) for (const c of cs) {
          if (!ml(b, c, N)) continue;
          for (const d of ds) {
          const bcN = mesmoLado(b, c, N), cdL = mesmoLado(c, d, L);
          // T1: b, c do mesmo lado de N e c, d do mesmo lado de L ⇒ b, d não do mesmo lado de M
          if (ml(c, d, L)) add(nao(mesmoLado(b, d, M)), "incidência tripla", bcN, cdL, sobre(a0, L), sobre(a0, M), sobre(a0, N));
          // T2: b, c do mesmo lado de N, d e c em lados opostos de L ⇒ b, d do mesmo lado de M
          if (lo(c, d, L) && fora(d, L) && fora(c, L) && fora(b, N))
            add(mesmoLado(b, d, M), "incidência tripla", bcN, nao(cdL), sobre(a0, L), sobre(a0, M), sobre(a0, N));
          }
        }
      }
    }
    // Pasch, reta transversal: b = r ∩ s, a e c em s, de lados opostos de r ⇒ b entre a e c
    for (const r of R) for (const s of R) {
      if (r === s || !distintas(r, s)) continue;
      for (const b of em(r)) {
        if (!sob(b, s)) continue;
        const ps = em(s).filter((p) => p !== b && fora(p, r));
        for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
          if (lo(ps[i], ps[j], r)) add(entre(ps[i], b, ps[j]), "Pasch: lados opostos", nao(mesmoLado(ps[i], ps[j], r)), sobre(b, r), sobre(b, s));
        }
      }
    }
    // critérios de interseção
    for (const r of R) {
      for (const s of R) {
        if (r === s) continue;
        const es = em(s);
        for (const a of es) {
          if (sob(a, r)) add(corta(r, s), "interseção: ponto comum", sobre(a, r), sobre(a, s));
          for (const b of es) {
            if (a < b && fora(a, r) && fora(b, r) && lo(a, b, r))
              add(corta(r, s), "interseção: lados opostos", nao(mesmoLado(a, b, r)), sobre(a, s), sobre(b, s));
          }
        }
      }
      for (const k of C) for (const a of em(r)) {
        if (den(a, k)) add(corta(r, k), "interseção: reta por ponto interior", dentro(a, k), sobre(a, r));
      }
    }
    for (const k of C) for (const m of C) {
      if (k >= m) continue;
      for (const a of P) for (const b of P) {
        if (a === b) continue;
        if (sob(a, k) && den(a, m) && den(b, k) && sob(b, m))
          add(corta(k, m), "interseção de círculos", sobre(a, k), dentro(a, m), dentro(b, k), sobre(b, m));
        if (sob(a, k) && den(a, m) && sob(b, k) && foraC(b, m))
          add(corta(k, m), "interseção de círculos", sobre(a, k), dentro(a, m), sobre(b, k));
      }
    }
    return novos;
  }

  /** Identifica duas retas (ou círculos) que são o mesmo objeto. */
  /** Identifica dois pontos que são o mesmo (num caso "A = C"). */
  identificaPontos(velho        , novo        )       {
    if (this.tipo(velho) !== "ponto" || this.tipo(novo) !== "ponto") throw new ErroDiagrama(`${velho} e ${novo} devem ser pontos`);
    if (this.rep(velho) !== this.rep(novo)) this.identifica(this.rep(velho), this.rep(novo));
  }

          identifica(velho        , novo        )       {
    this.repr.set(this.rep(velho), this.rep(novo));
    this.saturado = false;
    this.semDiferenca.clear();
    const antigos = this.fatos;
    this.fatos = new Map();
    // renomeia e reordena os argumentos simétricos (as chaves são canônicas)
    const troca = (k        ) => {
      const neg = k.startsWith("¬") ? "¬" : "";
      const partes = k.replace(/^¬/, "").split(":").map((x) => (x === velho ? this.rep(novo) : x));
      const [tipo, ...args] = partes;
      if (tipo === "entre") [args[0], args[2]] = ord2(args[0], args[2]);
      if (tipo === "lado" || tipo === "dif" || tipo === "corta") [args[0], args[1]] = ord2(args[0], args[1]);
      return neg + [tipo, ...args].join(":");
    };
    for (const [k, d] of antigos) {
      const nk = troca(k);
      if (!this.fatos.has(nk)) this.fatos.set(nk, { regra: d.regra, premissas: d.premissas.map(troca) });
      const neg = nk.startsWith("¬") ? nk.slice(1) : `¬${nk}`;
      if (this.fatos.has(neg)) this.contradicoes.push([nk, neg]);
    }
    // um ponto diferente de si mesmo é contradição
    for (const k of this.fatos.keys()) {
      const m = k.match(/^dif:([^:]+):([^:]+)$/);
      if (m && m[1] === m[2]) this.contradicoes.push([k, k]);
    }
  }

  /** Supondo o literal, o fecho chega a uma contradição? */
  refuta(l         )          {
    const teste = this.clone();
    const antes = teste.contradicoes.length;
    try { teste.afirma(l, "suposição (refutação)"); } catch { return false; }
    teste.fecho();
    return teste.contradicoes.length > antes;
  }

  /** O literal vale por absurdo: supondo a negação, o fecho chega a uma
   *  contradição (um nível de refutação, como no Sistema E). */
  valePorAbsurdo(l         )          {
    if (this.vale(l)) return true;
    const teste = this.clone();
    const antes = teste.contradicoes.length;
    try { teste.afirma(nao(l), "suposição (refutação)"); } catch { return false; }
    teste.fecho();
    return teste.contradicoes.length > antes;
  }

  /** Cópia independente (para subprovas e para os casos). */
  clone()           {
    const d = new Diagrama();
    d.tipos = new Map(this.tipos);
    d.repr = new Map(this.repr);
    d.fatos = new Map(this.fatos);
    d.retaAuto = this.retaAuto;
    d.contradicoes = [...this.contradicoes];
    d.saturado = this.saturado;
    return d;
  }

  /** Explicação legível da derivação de um fato (árvore de regras). */
  explica(l         , prof = 0, visto = new Set        ())           {
    return this.explicaChave(this.chave(l), prof, visto);
  }
          explicaChave(k        , prof        , visto             )           {
    const d = this.fatos.get(k);
    const linha = `${"  ".repeat(prof)}${k}  [${d?.regra ?? "?"}]`;
    if (!d || visto.has(k)) return [linha];
    visto.add(k);
    return [linha, ...d.premissas.flatMap((p) => this.explicaChave(p, prof + 1, visto))];
  }
}

function objetosDe(l         )           {
  switch (l.p) {
    case "sobre": return [l.a, l.x];
    case "dentro": case "centro": return [l.a, l.c];
    case "entre": return [l.a, l.b, l.c];
    case "mesmoLado": return [l.a, l.b, l.r];
    case "diferente": return [l.a, l.b];
    case "corta": return [l.x, l.y];
  }
}

// construtores curtos
export const sobre = (a        , x        )          => ({ p: "sobre", a, x });
export const dentro = (a        , c        )          => ({ p: "dentro", a, c });
export const centro = (a        , c        )          => ({ p: "centro", a, c });
export const entre = (a        , b        , c        )          => ({ p: "entre", a, b, c });
export const mesmoLado = (a        , b        , r        )          => ({ p: "mesmoLado", a, b, r });
export const diferente = (a        , b        )          => ({ p: "diferente", a, b });
export const corta = (x        , y        )          => ({ p: "corta", x, y });
export const nao = (l         )          => ({ ...l, neg: !l.neg });
