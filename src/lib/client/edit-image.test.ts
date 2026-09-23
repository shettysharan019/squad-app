import { describe, expect, it } from "vitest";
import { clampPan, coverScale } from "./edit-image";

describe("photo editor geometry", () => {
  it("covers the frame at zoom 1", () => {
    // A 4000×3000 landscape photo in a 3:4 portrait frame 300 wide: height decides.
    expect(coverScale(4000, 3000, 0, 300, 400)).toBeCloseTo(400 / 3000);
    // Turned a quarter, it is 3000×4000: both sides fit exactly.
    expect(coverScale(4000, 3000, 1, 300, 400)).toBeCloseTo(0.1);
  });

  it("never pans past the photo's edge", () => {
    // Landscape in a portrait frame overhangs sideways only.
    const p = clampPan({ x: 5, y: 5 }, 4000, 3000, 0, 1, 3 / 4);
    expect(p.y).toBe(0);
    // Scaled width is 4000 × (4/3)/3000 = 16/9 frame widths → overhang (16/9 − 1)/2.
    expect(p.x).toBeCloseTo((16 / 9 - 1) / 2);
    expect(clampPan({ x: -5, y: 0 }, 4000, 3000, 0, 1, 3 / 4).x).toBeCloseTo(-(16 / 9 - 1) / 2);
  });

  it("lets a zoomed photo pan further", () => {
    const at1 = clampPan({ x: 5, y: 5 }, 3000, 4000, 0, 1, 3 / 4);
    const at2 = clampPan({ x: 5, y: 5 }, 3000, 4000, 0, 2, 3 / 4);
    expect(at1).toEqual({ x: 0, y: 0 });
    expect(at2.x).toBeCloseTo(0.5);
    expect(at2.y).toBeCloseTo(0.5);
  });
});
