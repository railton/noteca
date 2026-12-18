import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    type Row = Record<string, unknown>;
    const notes: Row[] = JSON.parse(sessionStorage.getItem("notes") ?? "[]"),
      projects: Row[] = JSON.parse(sessionStorage.getItem("projects") ?? "[]"),
      versions: Row[] = JSON.parse(sessionStorage.getItem("versions") ?? "[]"),
      preferences: Row = JSON.parse(
        sessionStorage.getItem("preferences") ?? "{}",
      );
    const persist = () => {
      sessionStorage.setItem("notes", JSON.stringify(notes));
      sessionStorage.setItem("projects", JSON.stringify(projects));
      sessionStorage.setItem("versions", JSON.stringify(versions));
      sessionStorage.setItem("preferences", JSON.stringify(preferences));
    };
    Object.assign(window, {
      __TAURI_INTERNALS__: {
        convertFileSrc: (name: string) =>
          sessionStorage.getItem("images/" + name) ??
          "data:image/png;base64,AA==",
        invoke: async (
          _: string,
          { input }: { input: { kind?: string; action?: Row; url?: string } },
        ) => {
          if (input.kind === "storageInfo")
            return {
              database: 1024,
              images: 512,
              backups: 0,
              unused: 1,
              unusedBytes: 512,
            };
          if (input.kind === "trayInfo") {
            const mock = sessionStorage.getItem("mockTray");
            if (mock) return JSON.parse(mock);
            return {
              trayAvailable: true,
              wayland: false,
              toggleCommand: "noteca --toggle",
              shortcutActive: Boolean(preferences.globalShortcut),
              shortcutError: null,
            };
          }
          if (input.kind === "hideToTray") return true;
          if (
            input.kind === "frontendReady" ||
            input.kind === "quit" ||
            input.kind === "cancelQuit"
          )
            return null;
          if (input.kind === "cleanUnusedImages")
            return {
              removed: 1,
              freedBytes: 512,
              failed: 0,
              storage: {
                database: 1024,
                images: 0,
                backups: 0,
                unused: 0,
                unusedBytes: 0,
              },
            };
          if (input.kind === "checkBackup" || input.kind === "backup")
            return {
              issues: [
                {
                  title: "Foto perdida",
                  file: "images/img-11111111.png",
                  history: true,
                },
              ],
            };
          if (input.kind === "partialBackup") return true;
          if (input.kind === "storeImage") {
            const url = input.url!;
            const hash = await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(url),
            );
            const name =
              "images/img-" +
              Array.from(new Uint8Array(hash), (n) =>
                n.toString(16).padStart(2, "0"),
              )
                .join("")
                .slice(0, 8) +
              ".png";
            sessionStorage.setItem(name, url);
            return name;
          }
          if (input.kind === "clipboardImage") return null;
          if (input.kind === "autoBackup")
            return {
              saved: new Date().toISOString(),
              directory: "/teste/backups",
            };
          if (input.kind === "import")
            return [
              { name: "a", text: "# Primeira\n\nTeste de impressão" },
              { name: "Segunda", text: "Segunda nota" },
            ];
          if (input.kind === "checkUpdate") {
            const mock = sessionStorage.getItem("mockUpdate");
            if (mock) return JSON.parse(mock);
            return {
              available: false,
              currentVersion: "0.1.0",
              canAutoInstall: true,
              releasesUrl: "https://github.com/railton/noteca/releases/latest",
            };
          }
          if (input.kind === "installUpdate") return { installed: true };
          if (input.kind === "openReleases") return true;
          const a = input.action!;
          const date = new Date().toISOString();
          switch (a.op) {
            case "load": {
              const counts = new Map<string, number>();
              for (const n of notes) {
                if (n.deletedAt) continue;
                for (const tag of (n.tags as string[] | undefined) ?? []) {
                  counts.set(tag, (counts.get(tag) ?? 0) + 1);
                }
              }
              return {
                notes: notes.map((n) => ({
                  id: n.id,
                  projectId: n.projectId,
                  title: n.title,
                  preview: String(n.bodyMarkdown ?? "")
                    .replace(/data:image\/[^)\s]+/gi, "")
                    .slice(0, 280),
                  createdAt: n.createdAt ?? n.updatedAt,
                  updatedAt: n.updatedAt,
                  revision: n.revision,
                  favorite: !!n.favorite,
                  archivedAt: n.archivedAt ?? null,
                  deletedAt: n.deletedAt ?? null,
                  tags: (n.tags as string[] | undefined) ?? [],
                })),
                projects: structuredClone(projects),
                tags: Array.from(counts.entries()).map(([name, count]) => ({
                  name,
                  count,
                })),
                preferences: structuredClone(preferences),
              };
            }
            case "importNotes": {
              const batch = a.notes as { title: string; body: string }[];
              const first = "batch" + notes.length;
              for (const item of batch)
                notes.push({
                  id: "batch" + notes.length,
                  projectId: a.project,
                  title: item.title,
                  bodyMarkdown: item.body,
                  revision: 0,
                  createdAt: date,
                  updatedAt: date,
                });
              persist();
              return first;
            }
            case "note": {
              const found = notes.find((n) => n.id === a.id);
              if (!found) throw Error("Nota não encontrada");
              return structuredClone(found);
            }
            case "preferences":
              Object.assign(preferences, a.value);
              persist();
              return null;
            case "project": {
              const pid = projects.length ? "p" + projects.length : "p";
              projects.push({ id: pid, name: a.name });
              persist();
              return pid;
            }
            case "create": {
              const nid = notes.length ? "n" + notes.length : "n";
              notes.push({
                id: nid,
                projectId: a.project,
                title: a.title,
                bodyMarkdown: a.body,
                revision: 0,
                favorite: false,
                archivedAt: null,
                deletedAt: null,
                tags: [],
                createdAt: date,
                updatedAt: date,
              });
              persist();
              return nid;
            }
            case "move": {
              notes.find((n) => n.id === a.id)!.projectId = a.project;
              persist();
              return null;
            }
            case "batch": {
              for (const change of a.changes as Row[]) {
                const target = notes.find((n) => n.id === change.id)!;
                if (change.to) target.projectId = change.to;
                target.deletedAt = change.to ? null : date;
              }
              persist();
              return null;
            }
            case "favorite": {
              const target = notes.find((n) => n.id === a.id);
              if (target) target.favorite = !!a.favorite;
              persist();
              return null;
            }
            case "archive": {
              const target = notes.find((n) => n.id === a.id);
              if (target) target.archivedAt = a.archived ? date : null;
              persist();
              return null;
            }
            case "trashNote": {
              const target = notes.find((n) => n.id === a.id);
              if (target) target.deletedAt = date;
              persist();
              return null;
            }
            case "restoreNote": {
              const target = notes.find((n) => n.id === a.id);
              if (target) target.deletedAt = null;
              persist();
              return null;
            }
            case "emptyTrash": {
              for (let i = notes.length - 1; i >= 0; i--) {
                if (notes[i].deletedAt) notes.splice(i, 1);
              }
              persist();
              return null;
            }
            case "setTags": {
              const target = notes.find((n) => n.id === a.id);
              const next = ((a.tags as string[]) ?? []).filter(Boolean);
              if (target) target.tags = next;
              persist();
              return next;
            }
            case "listVersions":
              return versions
                .filter((v) => v.noteId === a.id)
                .map((v) => ({
                  id: v.id,
                  noteId: v.noteId,
                  title: v.title,
                  preview: String(v.bodyMarkdown ?? "").slice(0, 280),
                  createdAt: v.createdAt,
                }));
            case "getVersion":
              return structuredClone(versions.find((v) => v.id === a.id));
            case "restoreVersion": {
              const target = notes.find((n) => n.id === a.noteId)!;
              const ver = versions.find((v) => v.id === a.versionId)!;
              versions.unshift({
                id: "v-" + versions.length,
                noteId: target.id,
                title: target.title,
                bodyMarkdown: target.bodyMarkdown,
                createdAt: date,
              });
              Object.assign(target, {
                title: ver.title,
                bodyMarkdown: ver.bodyMarkdown,
                updatedAt: date,
                revision: Number(target.revision) + 1,
              });
              persist();
              return structuredClone(target);
            }
            case "renameNote": {
              const target = notes.find((n) => n.id === a.id);
              if (!target) throw Error("Nota não encontrada");
              Object.assign(target, {
                title: a.title,
                updatedAt: date,
                revision: Number(a.revision) + 1,
              });
              persist();
              return date;
            }
            case "write": {
              const target = notes.find((n) => n.id === a.id)!;
              if (!a.draft) {
                if (target.bodyMarkdown && target.bodyMarkdown !== a.body) {
                  versions.unshift({
                    id: "v-" + versions.length,
                    noteId: target.id,
                    title: target.title,
                    bodyMarkdown: target.bodyMarkdown,
                    createdAt: date,
                  });
                }
                Object.assign(target, {
                  title: a.title,
                  bodyMarkdown: a.body,
                  updatedAt: date,
                  revision: Number(a.revision) + 1,
                });
                persist();
              }
              return date;
            }
            case "search":
              return notes.map((n) => ({ id: n.id, snippet: n.bodyMarkdown }));
            default:
              throw Error("Operação inesperada");
          }
        },
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Criar projeto" }).last().click();
  await page.getByLabel("Nome do projeto").fill("Projeto Noteca");
  await page.getByText("Criar", { exact: true }).click();
  await page.getByText("Nova nota").click();
  await expect(page.getByLabel("Título da nota")).toBeVisible();
});
test("projeto, edição, alternância, busca e temas", async ({ page }, info) => {
  await page.getByLabel("Título da nota").fill("Planejamento");
  await page.locator(".tiptap").fill("Objetivos");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("Objetivos");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.getByText("Salvo localmente")).toBeVisible();
  await page.keyboard.press("Control+k");
  await page
    .getByRole("combobox", { name: "Buscar notas ou conteúdo" })
    .fill("Objetivos");
  await page.getByRole("option", { name: /Planejamento/ }).click();
  for (const theme of ["light", "dark"]) {
    await page.getByRole("button", { name: "Configurações" }).click();
    const combo = page.getByRole("combobox", { name: "Tema" });
    await combo.click();
    await page
      .getByRole("option", { name: theme === "light" ? "Claro" : "Escuro" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await combo.press("Enter");
    await combo.press("ArrowDown");
    await combo.press("Escape");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(combo).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.getByRole("button", { name: "Fechar" }).click();
    for (const [width, height] of [
      [1440, 900],
      [1672, 941],
      [1024, 768],
      [800, 700],
      [680, 700],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator(".tiptap")).toContainText("Objetivos");
      expect(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      ).toBeTruthy();
      await page.screenshot({
        path: info.outputPath(theme + "-" + width + ".png"),
      });
    }
  }
});

test("tabela visual com dimensões personalizadas, edição e salvamento", async ({
  page,
}) => {
  const tableButton = page.getByRole("button", { name: "Tabela", exact: true });
  const editor = page.locator(".tiptap");
  await tableButton.click();
  const dialog = page.getByRole("dialog", { name: "Inserir tabela" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(editor.locator("table")).toHaveCount(0);
  await tableButton.click();
  await dialog.getByLabel("Linhas").fill("4");
  await dialog.getByLabel("Colunas").fill("3");
  await dialog.getByRole("button", { name: "Inserir tabela" }).click();
  await expect(editor.locator("tr")).toHaveCount(4);
  await expect(editor.locator("th")).toHaveCount(3);
  await expect(editor.locator("td")).toHaveCount(9);
  await editor.locator("th").first().click();
  await page.keyboard.type("Nome ");
  await expect(page.getByText("Salvo localmente")).toBeVisible();
  await page.keyboard.type("completo");
  await page.keyboard.press("Tab");
  await page.keyboard.insertText("Área | região");
  await editor.locator("td").first().click();
  await page.keyboard.insertText("João");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("Silva");
  await expect(editor.locator("td").first()).toContainText("Silva");
  await expect(editor.locator("td").first().locator("br")).toHaveCount(1);
  const cell = editor.locator("td").nth(1);
  await cell.click();
  await editor.evaluate((element) => {
    const data = new DataTransfer();
    data.setData("text/plain", "Norte | Sul\r\n\r\nCentro");
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(cell.locator("br")).toHaveCount(2);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("Salvo localmente")).toBeVisible();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("Nome completo");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(editor.locator("th").nth(1)).toHaveText("Área | região");
  await expect(editor.locator("td").first().locator("br")).toHaveCount(1);
  await page.reload();
  await expect(editor.locator("tr")).toHaveCount(4);
  await expect(editor.locator("td").first()).toContainText("João");
  await expect(cell.locator("br")).toHaveCount(2);
  await expect(cell).toContainText("Norte | Sul");
  await expect(cell).toContainText("Centro");
});

test("menu compacto, desfazer e refazer tabela", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.getByLabel("Mais ferramentas").click();
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  await page.getByRole("button", { name: "Inserir tabela" }).click();
  const table = page.locator(".tiptap table");
  await expect(table).toHaveCount(1);
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(table).toHaveCount(0);
  await page.getByRole("button", { name: "Refazer" }).click();
  await expect(table).toHaveCount(1);
});

test("colar imagem capturada no editor visual, alternar modo e persistir", async ({
  page,
}) => {
  const editor = page.locator(".tiptap");
  await editor.click();
  await editor.evaluate((el) => {
    const bytes = Uint8Array.from(
      atob(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      ),
      (c) => c.charCodeAt(0),
    );
    const file = new File([bytes], "image.png", { type: "image/png" });
    const dt = new DataTransfer();
    dt.items.add(file);
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      }),
    );
  });
  const img = editor.locator("img[src]");
  await expect(img).toBeVisible();
  await img.dblclick();
  await expect(
    page.getByRole("dialog", { name: "Ampliar imagem" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await img.click();
  await page.getByRole("button", { name: "50%", exact: true }).click();
  await expect(img).toHaveAttribute("width", "50%");
  await img.click();
  const bounds = (await img.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width - 5, bounds.y + 10);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.74, bounds.y + 10, {
    steps: 8,
  });
  await page.mouse.up();
  await expect(img).toHaveAttribute("width", "37%");
  expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("Salvo localmente")).toBeVisible();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText(
    "![Imagem colada](images/",
  );
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(img).toBeVisible();
  await page.reload();
  await expect(editor.locator("img[src]")).toHaveAttribute("width", "37%");
  await page.evaluate(() => {
    for (const k of Object.keys(sessionStorage))
      if (k.startsWith("images/")) sessionStorage.removeItem(k);
  });
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Imagem ausente");
  await page.keyboard.press("Control+Shift+m");
  await expect(page.locator(".cm-content")).toContainText(
    /images\/img-[0-9a-f]{8}\.png/,
  );
});

test("detecta idioma em inglês do SO e permite alternar nas configurações", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const preferences: Record<string, unknown> = JSON.parse(
      sessionStorage.getItem("preferences") ?? "{}",
    );
    Object.assign(window, {
      __TAURI_INTERNALS__: {
        invoke: async (
          _: string,
          {
            input,
          }: { input: { kind?: string; action?: Record<string, unknown> } },
        ) => {
          if (input.kind === "clipboardImage") return null;
          if (input.kind === "checkUpdate") {
            const mock = sessionStorage.getItem("mockUpdate");
            if (mock) return JSON.parse(mock);
            return {
              available: false,
              currentVersion: "0.1.0",
              canAutoInstall: true,
              releasesUrl: "https://github.com/railton/noteca/releases/latest",
            };
          }
          if (input.kind === "installUpdate") return { installed: true };
          if (input.kind === "openReleases") return true;
          const a = input.action!;
          if (a.op === "load") {
            return {
              notes: [],
              projects: [],
              preferences: structuredClone(preferences),
            };
          }
          if (a.op === "preferences") {
            Object.assign(preferences, a.value);
            sessionStorage.setItem("preferences", JSON.stringify(preferences));
            return null;
          }
          return null;
        },
      },
    });
  });
  try {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("combobox", { name: "Language" }).click();
    await page.getByRole("option", { name: "Português (Brasil)" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(
      page.getByRole("heading", { name: "Configurações" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Fechar" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByRole("heading", { name: "Projetos" })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("recursos opcionais: favoritos, tags, histórico, lixeira e ocultar recursos nas configurações", async ({
  page,
}) => {
  await page.locator(".tiptap").fill("Primeira versão");
  await expect(
    page.locator("section").getByText("Primeira versão"),
  ).toBeVisible();
  await page.locator(".tiptap").fill("Segunda versão");
  await expect(
    page.locator("section").getByText("Segunda versão"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Favoritar" }).click();
  await page.getByRole("button", { name: "Adicionar tag" }).click();
  await page.getByRole("textbox", { name: "Adicionar tag" }).fill("estudo");
  await page.getByRole("textbox", { name: "Adicionar tag" }).press("Enter");
  await expect(page.getByRole("button", { name: "estudo 1" })).toBeVisible();

  await page.getByRole("button", { name: "Histórico" }).click();
  await page.getByRole("dialog").getByRole("option").first().click();
  await page.getByRole("button", { name: "Restaurar esta versão" }).click();
  await expect(page.locator(".tiptap")).toContainText("Primeira versão");

  await page.getByRole("button", { name: /Ações da nota/ }).click();
  await page.getByRole("button", { name: "Mover para lixeira" }).click();
  await page.getByRole("button", { name: /Lixeira/ }).click();
  await expect(page.getByText(/Esta nota está na lixeira/)).toBeVisible();
  await page.getByRole("button", { name: "Restaurar nota" }).click();
  await expect(
    page.getByRole("status").getByRole("button", { name: "Desfazer" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Configurações" }).click();
  for (const label of [
    "Favoritos",
    "Tags",
    "Recentes",
    "Arquivo",
    "Lixeira",
    "Histórico de versões",
  ]) {
    await page.getByRole("switch", { name: label }).click();
  }
  await page.getByRole("button", { name: "Fechar" }).click();

  await expect(page.getByRole("button", { name: /Favoritos/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Recentes/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Arquivo/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Lixeira/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Histórico" })).toHaveCount(0);
  const addTag = page.getByRole("button", { name: "Adicionar tag" });
  await expect(addTag).toHaveCount(0);
});

test("auto-updater: notificação discreta, diálogo de atualização e toggle em Configurações", async ({
  page,
}) => {
  await page.evaluate(() => {
    sessionStorage.setItem(
      "mockUpdate",
      JSON.stringify({
        available: true,
        currentVersion: "0.1.0",
        version: "0.2.0",
        body: "Melhorias de estabilidade",
        canAutoInstall: true,
        releasesUrl: "https://github.com/railton/noteca/releases/latest",
      }),
    );
  });
  await page.reload();

  const updateBtn = page.getByRole("button", { name: "Atualizar v0.2.0" });
  await expect(updateBtn).toBeVisible();
  await updateBtn.click();

  await expect(
    page.getByRole("heading", { name: "Atualização disponível" }),
  ).toBeVisible();
  await expect(page.getByText("v0.1.0 → v0.2.0")).toBeVisible();
  await expect(page.getByText("Melhorias de estabilidade")).toBeVisible();
  await page.getByRole("button", { name: "Depois" }).click();
  await expect(updateBtn).toHaveCount(0);

  await page.getByRole("button", { name: "Configurações" }).click();
  const autoCheck = page.getByRole("switch", {
    name: "Verificar atualizações automaticamente ao abrir",
  });
  await expect(autoCheck).toBeChecked();
  await autoCheck.click();
  await expect(autoCheck).not.toBeChecked();
  await page.getByRole("button", { name: "Fechar" }).click();
});

async function seedPanels(page: import("@playwright/test").Page) {
  await page.evaluate(() => {
    const projectNames = ["Produto", "Pessoal", "Estudos", "Trabalho"];
    const projects = projectNames.map((name, i) => ({
      name,
      id: i ? String(i) : "p",
    }));
    const bodies = [
      [
        "Planejamento da semana",
        "Pontos para a reunião de **produto**.\n\n## Prioridades\n\n- [x] Revisar as notas da reunião\n- [ ] Organizar a próxima entrega\n- [ ] Validar os instaladores\n\n## Cronograma\n\n| Dia | Atividade | Responsável |\n| --- | --- | --- |\n| Segunda | Planejamento | Equipe |\n| Quarta | Revisão | Design |\n| Sexta | Entrega | Produto |",
      ],
      ["Reunião de design", "Ajustes na hierarquia dos painéis e na leitura"],
      ["Referências de pesquisa", "Entrevistas e notas do último ciclo"],
      ["Checklist de publicação", "Conferir a versão e as assinaturas"],
    ];
    const notes = bodies.map(([title, bodyMarkdown], i) => ({
      id: i ? String(i) : "n",
      projectId: "p",
      title,
      bodyMarkdown,
      revision: 0,
      updatedAt: new Date(Date.now() - i * 86400000).toISOString(),
    }));
    sessionStorage.setItem("notes", JSON.stringify(notes));
    sessionStorage.setItem("projects", JSON.stringify(projects));
    sessionStorage.setItem(
      "preferences",
      JSON.stringify({ lastProjectId: "p", lastNoteId: "n" }),
    );
  });
}
test("painéis com conteúdo, ferramentas e rodapé nos dois temas", async ({
  page,
}, info) => {
  await seedPanels(page);
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.locator(".tiptap tr")).toHaveCount(4);
    for (const width of [1440, 1024, 800, 680, 420]) {
      await page.setViewportSize({ width, height: 900 });
      for (const bar of [
        page.locator("footer"),
        page.getByRole("group", { name: "Formatação" }),
      ]) {
        await expect(bar).toBeVisible();
        await expect
          .poll(() =>
            bar.evaluate(
              (el, min) =>
                el.clientWidth >= min && el.scrollWidth <= el.clientWidth,
              // v3: barras recuadas dentro do painel do editor (moldura,
              // borda e recuo interno); nas larguras medidas aqui o painel em
              // si mantém 480 px.
              width < 720 ? width - 48 : 440,
            ),
          )
          .toBe(true);
      }
      if (width === 1440 || width === 420)
        await page.screenshot({
          path: info.outputPath("layout-" + theme + "-" + width + ".png"),
        });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
});

test("localiza, substitui e desfaz nos modos Visual e Markdown", async ({
  page,
}) => {
  const visual = page.locator(".tiptap");
  await visual.fill("Café e café");
  await page.keyboard.press("Control+f");
  const field = page.getByRole("textbox", { name: "Localizar na nota" });
  await field.fill("café");
  await expect(page.getByText("1/2", { exact: true })).toBeVisible();
  await expect(visual.locator("[data-note-selection]")).toHaveText("Café");
  await field.press("Enter");
  await expect(page.getByText("2/2", { exact: true })).toBeVisible();
  await page.keyboard.press("Control+h");
  await page.getByPlaceholder("Substituir por").fill("chá");
  await page.getByRole("button", { name: "Substituir tudo" }).click();
  await expect(visual).toHaveText("chá e chá");
  await field.press("Escape");
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(visual).toHaveText("Café e café");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+h");
  await field.fill("café");
  await page.getByPlaceholder("Substituir por").fill("água");
  await page.getByRole("button", { name: "Substituir", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("água e café");
  await field.press("Escape");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(visual).toHaveText("água e café");
});
test("menu contextual da célula insere coluna e confirma exclusão", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  await page.getByRole("button", { name: "Inserir tabela" }).click();
  const cell = page.locator(".tiptap td").first();
  await cell.click({ button: "right" });
  await page.getByRole("button", { name: "Inserir coluna à esquerda" }).click();
  await expect(page.locator(".tiptap th")).toHaveCount(3);
  await cell.click({ button: "right" });
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Excluir coluna" }).click();
  await expect(page.locator(".tiptap th")).toHaveCount(3);
  await cell.click({ button: "right" });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir coluna" }).click();
  await expect(page.locator(".tiptap th")).toHaveCount(2);
});
test("duplica e persiste tipografia e verificação ortográfica", async ({
  page,
}) => {
  await page.getByLabel("Título da nota").fill("Plano");
  await page.locator(".tiptap").fill("Texto de referência");
  await page.getByRole("button", { name: /Ações da nota/ }).click();
  await page.getByRole("button", { name: "Duplicar nota" }).click();
  await expect(page.getByLabel("Título da nota")).toHaveValue("Cópia de Plano");
  await expect(page.locator(".tiptap")).toHaveText("Texto de referência");
  await page.getByRole("button", { name: "Configurações" }).click();
  await page.getByRole("combobox", { name: "Fonte do editor visual" }).click();
  await page.getByRole("option", { name: "Serifada" }).click();
  await page.getByRole("combobox", { name: "Tamanho do texto" }).click();
  await page.getByRole("option", { name: "19 px" }).click();
  await page.getByLabel(/Verificação ortográfica/).check();
  await page.getByRole("button", { name: "Fechar" }).click();
  await page.reload();
  await expect(page.locator(".tiptap")).toHaveCSS("font-size", "19px");
  await expect(page.locator(".tiptap")).toHaveAttribute("spellcheck", "true");
});

test("importa o lote, imprime apenas a nota e configura o backup", async ({
  page,
}, info) => {
  await page.getByRole("button", { name: "Importar Markdown" }).click();
  await expect(page.getByLabel("Título da nota")).toHaveValue("Primeira");
  await expect(page.getByText("Segunda", { exact: true })).toBeVisible();
  await page.evaluate(() => {
    window.print = () => {};
  });
  await page.keyboard.press("Control+p");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("body > article")).toContainText(
    "Teste de impressão",
  );
  await expect(page.locator("#root")).toBeHidden();
  const pdf = await page.pdf({ path: info.outputPath("nota.pdf") });
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  await page.emulateMedia({ media: "screen" });
  await page.getByRole("button", { name: "Configurações" }).click();
  await page.getByRole("combobox", { name: "Backup automático local" }).click();
  await page.getByRole("option", { name: "A cada 6 horas" }).click();
  await expect(page.getByText(/Última cópia automática/)).toContainText(
    "/teste/backups",
  );
  await page.screenshot({ path: info.outputPath("settings.png") });
});

test("reordena projetos por teclado e arraste", async ({ page }) => {
  await page.getByRole("button", { name: "Criar projeto" }).first().click();
  await page.getByLabel("Nome do projeto").fill("Trabalho");
  await page.getByText("Criar", { exact: true }).click();
  const group = page.locator("section").first();
  const row = group.getByRole("button", { name: /^Trabalho/ });
  const other = group.getByRole("button", { name: /^Projeto Noteca/ });
  await row.press("Alt+ArrowUp");
  await page.reload();
  await expect(group.locator('[draggable="true"]').first()).toContainText(
    "Trabalho",
  );
  await row.dragTo(other);
  await expect(group.locator('[draggable="true"]').first()).toContainText(
    "Projeto Noteca",
  );
});

test("cola planilha, arrasta coluna e mantém a largura entre modos", async ({
  page,
}) => {
  const editor = page.locator(".tiptap");
  await editor.click();
  await editor.evaluate((el) => {
    const data = new DataTransfer();
    data.setData("text/plain", "Cidade\tUF\r\nManaus\tAM\r\n");
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  });
  const cell = editor.locator("th").first();
  await expect(cell).toHaveText("Cidade");
  const box = (await cell.boundingBox())!;
  const x = box.x + box.width - 2,
    y = box.y + 12;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 80, y, { steps: 10 });
  await page.mouse.up();
  await expect(editor.locator("col").first()).toHaveAttribute(
    "style",
    /width: \d+px/,
  );
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("noteca-columns:");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(editor.locator("td").first()).toHaveText("Manaus");
  expect((await cell.boundingBox())!.width).toBeLessThan(box.width - 45);
});
test("código aceita indentação, linguagem e saída pelo teclado", async ({
  page,
}) => {
  const editor = page.locator(".tiptap");
  await editor.click();
  await page
    .getByRole("button", { name: "Bloco de código", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Linguagem do código" }).click();
  await page.getByRole("option", { name: "rust" }).click();
  await editor.locator("pre").click();
  await page.keyboard.press("Tab");
  await page.keyboard.insertText("let x = 1;");
  await page.keyboard.press("Control+Enter");
  await page.keyboard.insertText("Depois");
  await expect(editor.locator("pre + p")).toHaveText("Depois");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("rust");
  await expect(page.locator(".cm-content")).toContainText("  let x = 1;");
});
test("recupera seleção e rolagem da nota visual", async ({ page }) => {
  const editor = page.locator(".tiptap");
  await page.getByLabel("Título da nota").fill("Leitura");
  await editor.click();
  await editor.evaluate((el) => {
    const data = new DataTransfer();
    data.setData(
      "text/plain",
      Array.from({ length: 150 }, (_, i) => "Linha " + i).join("\n"),
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  });
  await editor.getByText("Linha 85", { exact: true }).click();
  await page.keyboard.press("Home");
  const top = await editor.evaluate((el) => el.parentElement!.scrollTop);
  expect(top).toBeGreaterThan(500);
  await page.getByText("Nova nota").click();
  await page.getByText("Leitura", { exact: true }).first().click();
  await expect(editor).toContainText("Linha 85");
  await expect
    .poll(() => editor.evaluate((el) => el.parentElement!.scrollTop))
    .toBeGreaterThan(top - 60);
  await page.getByRole("button", { name: "Negrito", exact: true }).click();
  await expect(editor).toBeFocused();
  await page.keyboard.insertText("Retomada ");
  await expect(editor.getByText("Linha 85", { exact: false })).toContainText(
    "Retomada Linha 85",
  );
  await page.keyboard.press("Control+Shift+f");
  await expect(page.getByText("Nova nota")).toHaveCount(0);
});
test("retoma o cursor e a rolagem no Markdown", async ({ page }) => {
  await page.getByLabel("Título da nota").fill("Fonte");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const editor = page.locator(".cm-content");
  await editor.click();
  await page.keyboard.insertText(
    Array.from({ length: 200 }, (_, i) => "Item " + i).join("\n"),
  );
  await page.keyboard.press("Home");
  await expect(editor.getByText("Item 199", { exact: true })).toBeVisible();
  await page.getByText("Nova nota").click();
  await page.getByText("Fonte", { exact: true }).first().click();
  await expect(editor.getByText("Item 199", { exact: true })).toBeInViewport();
  await editor.focus();
  await page.keyboard.insertText("Fim ");
  await expect(editor).toContainText("Fim Item 199");
});
test("seleção múltipla, arraste e desfazer nos dois temas", async ({
  page,
}, info) => {
  await seedPanels(page);
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page
      .locator("strong")
      .filter({ hasText: "Planejamento da semana" })
      .first()
      .click();
    await expect(page.locator(".tiptap tr")).toHaveCount(4);
    const firstRow = page
      .locator('button[draggable="true"]')
      .filter({ hasText: "Planejamento da semana" });
    const target = page.getByRole("button", { name: /^Trabalho 0/ });
    const singleFrom = (await firstRow.boundingBox())!;
    const to = (await target.boundingBox())!;
    await page.mouse.move(singleFrom.x + 80, singleFrom.y + 22);
    await page.mouse.down();
    await page.mouse.move(to.x + 15, to.y + 8, { steps: 14 });
    await page.mouse.move(to.x + 20, to.y + 8);
    await expect(page.locator('[data-drop="true"]')).toContainText("Trabalho");
    await page.screenshot({
      path: info.outputPath("arraste-" + theme + ".png"),
    });
    await page.mouse.up();
    await expect(page.getByText("1 nota movida para Trabalho")).toBeVisible();
    await page
      .getByRole("status")
      .getByRole("button", { name: "Desfazer" })
      .click();
    await expect(page.getByText("4 notas", { exact: true })).toBeVisible();
    await page
      .locator("strong")
      .filter({ hasText: "Planejamento da semana" })
      .first()
      .click();
    await page
      .getByText("Reunião de design", { exact: true })
      .click({ modifiers: ["Control"] });
    await page
      .getByText("Checklist de publicação", { exact: true })
      .click({ modifiers: ["Control"] });
    await expect(page.getByText("3 selecionadas")).toBeVisible();
    const row = page.locator('[data-chosen="true"] button:first-child').first();
    const from = (await row.boundingBox())!;
    await page.mouse.move(from.x + 80, from.y + 22);
    await page.mouse.down();
    await page.mouse.move(to.x + 15, to.y + 8, { steps: 14 });
    await page.mouse.move(to.x + 20, to.y + 8);
    await expect(page.locator('[data-drop="true"]')).toContainText("Trabalho");
    await page.screenshot({
      path: info.outputPath("selecao-" + theme + ".png"),
    });
    await page.mouse.up();
    await expect(page.getByText("3 notas movidas para Trabalho")).toBeVisible();
    await expect(
      page.locator("h2").filter({ hasText: "Produto" }),
    ).toBeVisible();
    await page
      .getByRole("status")
      .getByRole("button", { name: "Desfazer" })
      .click();
    await expect(page.getByText("4 notas", { exact: true })).toBeVisible();
  }
});

test("Shift seleciona intervalo, Esc cancela e a lixeira em lote permite desfazer", async ({
  page,
}) => {
  await seedPanels(page);
  await page.reload();
  const end = page.getByText("Referências de pesquisa", { exact: true });
  await end.click({ modifiers: ["Shift"] });
  await expect(page.getByText("3 selecionadas")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Nova nota")).toBeVisible();
  await end.click({ modifiers: ["Shift"] });
  const trash = page.getByRole("button", { name: "Mover para lixeira" });
  page.once("dialog", (d) => d.dismiss());
  await trash.click();
  await expect(page.locator('[data-chosen="true"]')).toHaveCount(3);
  page.once("dialog", (d) => d.accept());
  await trash.click();
  await expect(page.getByText("3 notas na lixeira")).toBeVisible();
  await page
    .getByRole("status")
    .getByRole("button", { name: "Desfazer" })
    .click();
  await expect(page.getByText("4 notas", { exact: true })).toBeVisible();
});

test("arrasta nota com alteração pendente e mantém edição após recarregar", async ({
  page,
}) => {
  await seedPanels(page);
  await page.reload();
  const editor = page.locator(".tiptap");
  await editor
    .locator("p")
    .first()
    .click({ position: { x: 2, y: 4 } });
  await page.keyboard.press("Control+Home");
  await page.keyboard.insertText("Pendente ");
  const first = page
    .locator("strong")
    .filter({ hasText: "Planejamento da semana" })
    .first();
  await first.dragTo(page.getByRole("button", { name: /^Produto 4/ }));
  await expect(page.getByText("4 notas", { exact: true })).toBeVisible();
  await first.dragTo(page.getByRole("button", { name: /^Trabalho 0/ }));
  await expect(page.getByText("1 nota movida para Trabalho")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /^Trabalho 1/ }).click();
  await expect(editor).toContainText("Pendente");
});

test("alternância repetida preserva tabela, imagem e edições sem travar", async ({
  page,
}, info) => {
  test.setTimeout(100000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await seedPanels(page);
  await page.reload();
  const visual = page.locator(".tiptap"),
    md = page.locator(".cm-content");
  await visual
    .locator("p")
    .first()
    .click({ position: { x: 2, y: 4 } });
  await page.keyboard.press("Control+Home");
  await page.keyboard.insertText("Edição rápida ");
  const start = Date.now();
  const cdp = await page.context().newCDPSession(page);
  const memory = [];
  for (let i = 0; i < 50; i++) {
    if (i === 10 || i === 49) {
      await cdp.send("HeapProfiler.collectGarbage");
      memory.push({
        i,
        ...(await cdp.send("Runtime.getHeapUsage")),
        ...(await cdp.send("Memory.getDOMCounters")),
      });
    }
    await page.keyboard.press("Control+Shift+m");
    await expect(md).toHaveCount(1);
    await expect(visual).toHaveCount(0);
    await expect(md).toContainText("Edição rápida");
    if (i === 0) {
      await md.click();
      await page.keyboard.press("Control+End");
      await page.keyboard.insertText("\n\nNova linha ");
      await md.evaluate((el) => {
        const canvas = document.createElement("canvas");
        canvas.width = 1920;
        canvas.height = 1080;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#6545cc";
        ctx.fillRect(0, 0, 1920, 1080);
        const raw = atob(canvas.toDataURL().split(",")[1]);
        const clip = new DataTransfer();
        for (let j = 0; j < 20; j++)
          clip.items.add(
            new File(
              [Uint8Array.from(raw, (c) => c.charCodeAt(0))],
              "foto.png",
              {
                type: "image/png",
              },
            ),
          );
        el.dispatchEvent(
          new ClipboardEvent("paste", {
            bubbles: true,
            cancelable: true,
            clipboardData: clip,
          }),
        );
      });
    }
    await page.keyboard.press("Control+Shift+m");
    await expect(visual.locator("tr")).toHaveCount(4);
    await expect(visual.locator("img[src]")).toHaveCount(20);
    await expect(md).toHaveCount(0);
    await expect(visual).toContainText("Nova linha");
  }
  console.log("Memória", JSON.stringify(memory));
  await info.attach("100 trocas", {
    body: String(Date.now() - start) + " ms com asserções",
    contentType: "text/plain",
  });
  await visual
    .locator("p")
    .first()
    .click({ position: { x: 2, y: 4 } });
  await page.keyboard.press("Control+Home");
  await page.keyboard.insertText("Final ");
  await expect(page.getByText("Salvo localmente")).toBeVisible();
  await page.reload();
  await expect(visual).toContainText("Final Edição rápida");
  await expect(visual.locator("img[src]")).toHaveCount(20);
  await expect(visual.locator("tr")).toHaveCount(4);
  expect(errors).toEqual([]);
});

test("Markdown incompatível preserva a fonte após tentativas rápidas e permite correção", async ({
  page,
}) => {
  const md = page.locator(".cm-content");
  await page.keyboard.press("Control+Shift+m");
  await md.click();
  await page.keyboard.insertText("Texto\n\n<iframe>não executar</iframe>");
  for (let i = 0; i < 8; i++) await page.keyboard.press("Control+Shift+m");
  await expect(page.getByText(/Conteúdo incompatível/)).toBeVisible();
  await expect(md).toContainText("<iframe>");
  await expect(page.locator("iframe")).toHaveCount(0);
  await md.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText("**Corrigido**");
  await page.keyboard.press("Control+Shift+m");
  await expect(page.locator(".tiptap strong")).toHaveText("Corrigido");
});

test("arraste direto de uma nota fechada não interrompe a edição atual", async ({
  page,
}) => {
  await seedPanels(page);
  await page.reload();
  const editor = page.locator(".tiptap");
  await editor
    .locator("p")
    .first()
    .click({ position: { x: 2, y: 4 } });
  await page.keyboard.press("Control+Home");
  await page.keyboard.insertText("Continuar");
  await page
    .getByText("Reunião de design", { exact: true })
    .dragTo(page.getByRole("button", { name: /^Trabalho 0/ }));
  await expect(page.getByText("1 nota movida para Trabalho")).toBeVisible();
  await expect(page.getByText("Nova nota")).toBeVisible();
  await expect(page.getByLabel("Título da nota")).toHaveValue(
    "Planejamento da semana",
  );
  await expect(editor).toBeFocused();
  await page.keyboard.insertText(" aqui ");
  await expect(editor).toContainText("Continuar aqui Pontos");
  await expect(page.getByText("Salvo localmente")).toBeVisible();
  await page.reload();
  await expect(editor).toContainText("Continuar aqui Pontos");
  await expect(page.getByRole("button", { name: /^Trabalho 1/ })).toBeVisible();
});

test("sequência rápida de atalhos durante carregamento do Markdown mantém um único editor", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const editor = page.locator(".tiptap");
  await editor.fill("Texto antes das trocas");
  for (let i = 0; i < 30; i++) await page.keyboard.press("Control+Shift+m");
  await expect(editor).toHaveCount(1);
  await expect(page.locator(".cm-editor")).toHaveCount(0);
  await expect(editor).toContainText("Texto antes das trocas");
  await expect(page.getByText("Salvo localmente")).toBeVisible();
  await page.reload();
  await expect(editor).toContainText("Texto antes das trocas");
  expect(errors).toEqual([]);
});

test("arrastar várias imagens nos dois modos preserva ordem, arquivos e texto", async ({
  page,
}) => {
  const visual = page.locator(".tiptap"),
    md = page.locator(".cm-content");
  await visual.click();
  await page.keyboard.insertText("Conteúdo mantido");
  for (const [selector, prefix] of [
    [".tiptap", "visual"],
    [".cm-content", "codigo"],
  ]) {
    await page.locator(selector).evaluate((el, prefix) => {
      const dt = new DataTransfer();
      const canvas = document.createElement("canvas");
      for (const i of [1, 2]) {
        canvas.getContext("2d")!.fillRect(i, i, i, i);
        const bytes = Uint8Array.from(
          atob(canvas.toDataURL().split(",")[1]),
          (c) => c.charCodeAt(0),
        );
        dt.items.add(
          new File([bytes], prefix + i + ".png", {
            type: i === 1 ? "" : "image/png",
          }),
        );
      }
      dt.setData("text/uri-list", "file:///tmp/arquivo.png");
      const r = el.getBoundingClientRect();
      for (const type of ["dragover", "drop"]) {
        const event = new DragEvent(type, {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
          clientX: r.left + 2,
          clientY: r.top + 2,
        });
        if (el.dispatchEvent(event)) throw Error(type);
      }
    }, prefix);
    await page.keyboard.press("Control+Shift+m");
    if (prefix === "visual") {
      await expect(md).toContainText(/visual1.*visual2/);
      await expect(md).not.toContainText(/file:|base64/);
    }
  }
  await expect(visual.locator("img[src]")).toHaveCount(4);
  await expect(visual).toContainText("Conteúdo mantido");
  await expect(page.getByText("Salvo localmente")).toBeVisible();
  await page.reload();
  await expect(visual.locator("img[src]")).toHaveCount(4);
  await page.keyboard.press("Control+Shift+m");
  await expect(md).toContainText(/codigo1.*codigo2/);
});
test("verificação explica a falha antes do backup parcial", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Configurações" }).click();
  await expect(page.getByText(/Imagens sem referência/)).toContainText("512 B");
  await page
    .getByRole("button", { name: "Limpar imagens sem referência" })
    .click();
  await page.getByRole("button", { name: "Remover arquivos" }).click();
  await expect(page.getByText(/1 imagem\(ns\) removida\(s\)/)).toContainText(
    "512 B",
  );
  await expect(page.getByText(/Imagens sem referência/)).toContainText("(0)");
  await page.getByRole("button", { name: "Verificar imagens" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Foto perdida (Histórico)",
  );
  await page.getByRole("button", { name: /Salvar backup parcial/ }).click();
  await expect(page.getByText("Backup parcial salvo")).toBeVisible();
});
test("desfazer movimentação e lixeira pelo menu individual", async ({
  page,
}) => {
  await seedPanels(page);
  await page.reload();
  const actions = page
    .getByRole("button", { name: /Ações da nota Planejamento/ })
    .first();
  await actions.click();
  await page.getByRole("button", { name: "Mover para outro projeto" }).click();
  await page.getByRole("button", { name: "Mover", exact: true }).click();
  const undo = page
    .getByRole("status")
    .getByRole("button", { name: "Desfazer" });
  await undo.click();
  await page.reload();
  await page
    .getByRole("button", { name: /Produto/ })
    .first()
    .click();
  await actions.click();
  await page.getByRole("button", { name: "Mover para lixeira" }).click();
  await undo.click();
  await expect(actions).toBeVisible();
});
test("um formato inválido no lote não impede a inserção do próximo arquivo", async ({
  page,
}) => {
  const visual = page.locator(".tiptap");
  await visual.evaluate((el) => {
    const dt = new DataTransfer();
    dt.items.add(new File(["<svg/>"], "erro.svg", { type: "image/svg+xml" }));
    const raw = atob(
      document.createElement("canvas").toDataURL().split(",")[1],
    );
    dt.items.add(
      new File([Uint8Array.from(raw, (c) => c.charCodeAt(0))], "valida.png", {
        type: "image/png",
      }),
    );
    const { left, top } = el.getBoundingClientRect();
    el.dispatchEvent(
      new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        dataTransfer: dt,
        clientX: left + 4,
        clientY: top + 4,
      }),
    );
  });
  await expect(page.getByRole("alert")).toContainText(/não suportado/);
  await expect(visual.locator("img[src]")).toHaveAttribute("alt", "valida");
});
test("dropdown de mover em lote segue o padrão visual, fecha no Esc e permite desfazer", async ({
  page,
}, info) => {
  await seedPanels(page);
  await page.reload();
  for (const theme of ["light", "dark"] as const) {
    await page.getByRole("button", { name: "Configurações" }).click();
    await page.getByRole("combobox", { name: "Tema" }).click();
    await page
      .getByRole("option", { name: theme === "light" ? "Claro" : "Escuro" })
      .click();
    await page.keyboard.press("Escape");
    await page
      .getByText("Reunião de design", { exact: true })
      .click({ modifiers: ["Control"] });
    const combo = page.getByRole("combobox", {
      name: "Mover para outro projeto",
    });
    await combo.click();
    await expect(
      page.getByRole("listbox", { name: "Projeto de destino" }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("mover-lote-" + theme + ".png"),
    });
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("listbox", { name: "Projeto de destino" }),
    ).toHaveCount(0);
    await expect(page.getByText("2 selecionadas")).toBeVisible();
    await combo.click();
    await page.getByRole("option", { name: "Trabalho" }).click();
    const status = page
      .getByRole("status")
      .filter({ hasText: "2 notas movidas para Trabalho" });
    await expect(status).toBeVisible();
    const box = (await status.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.x + box.width).toBeGreaterThan(viewport.width - 64);
    await page.screenshot({
      path: info.outputPath("desfazer-" + theme + ".png"),
    });
    if (theme === "light") {
      await status.getByRole("button", { name: "Desfazer" }).click();
    } else {
      await page.keyboard.press("Control+z");
    }
    await expect(page.getByText("4 notas", { exact: true })).toBeVisible();
  }
});

test("configura bandeja do sistema, gravador de atalho global e modo Wayland", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Configurações" }).click();
  const minSwitch = page.getByRole("switch", {
    name: "Minimizar para a bandeja do sistema",
  });
  const closeSwitch = page.getByRole("switch", {
    name: "Ocultar na bandeja ao clicar em fechar (X)",
  });
  const startHiddenSwitch = page.getByRole("switch", {
    name: "Iniciar oculto na bandeja do sistema",
  });
  await minSwitch.check();
  await closeSwitch.check();
  await startHiddenSwitch.check();
  const recorder = page.getByRole("button", {
    name: "Atalho global para mostrar ou ocultar",
  });
  await recorder.click();
  await page.keyboard.press("a");
  await expect(page.getByText(/Combine Ctrl, Alt ou Super/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await recorder.click();
  await page.keyboard.press("Control+Alt+KeyN");
  await expect(recorder).toContainText("Ctrl+Alt+N");
  await page.getByRole("button", { name: "Fechar" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Configurações" }).click();
  await expect(minSwitch).toBeChecked();
  await expect(closeSwitch).toBeChecked();
  await expect(startHiddenSwitch).toBeChecked();
  await expect(recorder).toContainText("Ctrl+Alt+N");
  await page.getByRole("button", { name: "Limpar", exact: true }).click();
  await expect(recorder).toContainText("Desativado — clique para gravar");
  await page.evaluate(() =>
    sessionStorage.setItem(
      "mockTray",
      JSON.stringify({
        trayAvailable: true,
        wayland: true,
        toggleCommand: "/home/user/.local/bin/noteca --toggle",
        shortcutActive: false,
        shortcutError: null,
      }),
    ),
  );
  await page.reload();
  await page.getByRole("button", { name: "Configurações" }).click();
  await expect(
    page.getByText("/home/user/.local/bin/noteca --toggle"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copiar comando" }),
  ).toBeVisible();
});
