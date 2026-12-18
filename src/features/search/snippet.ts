/**
 * Converte o trecho do FTS5 (um fragmento de Markdown que pode começar ou
 * terminar no meio de uma tabela, lista ou ênfase) em texto legível para os
 * resultados da busca global. Trabalha linha a linha, sem parser, para
 * tolerar fragmentos incompletos. Preserva as reticências do FTS.
 */
export function snippetText(snippet: string): string {
  const lines = decode(snippet)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<!--[\s\S]*?(-->|$)/g, " ")
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    .split(/\r?\n/);
  const out: string[] = [];
  for (const raw of lines) {
    let line = raw.trim();
    if (!line) continue;
    // Linhas estruturais sem texto: cerca de código, régua e delimitador de tabela.
    if (/^(`{3,}|~{3,})/.test(line)) continue;
    if (/^([-*_]\s*){3,}$/.test(line)) continue;
    if (/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(line)) continue;
    line = line
      .replace(/^(>\s?)+/, "")
      .replace(/^#{1,6}\s+/, "")
      .replace(/^([-*+]|\d+[.)])\s+/, "")
      .replace(/^\[[ xX]\]\s+/, "");
    if (line.includes("|")) {
      const cells = line
        .replace(/\\\|/g, "\u0000")
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((cell) => cell.trim().replace(/\u0000/g, "|"))
        .filter(Boolean);
      line = cells.join(", ");
    }
    line = inline(line).trim();
    if (line) out.push(line);
  }
  return out.join(" · ");
}

function inline(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)?/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)?/g, "$1")
    .replace(/`+/g, "")
    .replace(/(\*\*|__|~~)/g, "")
    .replace(/(^|[\s(])[*_](?=\S)/g, "$1")
    .replace(/(\S)[*_](?=$|[\s).,;:!?])/g, "$1")
    .replace(/\\([\\`*_{}[\]()#+\-.!|~>])/g, "$1")
    .replace(/\s{2,}/g, " ");
}

function decode(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => code(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => code(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

function code(n: number): string {
  if (n === 10 || n === 13 || n === 9) return " ";
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
}
