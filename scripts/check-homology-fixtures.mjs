#!/usr/bin/env bun
import assert from "node:assert/strict";
import { FIXTURES_3D } from "../content/projects/persistent_homology_3d/src/fixtures-3d.js";
import { complexFromFixture } from "../content/projects/persistent_homology_v2/src/fixture-complex.js";
import { HOMOLOGY_FIXTURES } from "../content/projects/persistent_homology_v2/src/fixtures.js";
import { cellCounts, computeHomology, formatGroup } from "../content/projects/persistent_homology_v2/src/homology.js";

const fixtures = [...HOMOLOGY_FIXTURES, ...FIXTURES_3D];
for (const fixture of fixtures) {
  const complex = complexFromFixture(fixture);
  assert.deepEqual(cellCounts(complex), fixture.expectedCells, fixture.label);
  const { groups } = computeHomology(complex);
  assert.deepEqual(groups.map(formatGroup), fixture.expected, fixture.label);
  if (fixture.id === "rp2-cellular") {
    assert.deepEqual(groups[1].torsion, [2n]);
  }
}

console.log("Checked " + fixtures.length + " homology fixtures.");
