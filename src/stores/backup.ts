import { useEffect } from "react";
import { create } from "zustand";
import { file } from "../repositories/local";
import { flush, report, useWorkspace } from "./workspace";

export const useBackup = create<{ saved: string; directory: string }>(() => ({
  saved: "",
  directory: "",
}));

export function useAutomaticBackup(ready: boolean) {
  const hours = useWorkspace((s) => s.prefs.backupHours);
  useEffect(() => {
    if (!ready || !hours) return;
    let disposed = false;
    let running = false;
    async function tick() {
      const state = useWorkspace.getState();
      if (running || state.busy || state.blocked || state.status !== "saved")
        return;
      running = true;
      try {
        await flush();
        if (disposed) return;
        const result = await file("autoBackup");
        if (result && !disposed) useBackup.setState(result);
      } catch (error) {
        if (!disposed) report(error);
      } finally {
        running = false;
      }
    }
    const first = window.setTimeout(tick, 500);
    const timer = window.setInterval(tick, 60000);
    return () => {
      disposed = true;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [hours, ready]);
}
