import { create } from "zustand";
import { isTauri } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import {
  checkUpdate,
  installUpdate,
  openReleases,
} from "../repositories/local";
import type { UpdateInfo, UpdateProgress } from "../types";
import { flush } from "./workspace";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "up-to-date"
  | "downloading"
  | "installing"
  | "error";

type UpdaterState = {
  status: UpdateStatus;
  info: UpdateInfo | null;
  progress: UpdateProgress | null;
  error: string;
  dismissed: boolean;
};

export const useUpdater = create<UpdaterState>(() => ({
  status: "idle",
  info: null,
  progress: null,
  error: "",
  dismissed: false,
}));

const { getState: get, setState: set } = useUpdater;

export function dismissUpdate() {
  set({ dismissed: true });
}

export async function checkForUpdates(silent = false): Promise<void> {
  const { status } = get();
  if (
    status === "checking" ||
    status === "downloading" ||
    status === "installing"
  ) {
    return;
  }
  if (!silent) {
    set({ status: "checking", error: "" });
  }
  try {
    const info = await checkUpdate();
    if (info.available) {
      set({
        status: "available",
        info,
        error: "",
        dismissed: false,
      });
    } else {
      set({
        status: silent ? "idle" : "up-to-date",
        info,
        error: "",
      });
    }
  } catch (e) {
    if (silent) {
      set({ status: "idle" });
      return;
    }
    set({
      status: "error",
      error: e instanceof Error ? e.message : String(e),
    });
  }
}

export async function downloadAndInstallUpdate(): Promise<void> {
  const { status } = get();
  if (status === "downloading" || status === "installing") return;
  set({
    status: "downloading",
    progress: { stage: "downloading", downloaded: 0, total: null },
    error: "",
  });

  let unlisten: UnlistenFn | undefined;
  try {
    await flush();
    if (isTauri()) {
      try {
        unlisten = await listen<UpdateProgress>(
          "noteca://update-progress",
          (event) => {
            const p = event.payload;
            set({
              status: p.stage === "installing" ? "installing" : "downloading",
              progress: p,
            });
          },
        );
      } catch {
        // Ignore listener errors in mocked environments
      }
    }
    await installUpdate();
  } catch (e) {
    set({
      status: "error",
      progress: null,
      error: e instanceof Error ? e.message : String(e),
    });
  } finally {
    unlisten?.();
  }
}

export async function openDownloadPage(): Promise<void> {
  try {
    await openReleases();
  } catch (e) {
    set({
      status: "error",
      error: e instanceof Error ? e.message : String(e),
    });
  }
}
