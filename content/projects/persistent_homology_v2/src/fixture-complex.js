import { enumerateFlagSimplices } from "./homology.js";

export function completeGraphEdges(order, offset = 0) {
  const edges = [];
  for (let i = 0; i < order; i += 1) {
    for (let j = i + 1; j < order; j += 1) {
      edges.push([offset + i, offset + j]);
    }
  }
  return edges;
}

export function cycleEdges(order, offset = 0) {
  return Array.from({ length: order }, (_, index) => [offset + index, offset + ((index + 1) % order)]);
}

export function completeBipartiteEdges(leftOrder, rightOrder) {
  const edges = [];
  for (let left = 0; left < leftOrder; left += 1) {
    for (let right = 0; right < rightOrder; right += 1) {
      edges.push([left, leftOrder + right]);
    }
  }
  return edges;
}

export function graphSimplices(vertexCount, edges) {
  const adjacency = Array.from({ length: vertexCount }, () => new Uint8Array(vertexCount));
  for (const [a, b] of edges) {
    adjacency[a][b] = adjacency[b][a] = 1;
  }
  const vertices = Array.from({ length: vertexCount }, (_, id) => id);
  return enumerateFlagSimplices(adjacency, vertices, Infinity).simplices;
}

export function complexFromFixture(fixture) {
  const cellular = fixture.type === "chain";
  const simplices = structuredClone(cellular ? fixture.displaySimplices : fixture.simplices);
  return {
    points: structuredClone(fixture.points),
    threshold: fixture.threshold,
    adjacency: [],
    manualFaces: [],
    limited: false,
    limitedAt: "",
    simplices,
    homologyLimited: false,
    homologyLimitedAt: "",
    homologySimplices: cellular ? null : structuredClone(simplices),
    graphReduction: { removed: 0, vertices: cellular ? [] : simplices[0].map(([id]) => id) },
    ...(cellular && { cellCounts: [...fixture.cellCounts], boundaries: structuredClone(fixture.boundaries) }),
  };
}
