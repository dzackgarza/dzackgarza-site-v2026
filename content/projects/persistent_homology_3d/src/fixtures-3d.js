import { completeBipartiteEdges, completeGraphEdges, cycleEdges, graphSimplices } from "../../persistent_homology_v2/src/fixture-complex.js";

function pointsFromCoordinates(coordinates) {
  return coordinates.map(([x, y, z], id) => ({ id, x, y, z, vx: 0, vy: 0, vz: 0 }));
}

function ringCoordinates(count, center, radius, zAmplitude = 0.12) {
  return Array.from({ length: count }, (_, index) => {
    const theta = (2 * Math.PI * index) / count;
    return [
      center[0] + radius * Math.cos(theta),
      center[1] + radius * Math.sin(theta),
      center[2] + zAmplitude * Math.sin(2 * theta),
    ];
  });
}

const circlePoints = pointsFromCoordinates(ringCoordinates(6, [0.5, 0.5, 0.5], 0.28, 0.16));

const tetrahedronPoints = pointsFromCoordinates([
  [0.5, 0.5, 0.12],
  [0.16, 0.2, 0.76],
  [0.84, 0.2, 0.76],
  [0.5, 0.88, 0.76],
]);

const k33Points = pointsFromCoordinates([
  [0.23, 0.26, 0.32],
  [0.23, 0.74, 0.32],
  [0.23, 0.5, 0.82],
  [0.77, 0.18, 0.68],
  [0.77, 0.82, 0.68],
  [0.77, 0.5, 0.18],
]);

const disjointCyclePoints = pointsFromCoordinates([
  ...ringCoordinates(4, [0.33, 0.5, 0.32], 0.19, 0.07),
  ...ringCoordinates(5, [0.72, 0.5, 0.68], 0.2, 0.08),
]);

const tetrahedronBoundarySimplices = [
  [[0], [1], [2], [3]],
  [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
  ],
  [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 3],
    [1, 2, 3],
  ],
  [],
];

export const FIXTURES_3D = [
  {
    id: "circle-c6",
    type: "simplicial",
    expectedCells: [6, 6, 0, 0],
    label: "S^1 = X(C_6)",
    displayTex: "S^1=X(C_6)",
    texLabel: "S^1",
    expected: ["Z", "Z", "0"],
    oracleTex: "\\beta_1=1,\\quad H_1\\cong\\ZZ",
    threshold: 0.24,
    points: circlePoints,
    simplices: graphSimplices(6, cycleEdges(6)),
  },
  {
    id: "sphere-boundary",
    type: "simplicial",
    expectedCells: [4, 6, 4, 0],
    label: "S^2 = partial Delta^3",
    displayTex: "S^2=\\partial\\Delta^3",
    texLabel: "S^2",
    expected: ["Z", "0", "Z"],
    oracleTex: "H_2(S^2;\\ZZ)\\cong\\ZZ",
    threshold: 0.34,
    points: tetrahedronPoints,
    simplices: tetrahedronBoundarySimplices,
  },
  {
    id: "ball-delta3",
    type: "simplicial",
    expectedCells: [4, 6, 4, 1],
    label: "B^3 = Delta^3 = X(K_4)",
    displayTex: "B^3=\\Delta^3=X(K_4)",
    texLabel: "B^3",
    expected: ["Z", "0", "0"],
    oracleTex: "\\widetilde H_*(\\Delta^3;\\ZZ)=0",
    threshold: 0.34,
    points: tetrahedronPoints,
    simplices: graphSimplices(4, completeGraphEdges(4)),
  },
  {
    id: "k33-clique",
    type: "simplicial",
    expectedCells: [6, 9, 0, 0],
    label: "X(K_{3,3})",
    displayTex: "X(K_{3,3})",
    texLabel: "X(K_{3,3})",
    expected: ["Z", "Z^4", "0"],
    oracleTex: "\\beta_1=|E|-|V|+1=4",
    threshold: 0.3,
    points: k33Points,
    simplices: graphSimplices(6, completeBipartiteEdges(3, 3)),
  },
  {
    id: "two-cycles",
    type: "simplicial",
    expectedCells: [9, 9, 0, 0],
    label: "X(C_4 sqcup C_5)",
    displayTex: "X(C_4\\sqcup C_5)",
    texLabel: "X(C_4\\sqcup C_5)",
    expected: ["Z^2", "Z^2", "0"],
    oracleTex: "H_0\\cong\\ZZ^2,\\quad H_1\\cong\\ZZ^2",
    threshold: 0.22,
    points: disjointCyclePoints,
    simplices: graphSimplices(9, [...cycleEdges(4), ...cycleEdges(5, 4)]),
  },
];

export function fixtureById(id) {
  const fixture = FIXTURES_3D.find((candidate) => candidate.id === id);
  if (fixture === undefined) {
    throw new Error(`unknown 3D homology fixture ${id}`);
  }
  return fixture;
}
