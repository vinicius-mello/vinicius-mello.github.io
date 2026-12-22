// Leitor de arquivos Pharos (versões 0 e 1).
//
// Versão 0: descritiva. Os textos são exibidos como estão; nada é verificado.
// Versão 1 (cabeçalho "versao: 1"): formal. Construções são comandos
// (ver construcoes.ts), afirmações são fórmulas e justificativas são regras
// com referências (ver justificativas.ts); o texto em português das
// construções é gerado. Uma linha recuada "texto: ..." substitui o texto
// gerado do item anterior; outras linhas recuadas continuam o item anterior.

                                                                       

                                                                          
                                                                           

                          
             
                  
                
                                         
                 
                    
                  
               
                    
                   
               
                      
                       
                                                                           
                                                                        
                     
  

export class ErroPharos extends Error {}

const LISTAS = new Set(["dado", "construir", "hipotese", "tese"]);
const ESCALARES = new Set(["tipo", "titulo", "protasis", "figura", "versao", "primitiva"]);
const TIPOS_LINHA = new Set(["construcao", "afirmacao", "suposicao", "caso"]);

export function lerPharos(texto        , arquivo = "<texto>")             {
  const p                                                                                               =
    { arquivo, dado: [], construir: [], hipotese: [], tese: [], prova: [] };
  let modo                                        = "cabecalho";
  const coment           = [];
  // alvo das linhas recuadas: o item e o campo ("conteudo" ou "texto")
  let alvo                                                     = null;
  let escalar                          = null;

  const linhas = texto.split(/\r?\n/);
  linhas.forEach((linha, i) => {
    const n = i + 1;
    const onde = `${arquivo}:${n}`;
    if (modo === "comentarios") {
      if (/^fim\s*$/.test(linha)) { p.comentarios = coment.join("\n"); modo = "cabecalho"; }
      else coment.push(linha);
      return;
    }
    if (/^\s*$/.test(linha) || linha.startsWith("#")) return;
    if (/^\s/.test(linha)) {
      const t = linha.trim();
      const m = t.match(/^texto:\s*(.*)$/);
      if (m && alvo) { alvo.item.texto = m[1]; alvo = { item: alvo.item, campo: "texto" }; return; }
      if (alvo) { alvo.item[alvo.campo] = `${alvo.item[alvo.campo] ?? ""} ${t}`.trim(); return; }
      if (escalar) { (p                           )[escalar] = `${p[escalar]} ${t}`; return; }
      throw new ErroPharos(`linha recuada sem item anterior em ${onde}`);
    }
    if (modo === "prova") {
      if (/^fim\s*$/.test(linha)) { modo = "cabecalho"; alvo = null; return; }
      const m = linha.match(/^(\w+):\s*(.*)$/);
      if (!m || !TIPOS_LINHA.has(m[1])) throw new ErroPharos(`linha de prova inválida em ${onde}: ${linha}`);
      const item = { tipo: m[1]             , conteudo: m[2], justificativa: "", linha: n };
      p.prova.push(item);
      alvo = { item, campo: "conteudo" };
      escalar = null;
      return;
    }
    const id = linha.match(/^proposicao\s+(\S+)\s*$/);
    if (id) { p.id = id[1]; return; }
    if (/^prova\s*$/.test(linha)) { modo = "prova"; alvo = null; escalar = null; return; }
    if (/^comentarios\s*$/.test(linha)) { modo = "comentarios"; alvo = null; escalar = null; return; }
    const m = linha.match(/^(\w+):\s*(.*)$/);
    if (!m) throw new ErroPharos(`linha inválida em ${onde}: ${linha}`);
    const [, k, v] = m;
    if (LISTAS.has(k)) {
      const item = { conteudo: v, linha: n };
      (p[k          ]          ).push(item);
      alvo = { item, campo: "conteudo" };
      escalar = null;
    } else if (ESCALARES.has(k)) {
      (p                           )[k] = v;
      alvo = null;
      escalar = k                    ;
    } else {
      throw new ErroPharos(`campo desconhecido "${k}" em ${onde}`);
    }
  });

  if (modo !== "cabecalho") throw new ErroPharos(`bloco sem "fim" em ${arquivo}`);
  if (!p.id) throw new ErroPharos(`falta "proposicao <id>" em ${arquivo}`);
  if (!["problema", "teorema", "extra"].includes(p.tipo          )) throw new ErroPharos(`tipo inválido em ${arquivo}: ${p.tipo}`);
  const versao = p.versao === undefined ? 0 : Number(p.versao);
  if (versao !== 0 && versao !== 1) throw new ErroPharos(`versão desconhecida em ${arquivo}: ${p.versao}`);
  // separa conteúdo e justificativa: o último " | " da linha
  for (const l of p.prova) {
    const k = l.conteudo.lastIndexOf(" | ");
    if (k < 0) throw new ErroPharos(`linha sem " | justificativa" em ${arquivo}:${l.linha}`);
    l.justificativa = l.conteudo.slice(k + 3).trim();
    l.conteudo = l.conteudo.slice(0, k).trim();
  }
  return { ...p, versao, titulo: p.titulo ?? "" }              ;
}

/** Ordem dos identificadores: I.26 < I.26b < I.27. */
export function chaveOrdem(id        )                           {
  const m = id.match(/^([IVX]+)\.(\d+)([a-z]*)$/);
  if (!m) return [id, 0, ""];
  return [m[1], Number(m[2]), m[3]];
}

export function comparaIds(a        , b        )         {
  // fora do formato I.26b (exercícios Ex.12, Ex.II.3, …): ordem natural,
  // com os números comparados como números
  if (!/^[IVX]+\.\d+[a-z]*$/.test(a) || !/^[IVX]+\.\d+[a-z]*$/.test(b)) return comparaNatural(a, b);
  const [la, na, sa] = chaveOrdem(a), [lb, nb, sb] = chaveOrdem(b);
  if (la !== lb) return la < lb ? -1 : 1;
  if (na !== nb) return na - nb;
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function comparaNatural(a        , b        )         {
  const pa = a.split(/(\d+)/), pb = b.split(/(\d+)/);
  for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
    if (pa[i] === pb[i]) continue;
    const num = i % 2 === 1; // split com grupo: os números ficam nas posições ímpares
    if (num) return Number(pa[i]) - Number(pb[i]);
    return pa[i] < pb[i] ? -1 : 1;
  }
  return pa.length - pb.length;
}
