// Realce de sintaxe da fonte Pharos: devolve HTML com <span class="r-…">
// para cada pedaço reconhecido. Segue o mesmo estado do leitor (pharos.ts):
// cabeçalho, prova e comentários; não valida nada, só pinta o que vê, de
// modo que um rascunho com erros continua legível.
//
// Classes: r-com (comentário), r-kw (proposicao, prova, fim, comentarios),
// r-id (identificador), r-chave (campo do cabeçalho), r-sub (texto:),
// r-linha + r-construcao/r-afirmacao/r-suposicao/r-caso (tipo da linha),
// r-mat ($…$), r-cmd (\comando dentro da matemática), r-just (justificativa),
// r-regra (nome da regra), r-ref (números e Hip. n), r-val (valor escalar
// curto: tipo, versão, figura), r-obj (palavra de construção: ponto,
// triangulo, …), r-pt (nomes de pontos numa construção), r-erro (linha
// que o leitor recusaria).

const CHAVES = new Set(["dado", "construir", "hipotese", "tese", "tipo", "titulo", "protasis", "figura", "versao", "primitiva"]);
const LINHAS = new Set(["construcao", "afirmacao", "suposicao", "caso"]);
const VALORES = new Set(["tipo", "versao", "figura"]);

const esc = (s        ) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const sp = (cls        , s        ) => (s ? `<span class="${cls}">${s}</span>` : "");

/** Texto com fórmulas $…$: as fórmulas e os \comandos dentro delas. */
function comMatematica(s        , fora                        = esc)         {
  let r = "";
  let i = 0;
  while (i < s.length) {
    const a = s.indexOf("$", i);
    if (a < 0) { r += fora(s.slice(i)); break; }
    r += fora(s.slice(i, a));
    const b = s.indexOf("$", a + 1);
    const fim = b < 0 ? s.length : b + 1;
    const m = esc(s.slice(a, fim)).replace(/\\[A-Za-z]+|\\./g, (c) => sp("r-cmd", c));
    r += sp("r-mat", m);
    i = fim;
  }
  return r;
}

/** Comando de construção (dado:, construcao:): palavras-chave e pontos. */
function construcao(s        )         {
  return comMatematica(s, (t) => esc(t).replace(/\b[a-z]+\b|\b[A-Z][A-Z0-9'’]*\b/g,
    (w) => sp(/^[a-z]/.test(w) ? "r-obj" : "r-pt", w)));
}

/** Justificativa: nome da regra, referências entre parênteses. */
function justificativa(s        )         {
  const m = s.match(/^([^(]*?)(\s*\(.*)?$/);
  const regra = m ? m[1] : s;
  const resto = m?.[2] ?? "";
  const refs = esc(resto).replace(/Hip\.\s*\d+|\d+(?:\s*-\s*\d+)?/g, (c) => sp("r-ref", c));
  return sp("r-regra", comMatematica(regra)) + refs;
}

/** Linha de prova depois de "tipo:": conteúdo | justificativa. */
function corpoDaProva(tipo        , s        )         {
  const k = s.lastIndexOf(" | ");
  const conteudo = k < 0 ? s : s.slice(0, k);
  const corpo = tipo === "construcao" ? construcao(conteudo) : comMatematica(conteudo);
  if (k < 0) return corpo;
  return corpo + sp("r-just", `${sp("r-barra", " | ")}${justificativa(s.slice(k + 3))}`);
}

export function realcaPharos(texto        )         {
  let modo                                        = "cabecalho";
  // tipo da última linha de prova, para as continuações recuadas
  let ultimo = "";
  const saida = texto.split("\n").map((linha) => {
    if (modo === "comentarios") {
      if (/^fim\s*$/.test(linha)) { modo = "cabecalho"; return sp("r-kw", esc(linha)); }
      return sp("r-com", esc(linha));
    }
    if (/^\s*#/.test(linha)) return sp("r-com", esc(linha));
    if (/^\s*$/.test(linha)) return esc(linha);
    if (/^\s/.test(linha)) {
      const m = linha.match(/^(\s+)(texto:)(.*)$/);
      if (m) return esc(m[1]) + sp("r-sub", m[2]) + comMatematica(m[3]);
      return modo === "prova" ? corpoDaProva(ultimo, linha) : comMatematica(linha);
    }
    if (/^(prova|fim|comentarios)\s*$/.test(linha)) {
      const k = linha.trim();
      modo = k === "prova" ? "prova" : k === "comentarios" ? "comentarios" : "cabecalho";
      return sp("r-kw", esc(linha));
    }
    const id = linha.match(/^(proposicao)(\s+)(.*)$/);
    if (id) return sp("r-kw", id[1]) + id[2] + sp("r-id", esc(id[3]));
    const m = linha.match(/^(\w+)(:)(.*)$/);
    if (!m) return sp("r-erro", esc(linha));
    const [, k, dois, v] = m;
    if (modo === "prova") {
      if (!LINHAS.has(k)) return sp("r-erro", esc(linha));
      ultimo = k;
      return sp(`r-linha r-${k}`, k + dois) + corpoDaProva(k, v);
    }
    if (!CHAVES.has(k)) return sp("r-erro", esc(linha));
    const chave = sp("r-chave", k + dois);
    if (VALORES.has(k)) return chave + sp("r-val", esc(v));
    if (k === "dado" || k === "construir") return chave + construcao(v);
    return chave + comMatematica(v);
  });
  // a última linha vazia precisa de conteúdo para o <pre> ter a mesma altura
  return saida.join("\n") + "\n";
}

/** Rótulos da calha do editor, um por linha do texto: o número do passo
 *  nas linhas que abrem um passo da prova (1 na primeira construção ou
 *  afirmação, como na tabela), "H1", "H2"… nas hipóteses (as referências
 *  Hip. n) e vazio no resto, inclusive nas continuações recuadas. */
export function rotulosDeLinha(texto        )           {
  let modo                                        = "cabecalho";
  let passo = 0, hip = 0;
  return texto.split("\n").map((linha) => {
    if (modo === "comentarios") { if (/^fim\s*$/.test(linha)) modo = "cabecalho"; return ""; }
    if (/^prova\s*$/.test(linha)) { modo = "prova"; return ""; }
    if (/^comentarios\s*$/.test(linha)) { modo = "comentarios"; return ""; }
    if (modo === "prova") {
      if (/^fim\s*$/.test(linha)) { modo = "cabecalho"; return ""; }
      return /^(construcao|afirmacao|suposicao|caso):/.test(linha) ? String(++passo) : "";
    }
    return /^hipotese:/.test(linha) ? `H${++hip}` : "";
  });
}
