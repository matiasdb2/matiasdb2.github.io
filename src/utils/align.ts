/**
 * "Align" for the canvas: snaps boxes that are nearly in the same row or column onto a
 * shared line, keeps everything on a 20 px grid and pushes apart boxes that would overlap
 * in a row. Pure, so it can be tested and undone as one step.
 */
export interface Positioned {
  id: string;
  position: { x: number; y: number };
}

export const GRID = 20;
const snap = (v: number) => Math.round(v / GRID) * GRID;

/** Groups values whose consecutive gaps are within `tolerance`; every member gets the group's snapped median. */
function clusterTargets(items: { id: string; v: number }[], tolerance: number): Map<string, number> {
  const sorted = [...items].sort((a, b) => a.v - b.v);
  const out = new Map<string, number>();
  let group: typeof sorted = [];
  const flush = () => {
    if (!group.length) return;
    const target = snap(group[Math.floor((group.length - 1) / 2)].v);
    for (const it of group) out.set(it.id, target);
    group = [];
  };
  for (const it of sorted) {
    if (group.length && it.v - group[group.length - 1].v > tolerance) flush();
    group.push(it);
  }
  flush();
  return out;
}

export function alignLayout(nodes: readonly Positioned[], size: { width: number; height: number }, gap = 24): Positioned[] {
  if (nodes.length === 0) return [];
  const rows = clusterTargets(nodes.map((n) => ({ id: n.id, v: n.position.y })), size.height * 0.75);
  const cols = clusterTargets(nodes.map((n) => ({ id: n.id, v: n.position.x })), size.width * 0.35);
  const next = new Map(nodes.map((n) => [n.id, { x: cols.get(n.id)!, y: rows.get(n.id)! }]));

  // Boxes now sharing a row must not overlap: keep their order, push right as needed.
  const byRow = new Map<number, string[]>();
  for (const [id, p] of next) byRow.set(p.y, [...(byRow.get(p.y) ?? []), id]);
  for (const ids of byRow.values()) {
    ids.sort((a, b) => next.get(a)!.x - next.get(b)!.x);
    for (let i = 1; i < ids.length; i++) {
      const prev = next.get(ids[i - 1])!;
      const cur = next.get(ids[i])!;
      const min = prev.x + size.width + gap;
      if (cur.x < min) cur.x = Math.ceil(min / GRID) * GRID;
    }
  }

  return nodes
    .filter((n) => {
      const p = next.get(n.id)!;
      return p.x !== n.position.x || p.y !== n.position.y;
    })
    .map((n) => ({ id: n.id, position: next.get(n.id)! }));
}
