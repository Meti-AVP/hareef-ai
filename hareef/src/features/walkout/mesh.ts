/**
 * The net of light the card is built from (beat 3): our own geometry, in card units (the card is 100 x 142).
 * A triangulated lattice over the card, its top rising to a point like the card's arch, and a ring of larger facets
 * outside it (a cut stone around the card) that collapses when the card goes solid.
 * Everything is flat number arrays so the worklets that draw it can take it to the UI thread cheaply.
 */
export interface Mesh {
  /** edges: x1, y1, x2, y2, delay (0-1: when it starts drawing), outer (1 = a facet outside the card) */
  edges: number[];
  /** vertices: x, y, delay */
  nodes: number[];
  /** triangles inside the card: x1, y1, x2, y2, x3, y3, order (0-1: when it fills) */
  tris: number[];
  /** how far the outer facets reach beyond the card, in card units */
  margin: number;
}

type P = [number, number];

const CX = 50;
const CY = 71;

export function buildMesh(): Mesh {
  // rows of points across the card; the top row rises to the arch's point
  const rows: P[][] = [];
  const nRows = 8;
  for (let j = 0; j <= nRows; j++) {
    const y = (j / nRows) * 142;
    const row: P[] = [];
    if (j === 0) {
      row.push([0, 7], [18, 7], [34, 6], [50, 0], [66, 6], [82, 7], [100, 7]);
    } else if (j % 2 === 1) {
      row.push([0, y], [11, y], [30, y], [50, y], [70, y], [89, y], [100, y]);
    } else {
      row.push([0, y], [20, y], [40, y], [60, y], [80, y], [100, y]);
    }
    rows.push(row);
  }
  // zip-triangulate each pair of rows
  const tris: [P, P, P][] = [];
  for (let j = 0; j < nRows; j++) {
    const a = rows[j];
    const b = rows[j + 1];
    let i = 0;
    let k = 0;
    while (i < a.length - 1 || k < b.length - 1) {
      const nextA = i < a.length - 1 ? a[i + 1][0] : Infinity;
      const nextB = k < b.length - 1 ? b[k + 1][0] : Infinity;
      if (nextA <= nextB) {
        tris.push([a[i], a[i + 1], b[k]]);
        i++;
      } else {
        tris.push([a[i], b[k + 1], b[k]]);
        k++;
      }
    }
  }
  const key = (p: P) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  const seen = new Set<string>();
  const edges: number[] = [];
  const dist = (p: P) => Math.hypot(p[0] - CX, (p[1] - CY) * 0.8);
  const maxD = Math.hypot(60, 71 * 0.8) + 20;
  const addEdge = (p: P, q: P, outer: number) => {
    const k1 = key(p);
    const k2 = key(q);
    const id = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
    if (seen.has(id)) return;
    seen.add(id);
    // light runs outward from the centre: the nearer end first
    const [s, e] = dist(p) <= dist(q) ? [p, q] : [q, p];
    edges.push(s[0], s[1], e[0], e[1], Math.min(1, dist(s) / maxD), outer);
  };
  for (const [p, q, r] of tris) {
    addEdge(p, q, 0);
    addEdge(q, r, 0);
    addEdge(r, p, 0);
  }
  // the cut stone outside: facets from points around the card to its edge
  const outer: P[] = [[50, -24], [12, -12], [-17, 26], [-21, 86], [-12, 138], [50, 166], [112, 138], [121, 86], [117, 26], [88, -12]];
  const ring: P[] = [];
  for (const row of rows) {
    ring.push(row[0]);
    ring.push(row[row.length - 1]);
  }
  rows[0].forEach((p) => ring.push(p));
  rows[nRows].forEach((p) => ring.push(p));
  outer.forEach((o, i) => {
    const near = [...ring].sort((a, b) => Math.hypot(a[0] - o[0], a[1] - o[1]) - Math.hypot(b[0] - o[0], b[1] - o[1])).slice(0, 2);
    near.forEach((p) => addEdge(o, p, 1));
    addEdge(o, outer[(i + 1) % outer.length], 1);
  });
  const nodes: number[] = [];
  const nodeSeen = new Set<string>();
  const addNode = (p: P) => {
    const k = key(p);
    if (nodeSeen.has(k)) return;
    nodeSeen.add(k);
    nodes.push(p[0], p[1], Math.min(1, dist(p) / maxD));
  };
  rows.forEach((r) => r.forEach(addNode));
  outer.forEach(addNode);
  const triArr: number[] = [];
  const orderOf = (t: [P, P, P]) => {
    const cx = (t[0][0] + t[1][0] + t[2][0]) / 3;
    const cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
    // fills from the top down, with a little of the centre-out order mixed in
    return Math.min(1, 0.75 * (cy / 142) + 0.25 * (Math.hypot(cx - CX, cy - CY) / 80));
  };
  for (const t of tris) triArr.push(t[0][0], t[0][1], t[1][0], t[1][1], t[2][0], t[2][1], orderOf(t));
  return { edges, nodes, tris: triArr, margin: 26 };
}
