import { prefer, useWorkspace } from "../../stores/workspace";
import { useI18n } from "../../i18n/useI18n";
export function Divider({ projects = false }: { projects?: boolean }) {
  const { t } = useI18n();
  const field = projects ? "projectsWidth" : "notesWidth";
  const value = useWorkspace((s) => s.prefs[field]);
  const min = projects ? 200 : 280,
    max = projects ? 320 : 440;
  const change = (n: number) =>
    prefer({ [field]: Math.round(Math.max(min, Math.min(max, n))) });
  return (
    <div
      role="separator"
      aria-label={projects ? t.projectsWidth : t.notesWidth}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      className="divider"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          change(value + (e.key === "ArrowLeft" ? -10 : 10));
        }
      }}
      onPointerDown={(e) => {
        const el = e.currentTarget,
          start = e.clientX;
        el.setPointerCapture(e.pointerId);
        el.onpointermove = (ev) => {
          const next = Math.round(
            Math.max(min, Math.min(max, value + ev.clientX - start)),
          );
          useWorkspace.setState((s) => ({
            prefs: { ...s.prefs, [field]: next },
          }));
        };
        el.onlostpointercapture = () => {
          el.onpointermove = null;
          prefer({});
        };
      }}
    />
  );
}
