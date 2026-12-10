import { complexFromFixture } from "../../persistent_homology_v2/src/fixture-complex.js";
import { renderHomology, updateFixtureReadout } from "../../persistent_homology_v2/src/readout.js";
import { buildRipsComplex, cellCounts } from "../../persistent_homology_v2/src/homology.js";
import { createGpuAdjacencyBackend } from "../../persistent_homology_v2/src/gpu-adjacency.js";
import { FIXTURES_3D, fixtureById } from "./fixtures-3d.js";
import { advancePointCloud3D, generatePointCloud3D } from "./points-3d.js";
import { createRenderer3D } from "./renderer-3d.js";

const els = {
  stage: document.querySelector("#stage"),
  pointsInput: document.querySelector("#points-input"),
  pointsOutput: document.querySelector("#points-output"),
  thresholdInput: document.querySelector("#threshold-input"),
  thresholdOutput: document.querySelector("#threshold-output"),
  speedInput: document.querySelector("#speed-input"),
  speedOutput: document.querySelector("#speed-output"),
  toggleMotion: document.querySelector("#toggle-motion"),
  randomize: document.querySelector("#randomize"),
  recompute: document.querySelector("#recompute"),
  fixtureSelect: document.querySelector("#fixture-select"),
  loadFixture: document.querySelector("#load-fixture"),
  status: document.querySelector("#compute-status"),
  density: document.querySelector("#density-label"),
  fps: document.querySelector("#fps-label"),
  chain: document.querySelector("#chain-expression"),
  cohomology: document.querySelector("#cohomology-expression"),
  euler: document.querySelector("#euler"),
  snfTime: document.querySelector("#snf-time"),
  cellCount: document.querySelector("#cell-count"),
  gpuMode: document.querySelector("#gpu-mode"),
  fixture: {
    name: document.querySelector("#fixture-name"),
    oracle: document.querySelector("#fixture-oracle"),
    expected: document.querySelector("#fixture-expected"),
    result: document.querySelector("#fixture-result"),
  },
};

let seed = 20260630;
let points = generatePointCloud3D(Number(els.pointsInput.value), seed);
let threshold = Number(els.thresholdInput.value);
let speed = Number(els.speedInput.value);
let paused = false;
let activeFixture = null;
let lastCompute = 0;
let lastTopologyRefresh = 0;
const adjacencyBackend = createGpuAdjacencyBackend(128, 3);
let complex = buildRipsComplex(points, threshold, { adjacencyBackend, includeHomology: true });
let topologyDirty = true;

await customElements.whenDefined("sl-select");
await customElements.whenDefined("sl-option");

for (const fixture of FIXTURES_3D) {
  const option = document.createElement("sl-option");
  option.setAttribute("value", fixture.id);
  option.textContent = fixture.label;
  els.fixtureSelect.appendChild(option);
}
els.fixtureSelect.value = FIXTURES_3D[0].id;
await els.fixtureSelect.updateComplete;

function updateControlLabels() {
  const count = points.length;
  if (count > Number(els.pointsInput.max)) {
    els.pointsInput.max = String(count);
  }
  els.pointsInput.value = String(count);
  els.pointsOutput.value = String(count);
  els.thresholdOutput.value = threshold.toFixed(3);
  els.speedOutput.value = speed.toFixed(2);
  els.gpuMode.textContent = adjacencyBackend.mode;
}

function recomputeHomology() {
  els.cellCount.textContent = cellCounts(complex).join(" / ");
  const removed = complex.graphReduction?.removed;
  const density = removed === undefined ? "3D adjacency" : `3D adjacency / ${removed} collapsed`;
  return renderHomology(els, complex, activeFixture, {
    chainLabel: "VR",
    liveSpace: "X_t",
    density: activeFixture ? "fixture complex" : density,
  });
}

function rebuildComplex(forceHomology = false) {
  if (activeFixture !== null) {
    topologyDirty = true;
    recomputeHomology();
    return;
  }
  const interval = speed > 0 && !paused ? 1800 : 500;
  const shouldCompute = forceHomology || performance.now() - lastCompute > interval;
  if (!shouldCompute) {
    return;
  }
  complex = buildRipsComplex(points, threshold, {
    adjacencyBackend,
    includeHomology: true,
    includeVisualFaces: true,
    includeVisualTetrahedra: true,
    visualSimplexBudget: 42000,
    homologySimplexBudget: 90000,
  });
  topologyDirty = true;
  lastCompute = performance.now();
  recomputeHomology();
}

function clearFixtureMode() {
  activeFixture = null;
  updateFixtureReadout(els, null, null);
}

function resetCloud(count) {
  clearFixtureMode();
  seed = (seed + 7919) >>> 0;
  points = generatePointCloud3D(count, seed);
  rebuildComplex(true);
  updateControlLabels();
}

function releaseFixtureToMotion() {
  points = points.map((point, index) => ({
    ...point,
    id: index,
    vx: point.vx === 0 ? 0.06 * (index % 2 === 0 ? 1 : -1) : point.vx,
    vy: point.vy === 0 ? 0.05 * (index % 3 === 0 ? -1 : 1) : point.vy,
    vz: point.vz === 0 ? 0.055 * (index % 4 < 2 ? 1 : -1) : point.vz,
  }));
  clearFixtureMode();
  rebuildComplex(true);
}

function loadSelectedFixture() {
  activeFixture = fixtureById(els.fixtureSelect.value);
  paused = true;
  els.toggleMotion.textContent = "Resume";
  complex = complexFromFixture(activeFixture);
  points = complex.points;
  threshold = complex.threshold;
  els.thresholdInput.value = String(threshold);
  updateControlLabels();
  recomputeHomology();
  topologyDirty = true;
  renderer.draw(complex, { topologyChanged: topologyDirty });
  topologyDirty = false;
}

const renderer = createRenderer3D(els.stage);
updateControlLabels();
recomputeHomology();
renderer.draw(complex, { topologyChanged: topologyDirty });
topologyDirty = false;

els.pointsInput.addEventListener("input", () => {
  resetCloud(Number(els.pointsInput.value));
});

els.thresholdInput.addEventListener("input", () => {
  clearFixtureMode();
  threshold = Number(els.thresholdInput.value);
  updateControlLabels();
  rebuildComplex(true);
});

els.speedInput.addEventListener("input", () => {
  speed = Number(els.speedInput.value);
  updateControlLabels();
});

els.toggleMotion.addEventListener("click", () => {
  if (activeFixture !== null && paused) {
    releaseFixtureToMotion();
    paused = false;
    els.toggleMotion.textContent = "Pause";
    updateControlLabels();
    return;
  }
  paused = !paused;
  els.toggleMotion.textContent = paused ? "Resume" : "Pause";
});

els.randomize.addEventListener("click", () => {
  resetCloud(points.length);
});

els.recompute.addEventListener("click", () => {
  rebuildComplex(true);
});

els.loadFixture.addEventListener("click", () => {
  loadSelectedFixture();
});

renderer.setFrameHandler((delta) => {
  if (activeFixture === null && !paused && speed > 0) {
    advancePointCloud3D(points, delta, speed);
    if (performance.now() - lastTopologyRefresh > 850) {
      rebuildComplex(false);
      lastTopologyRefresh = performance.now();
    }
  }
  renderer.draw(complex, { topologyChanged: topologyDirty });
  topologyDirty = false;
  els.fps.textContent = `${renderer.fps()} fps`;
});
