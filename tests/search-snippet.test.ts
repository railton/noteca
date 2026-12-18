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
