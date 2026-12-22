// Leitor das justificativas (coluna da direita).
//
//   NC 1 (6, 7)            regra com referências a linhas
//   LAL (4, 5, Hip. 1)     referências também a hipóteses
//   Prop. I.4, L(5), A(8), L(7)   papéis (lado, ângulo) no estilo do livro
//   Diagrama, Hipótese, NC 1      várias regras e referências
//
// Os nomes aceitos incluem as variantes já usadas no livro: "Def. círculo"
// = "Def. 15", "Variação da NC 2" = "NC 2'", "Prop. I.4" = LAL (primitiva),
// "Prop. I.8" = LLL (primitiva), "Demonstração por contradição" = Absurdo.

                 
                                                   
                                     

/** Troca de pontos para o Análogo: [["B", "C"]] significa B ↔ C. */
                                       

                                                                                           

export class ErroJustificativa extends Error {}

/** Nome canônico das regras (ou null se não for uma regra). */
const NOMES                     = [
  [/^Post\.?\s*([1-5])$/i, "post$1"],
  [/^Def\.?\s*(10|Perpendicular)$/i, "post4"],
  [/^T-Reto$/i, "post4"],
  [/^Interse[çc][ãa]o(\s+(RR|RC|CC))?$/i, "intersecao"],
  [/^Diagrama$/i, "diagrama"],
  [/^NC\s*2\s*'$/i, "nc2m"],
  [/^Varia[çc][ãa]o da NC\s*2$/i, "nc2m"],
  [/^NC\s*([1-5])$/i, "nc$1"],
  [/^Ord$/i, "ord"],
  [/^Grandezas$/i, "grandezas"],
  [/^Medida$/i, "medida"],
  [/^Contas?$/i, "conta"],
  [/^Def\.?\s*(15|c[íi]rculo)$/i, "def15"],
  [/^Def\.?\s*(22|[Qq]uadrado)$/i, "def22"],
  [/^(T-Quad|Quadrados)$/i, "tquad"],
  [/^Def\.?\s*(II\.1|[Rr]et[âa]ngulo)$/i, "defret"],
  [/^(T-Ret|Ret[âa]ngulos)$/i, "tret"],
  [/^(T-Tang|Def\.?\s*Tangente)$/i, "ttang"],
  [/^T-Toque$/i, "ttoque"],
  [/^T-C[íi]rc$/i, "def15"],
  [/^T-(Seg|Semirreta|[ÂA]ng|Área|Area)$/i, "diagrama"],
  [/^LAL$/i, "lal"],
  [/^LLL$/i, "lll"],
  [/^Prop\.?\s*I\.4$/i, "lal"],
  [/^Prop\.?\s*I\.8$/i, "lll"],
  [/^Prop\.?\s*([IVX]+\.\d+[a-z]*)$/i, "prop:$1"],
  [/^Corresp\.?$/i, "corresp"],
  [/^Absurdo$/i, "absurdo"],
  [/^Demonstra[çc][ãa]o por contradi[çc][ãa]o$/i, "absurdo"],
  [/^Contradi[çc][ãa]o$/i, "contradicao"],
  [/^Reitera[çc][ãa]o$/i, "reiteracao"],
  [/^Casos?$/i, "casos"],
  [/^(An[áa]logo|Analogamente|Racioc[íi]nio an[áa]logo(\s+aos passos)?)$/i, "analogo"],
];

export function nomeRegra(s        )                {
  const t = s.trim();
  for (const [re, nome] of NOMES) {
    const m = t.match(re);
    if (m) return nome.replace(/\$(\d)/g, (_, i) => m[Number(i)]);
  }
  return null;
}

/** Divide por vírgulas que não estão dentro de parênteses. */
function partes(s        )           {
  const out           = [];
  let prof = 0, atual = "";
  for (const c of s) {
    if (c === "(") prof++;
    if (c === ")") prof--;
    if (c === "," && prof === 0) { out.push(atual); atual = ""; }
    else atual += c;
  }
  if (atual.trim()) out.push(atual);
  return out.map((x) => x.trim()).filter(Boolean);
}

function lerRefs(s        , j               )          {
  let m                         ;
  // trocas do Análogo: "B↔C", "B<->C", várias separadas por vírgula
  if ((m = s.match(/^([A-Z]'*)\s*(?:↔|<->)\s*([A-Z]'*)$/))) { j.troca.push([m[1], m[2]]); return true; }
  if ((m = s.match(/^\((\d+)\)$/))) { j.refs.push({ tipo: "linha", n: Number(m[1]) }); return true; }
  if ((m = s.match(/^\((\d+)\s*[-–]\s*(\d+)\)$/))) {
    for (let i = Number(m[1]); i <= Number(m[2]); i++) j.refs.push({ tipo: "linha", n: i });
    return true;
  }
  if ((m = s.match(/^(\d+)$/))) { j.refs.push({ tipo: "linha", n: Number(m[1]) }); return true; }
  if ((m = s.match(/^([LA])\s*\((\d+)\)$/))) { j.refs.push({ tipo: "linha", n: Number(m[2]), papel: m[1]              }); return true; }
  if ((m = s.match(/^([LA])\s*\((?:Hip(?:\.|ótese)?)\s*(\d+)?\)$/i))) {
    j.refs.push({ tipo: "hipotese", n: m[2] ? Number(m[2]) : undefined }); return true;
  }
  if ((m = s.match(/^Hip(?:\.|ótese|óteses)?(?:\s+(\d+(?:\s*(?:,|e)\s*\d+)*))?$/i))) {
    if (m[1]) for (const x of m[1].split(/\s*(?:,|e)\s*/)) j.refs.push({ tipo: "hipotese", n: Number(x) });
    else j.refs.push({ tipo: "hipotese" });
    return true;
  }
  return false;
}

export function lerJustificativa(texto        )                {
  const j                = { regras: [], refs: [], troca: [], texto };
  for (const parte of partes(texto)) {
    if (lerRefs(parte, j)) continue;
    // "Regra (refs)" ou só "Regra"
    const m = parte.match(/^(.*?)\s*\(([^()]*)\)$/);
    const nome = m ? m[1] : parte;
    const regra = nomeRegra(nome);
    if (!regra) throw new ErroJustificativa(`justificativa desconhecida: "${parte}"`);
    j.regras.push(regra);
    if (m) {
      for (const r of partes(m[2].replace(/;/g, ","))) {
        const ref = /^\d+$/.test(r) ? `(${r})` : /^\d+\s*[-–]\s*\d+$/.test(r) ? `(${r})` : r;
        if (!lerRefs(ref, j)) throw new ErroJustificativa(`referência inválida "${r}" em "${parte}"`);
      }
    }
  }
  return j;
}
