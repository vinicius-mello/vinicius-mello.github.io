// Autocompletar da fonte Pharos: dado o texto e a posição do cursor, diz que
// trecho substituir e por quais opções. Puro (sem DOM), como o realce, e
// segue os mesmos modos do leitor: cabeçalho, prova e comentários.
//
// Contextos reconhecidos, na linha do cursor:
//   início de linha            campos do cabeçalho / tipos de linha da prova
//   linha recuada no cabeçalho texto:
//   \… dentro de $…$           comandos das fórmulas (\Angle{}, \entre{}{}{}, …)
//   depois de " | "            regras e proposições (Prop. I.5, …)
//   começo de dado:/construcao: modelos de construção (circulo C1 centro A por B…)

                     
                                               
                                         
                                                                             
                                         
  
                                                                         
/** `regras` substitui a lista padrão (a Lanterna usa os seus nomes). */
                                                                                                        

const CAMPOS          = [
  ["proposicao ", "identificador: proposicao I.1"],
  ["versao: 1", "versão da linguagem"],
  ["tipo: teorema", "teorema"],
  ["tipo: problema", "problema (construção)"],
  ["titulo: ", "título curto"],
  ["protasis: ", "enunciado em prosa"],
  ["figura: ", "arquivo da figura"],
  ["dado: ", "objeto dado"],
  ["construir: ", "o que o problema constrói"],
  ["hipotese: ", "hipótese (fórmula)"],
  ["tese: ", "tese (fórmula)"],
  ["prova", "começa a demonstração"],
  ["comentarios", "bloco de comentários livres"],
].map(([insere, detalhe]) => ({ rotulo: insere.trim(), insere, detalhe }));

const LINHAS          = [
  ["construcao: ", "passo de construção"],
  ["afirmacao: ", "afirmação justificada"],
  ["caso: ", "abre um caso"],
  ["suposicao: ", "suposição (para o absurdo)"],
  ["fim", "fecha a demonstração"],
].map(([insere, detalhe]) => ({ rotulo: insere.trim(), insere, detalhe }));

/** Comandos das fórmulas; "{}" marca onde o cursor fica. */
const COMANDOS                     = [
  ["\\Angle{}", "ângulo ∠ABC"],
  ["\\Area{}", "área de um polígono"],
  ["\\Ret{}{}", "retângulo de dois segmentos"],
  ["\\prop{}{}{}{}", "proporção AB : CD = EF : GH"],
  ["\\triangle ", "triângulo △ABC"],
  ["\\perp", "reto / perpendicular"],
  ["\\circ", "graus: 75^\\circ = 75/90 do reto"],
  ["\\parallel", "paralelas ∥"],
  ["\\nparallel", "não paralelas ∦"],
  ["\\entre{}{}{}", "B entre A e C"],
  ["\\mesmolado{}{}{}", "A e B do mesmo lado de r"],
  ["\\ladosopostos{}{}{}", "A e B em lados opostos de r"],
  ["\\tangente{}{}{}", "reta tangente ao círculo de centro O em T"],
  ["\\tocamfora{}{}{}", "círculos de centros O, P tocam-se por fora em T"],
  ["\\tocamdentro{}{}{}", "círculos de centros O, P tocam-se por dentro em T"],
  ["\\in", "pertence ∈"],
  ["\\notin", "não pertence ∉"],
  ["\\neq", "diferente ≠"],
  ["\\lt", "menor <"],
  ["\\gt", "maior >"],
  ["\\leq", "menor ou igual ≤"],
  ["\\geq", "maior ou igual ≥"],
  ["\\cong", "congruente ≅"],
  ["\\bot", "contradição ⊥"],
  ["\\cdot", "produto de medidas: |AB|\\cdot|CD|"],
  ["\\sqrt{}", "raiz quadrada de um número"],
  ["\\frac{}{}", "fração"],
];

/** Regras com os nomes que o leitor de justificativas aceita. */
export const REGRAS                     = [
  ["Diagrama", "consequência direta da figura"],
  ["Grandezas", "cálculo linear com grandezas"],
  ["Medida", "fato entre grandezas → conta com |AB|"],
  ["Conta", "álgebra com as medidas (frações e raízes)"],
  ["Casos", "abre/fecha uma análise de casos"],
  ["Análogo", "repete passos com troca de pontos"],
  ["Absurdo", "fecha uma suposição contraditória"],
  ["Contradição", "⊥ de duas afirmações incompatíveis"],
  ["Reiteração", "repete uma linha anterior"],
  ["Interseção", "ponto comum a dois objetos"],
  ["Post. 1", "traçar segmento"],
  ["Post. 2", "prolongar segmento"],
  ["Post. 3", "traçar círculo"],
  ["Post. 4", "todos os retos são iguais"],
  ["Post. 5", "postulado das paralelas"],
  ["Def. 15", "raios do círculo são iguais"],
  ["Def. 22", "quadrado"],
  ["Def. II.1", "retângulo de dois segmentos"],
  ["NC 1", "noção comum 1"],
  ["NC 2", "noção comum 2"],
  ["NC 2'", "variação da noção comum 2"],
  ["NC 3", "noção comum 3"],
  ["NC 4", "noção comum 4"],
  ["NC 5", "noção comum 5"],
  ["LAL", "lado-ângulo-lado"],
  ["LLL", "lado-lado-lado"],
  ["Corresp.", "partes correspondentes"],
  ["T-Seg", "transferência: segmentos"],
  ["T-Âng", "transferência: ângulos"],
  ["T-Área", "transferência: áreas"],
  ["T-Quad", "transferência: quadriláteros"],
  ["T-Ret", "transferência: retângulos"],
  ["T-Círc", "transferência: círculo"],
  ["T-Tang", "tangência"],
  ["T-Toque", "círculos que se tocam"],
  ["T-Reto", "ângulo reto"],
];

function modoNaLinha(linhas          , n        )                                        {
  let modo                                        = "cabecalho";
  for (let i = 0; i < n; i++) {
    const l = linhas[i];
    if (modo === "comentarios") { if (/^fim\s*$/.test(l)) modo = "cabecalho"; continue; }
    if (/^prova\s*$/.test(l)) modo = "prova";
    else if (/^comentarios\s*$/.test(l)) modo = "comentarios";
    else if (modo === "prova" && /^fim\s*$/.test(l)) modo = "cabecalho";
  }
  return modo;
}

const filtra = (ops         , prefixo        ) => {
  const p = prefixo.toLowerCase();
  const sem = (s        ) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return ops.filter((o) => o.rotulo.toLowerCase().startsWith(p) || sem(o.rotulo).startsWith(sem(p)));
};

/** Abre um comando "\Angle{}" como opção: o cursor fica na primeira chave. */
function comando([nome, detalhe]                  )        {
  const k = nome.indexOf("{}");
  return { rotulo: nome.replace(/\{\}/g, "{·}").trim(), insere: nome, cursor: k < 0 ? nome.length : k + 1, detalhe };
}

function construcoes(campo        )          {
  const modelos                     = campo === "dado"
    ? [["ponto A", "um ponto"], ["pontos A, B", "vários pontos"], ["segmento AB", "um segmento"],
       ["triangulo ABC", "um triângulo"], ["angulo ABC", "um ângulo"]]
    : [["segmento AB", "Post. 1"], ["segmentos AC, BC", "Post. 1"],
       ["circulo C1 centro A por B", "Post. 3"],
       ["prolongar AB ate D", "Post. 2"], ["prolongar AB ate E com BE = CD", "Post. 2, Prop. I.3"],
       ["ponto C em C1 ∩ C2", "Interseção"], ["ponto C em C1 ∩ C2 mesmo lado de AB que X", "Interseção"],
       ["ponto G em EF ∩ C1 alem de B", "Interseção"], ["ponto E em AB ∩ C1 entre A e B", "Interseção"],
       ["ponto F em AC ∩ C1 na semirreta AC", "Interseção"], ["ponto M em AB ∩ CD", "Interseção"],
       ["pontos E, F em AB ∩ C1", "Interseção"],
       ["ponto E em AB", "ponto sobre a reta"], ["ponto E entre A e B", "ponto no segmento"],
       ["ponto E fora de AB", "ponto fora da reta"], ["ponto P do lado de AB oposto a C", "ponto num lado"],
       ["marcar E em AB com AE = CD", "Prop. I.3"], ["E := I.1(A, B)", "proposição-problema"]];
  return modelos.map(([m, detalhe]) => ({ rotulo: m, insere: m, detalhe }));
}

export function completar(texto        , cursor        , ctx           = {}, forcado = false)                   {
  const ini = texto.lastIndexOf("\n", cursor - 1) + 1;
  const antes = texto.slice(ini, cursor);
  const linhas = texto.slice(0, ini).split("\n");
  const modo = modoNaLinha(linhas, linhas.length - 1);
  if (modo === "comentarios" || /^\s*#/.test(antes)) return null;
  const res = (inicio        , opcoes         , prefixo        )                   => {
    if (!forcado && opcoes.length === 1 && opcoes[0].insere === prefixo) return null;
    return opcoes.length ? { inicio: ini + inicio, fim: cursor, opcoes } : null;
  };

  // comando dentro de uma fórmula: número ímpar de $ antes do cursor
  const dolares = (antes.match(/\$/g) ?? []).length;
  if (dolares % 2 === 1) {
    const m = antes.match(/\\([A-Za-z]*)$/);
    if (!m) return null;
    return res(antes.length - m[0].length, filtra(COMANDOS.map(comando), m[0]), m[0]);
  }

  // início de linha
  let m = antes.match(/^([a-z]*)$/);
  if (m && (m[1] || forcado)) return res(0, filtra(modo === "prova" ? LINHAS : CAMPOS, m[1]), m[1]);
  m = antes.match(/^(\s+)([a-z]*)$/);
  if (m && modo === "cabecalho" && (m[2] || forcado))
    return res(m[1].length, filtra([{ rotulo: "texto:", insere: "texto: ", detalhe: "versão em prosa do item" }], m[2]), m[2]);

  // justificativa: depois do último " | ", a regra em curso (após vírgula)
  const barra = antes.lastIndexOf(" | ");
  if (modo === "prova" && barra >= 0) {
    const just = antes.slice(barra + 3);
    if (just.split("(").length > just.split(")").length) return null; // dentro das referências
    const v = just.lastIndexOf(", ");
    const k = v < 0 ? 0 : v + 2;
    const prefixo = just.slice(k);
    if (!prefixo && !forcado && just) return null;
    const props          = (ctx.proposicoes ?? []).map((p) => ({ rotulo: `Prop. ${p.id}`, insere: `Prop. ${p.id}`, detalhe: p.titulo }));
    const regras = (ctx.regras ?? REGRAS).map(([r, detalhe]) => ({ rotulo: r, insere: r, detalhe }));
    let ops = filtra([...regras, ...props], prefixo);
    // "Prop. I" casa com dezenas: as de numeração exata primeiro
    if (/^prop/i.test(prefixo)) ops = ops.filter((o) => o.rotulo.startsWith("Prop."));
    return res(barra + 3 + k, ops.slice(0, 60), prefixo);
  }

  // construções: só a primeira palavra (minúscula) depois do campo
  m = antes.match(/^(dado|construcao):\s*([a-z]*)$/);
  if (m && (m[2] || forcado)) return res(antes.length - m[2].length, filtra(construcoes(m[1]), m[2]), m[2]);
  return null;
}
