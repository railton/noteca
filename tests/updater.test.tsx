import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Settings } from "../src/features/settings/Settings";
import { UpdateDialog } from "../src/features/updates/UpdateDialog";
import {
  checkForUpdates,
  downloadAndInstallUpdate,
  useUpdater,
} from "../src/stores/updater";
import { defaultFeatures, useWorkspace } from "../src/stores/workspace";
import {
  checkUpdate,
  installUpdate,
  openReleases,
} from "../src/repositories/local";

vi.mock("../src/repositories/local", () => ({
  db: vi.fn().mockResolvedValue(null),
  file: vi.fn().mockResolvedValue(false),
  exportFile: vi.fn().mockResolvedValue(true),
  checkUpdate: vi.fn(),
  installUpdate: vi.fn().mockResolvedValue({ installed: true }),
  openReleases: vi.fn().mockResolvedValue(true),
}));

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.open = false;
    },
  });
  useWorkspace.setState({
    projects: [],
    notes: [],
    tags: [],
    view: null,
    current: undefined,
    status: "saved",
    prefs: {
      theme: "light",
      language: "pt-BR",
      editorMode: "visual",
      noteSort: "updated-desc",
      projectsWidth: 240,
      notesWidth: 340,
      features: { ...defaultFeatures },
      checkUpdates: true,
    },
  });
  useUpdater.setState({
    status: "idle",
    info: null,
    progress: null,
    error: "",
    dismissed: false,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("ignora falha de rede silenciosamente na verificação automática, mas exibe erro na manual", async () => {
  vi.mocked(checkUpdate).mockRejectedValueOnce(new Error("Sem rede"));
  await checkForUpdates(true);
  expect(useUpdater.getState().status).toBe("idle");
  expect(useUpdater.getState().error).toBe("");

  vi.mocked(checkUpdate).mockRejectedValueOnce(new Error("Sem rede"));
  await checkForUpdates(false);
  expect(useUpdater.getState().status).toBe("error");
  expect(useUpdater.getState().error).toBe("Sem rede");
});

it("permite ativar/desativar verificação automática e verificar manualmente nas Configurações", async () => {
  vi.mocked(checkUpdate).mockResolvedValueOnce({
    available: false,
    currentVersion: "0.1.0",
    canAutoInstall: true,
    releasesUrl: "https://github.com/railton/noteca/releases/latest",
  });

  render(<Settings close={vi.fn()} />);

  const autoSwitch = screen.getByRole("switch", {
    name: "Verificar atualizações automaticamente ao abrir",
  }) as HTMLInputElement;
  expect(autoSwitch.checked).toBe(true);
  fireEvent.click(autoSwitch);
  expect(useWorkspace.getState().prefs.checkUpdates).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: "Verificar agora" }));
  await waitFor(() =>
    expect(
      screen.getByText("Você já está na versão mais recente."),
    ).toBeTruthy(),
  );
});

it("exibe diálogo de atualização com botão de instalar (AppImage/Windows) ou abrir downloads (DEB/RPM)", async () => {
  useUpdater.setState({
    status: "available",
    info: {
      available: true,
      currentVersion: "0.1.0",
      version: "0.2.0",
      body: "- Novo recurso de teste",
      canAutoInstall: true,
      releasesUrl: "https://github.com/railton/noteca/releases/latest",
    },
    progress: null,
    error: "",
    dismissed: false,
  });

  const close = vi.fn();
  const { rerender } = render(<UpdateDialog close={close} />);
  expect(screen.getByText("v0.1.0 → v0.2.0")).toBeTruthy();
  expect(screen.getByText("- Novo recurso de teste")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Baixar e atualizar" }));
  await waitFor(() => expect(installUpdate).toHaveBeenCalledTimes(1));

  useUpdater.setState({
    status: "available",
    info: {
      available: true,
      currentVersion: "0.1.0",
      version: "0.2.0",
      body: "",
      canAutoInstall: false,
      releasesUrl: "https://github.com/railton/noteca/releases/latest",
    },
    progress: null,
    error: "",
    dismissed: false,
  });
  rerender(<UpdateDialog close={close} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Abrir página de downloads" }),
  );
  await waitFor(() => expect(openReleases).toHaveBeenCalledTimes(1));
  expect(downloadAndInstallUpdate).toBeTypeOf("function");
});
