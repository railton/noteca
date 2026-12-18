import { it, expect } from "vitest";
import { snippetText } from "../src/features/search/snippet";

it("remove a sintaxe de lista, tarefa, título e tabela de um trecho cortado", () => {
  const snippet =
    "…próxima entrega\n- [ ] Validar os instaladores\n\n## Cronograma\n\n| Dia | Atividade | Responsável |\n| --- | --- | --- |\n| Segunda | Planejamento | Equipe…";
  expect(snippetText(snippet)).toBe(
    "…próxima entrega · Validar os instaladores · Cronograma · Dia, Atividade, Responsável · Segunda, Planejamento, Equipe…",
  );
});

it("remove ênfase, código, links e imagens e mantém o texto", () => {
  expect(
    snippetText(
      "Pontos de **produto** e *design* com `código`, ~~antigo~~ e [link](https://exemplo.com) ![foto](images/img-11111111.png)",
    ),
  ).toBe("Pontos de produto e design com código, antigo e link foto");
});

it("tolera fragmentos que começam no meio da marcação", () => {
  expect(snippetText("…ta** importante | célula\n> citação…")).toBe(
    "…ta importante, célula · citação…",
  );
});

it("decodifica entidades das células e preserva barras escapadas", () => {
  expect(snippetText("| A&#32;b | x \\| y |")).toBe("A b, x | y");
  expect(
    snippetText("Linha<br>quebrada &amp; <!-- noteca-columns -->fim"),
  ).toBe("Linha quebrada & fim");
});

it("mantém underscores dentro de palavras e asteriscos isolados", () => {
  expect(snippetText("arquivo_final_v2 custa 2 * 3")).toBe(
    "arquivo_final_v2 custa 2 * 3",
  );
});

it("descarta cercas de código e réguas", () => {
  expect(snippetText("```ts\nconst a = 1;\n```\n---\nfim")).toBe(
    "const a = 1; · fim",
  );
});

it("preserva texto entre sinais de menor e maior que não é HTML", () => {
  expect(snippetText("Use Vec<String> e Map<string, number> aqui")).toBe(
    "Use Vec<String> e Map<string, number> aqui",
  );
  expect(snippetText("Compare a &lt;b e c&gt; d")).toBe("Compare a <b e c> d");
  expect(snippetText("\\<div\\> literal")).toBe("<div> literal");
});

it("desembrulha autolinks e para comentários sem fecho no fim da linha", () => {
  expect(
    snippetText("veja <https://exemplo.com/docs> e <ana@exemplo.com>"),
  ).toBe("veja https://exemplo.com/docs e ana@exemplo.com");
  expect(snippetText("…texto <!-- cortado\nsegunda linha…")).toBe(
    "…texto · segunda linha…",
  );
});

it("só separa células em linhas de tabela", () => {
  expect(snippetText("condição a || b é falsa")).toBe(
    "condição a || b é falsa",
  );
  expect(snippetText("rode `cat a | grep erro` no terminal")).toBe(
    "rode cat a | grep erro no terminal",
  );
  expect(
    snippetText("[wiki](https://pt.wikipedia.org/wiki/Foo_(bar)) fim"),
  ).toBe("wiki fim");
});
