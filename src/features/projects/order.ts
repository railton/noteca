import type { Project } from "../../types";

export function orderedProjects(projects: Project[], order: string[] = []) {
  const rank = new Map(order.map((id, index) => [id, index]));
  return [...projects].sort(
    (a, b) =>
      (rank.get(a.id) ?? order.length) - (rank.get(b.id) ?? order.length),
  );
}

export function reorder(projects: Project[], id: string, target: string) {
  const ids = projects.map((p) => p.id);
  const from = ids.indexOf(id),
    to = ids.indexOf(target);
  if (from < 0 || to < 0 || from === to) return;
  ids.splice(from, 1);
  ids.splice(to, 0, id);
  return ids;
}
