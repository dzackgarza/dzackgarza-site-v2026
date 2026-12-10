import { expect, test } from "bun:test";
import { FIXTURES_3D } from "../content/projects/persistent_homology_3d/src/fixtures-3d.js";
import { complexFromFixture } from "../content/projects/persistent_homology_v2/src/fixture-complex.js";
import { HOMOLOGY_FIXTURES } from "../content/projects/persistent_homology_v2/src/fixtures.js";
import {
  cellCounts,
  computeHomology,
  formatGroup,
} from "../content/projects/persistent_homology_v2/src/homology.js";

for (const fixture of [...HOMOLOGY_FIXTURES, ...FIXTURES_3D]) {
  test(fixture.label, () => {
    const complex = complexFromFixture(fixture);
    expect(cellCounts(complex)).toEqual(fixture.expectedCells);
    const { groups } = computeHomology(complex);
    expect(groups.map(formatGroup)).toEqual(fixture.expected);
    if (fixture.id === "rp2-cellular") {
      expect(groups[1].torsion).toEqual([2n]);
    }
  });
}
