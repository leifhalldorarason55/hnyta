/**
 * The centerline of a tube, built from an armature library entry.
 *
 * A tube is one straight line along +X, from its front end at the origin
 * (station 0) to its rear end (station 1), so the whole tube is the tying
 * zone. The frame's normal stays on +Y from end to end.
 *
 * HOW THE SCHEMA FIELDS ARE READ
 * The schema names these fields but does not say how every one of them is
 * measured. The readings below are this package's working assumptions until
 * the owner confirms them and real tubes are measured (docs/DECISIONS.md,
 * Open item 7).
 * - length_mm: the whole tube, front end to rear end. The schema takes it as
 *   the tying length.
 * - od_mm: on a round tube, the outside diameter. On a hex tube, the width
 *   across the corners. The schema takes od_mm / 2 as the bare radius of the
 *   tying zone, and on a hex tube that is the corners: the farthest the bare
 *   tube reaches from its axis. Across the flats a hex tube is
 *   od_mm * sqrt(3) / 2 wide. Thread wrapped on the bare tube lies on the
 *   flats and bends round the corners (wrap.ts).
 * - bore_mm: diameter of the round hole along the tube's axis, whatever shape
 *   the outside is.
 * - crossSection: "round" when absent, as the schema says. A hex tube has one
 *   flat facing up (+Y), so its corners sit 30 degrees either side of up.
 * - tubeMaterial: does not change the shape.
 *
 * Not drawn: liners, junction tubing, hitch holes, cone and bottle shapes,
 * which the schema leaves out on purpose, and a trailing hook, which the
 * pattern names for display and which is not part of the tube.
 *
 * A tube whose bore leaves no wall is refused with an error that names the
 * fields: a bore as wide as the tube or wider, and on a hex tube a bore as
 * wide as the flats or wider.
 */
import type { Armature } from "@hnyta/schema";
import { line, makePath } from "./path";
import { shown } from "./shown";
import type { Path, TyingZone } from "./types";

type TubeArmature = Extract<Armature, { kind: "tube" }>;

/** The width of a regular hexagon across its flats, per unit of its width across its corners: cos 30 degrees. */
export const HEX_FLATS_PER_CORNERS = Math.sqrt(3) / 2;

/** Builds the path of a tube, its tying zone, its cross-section, and the radius of its bore, which a hook does not have. */
export function buildTube(
  armature: TubeArmature,
  size: string,
): { paths: Path[]; tyingZone: TyingZone; crossSection: "round" | "hex"; boreRadius_mm: number } {
  // An own-property check: "constructor" and the like are not sizes.
  const dims = Object.hasOwn(armature.sizes, size) ? armature.sizes[size] : undefined;
  if (!dims) throw new Error(`tube has no size "${size}"`);
  // The schema allows only these. Anything else reached here without being parsed.
  const crossSection = armature.crossSection ?? "round";
  if (crossSection !== "round" && crossSection !== "hex") throw new Error(`a tube's crossSection is "round" or "hex", got ${shown(armature.crossSection)}`);
  const { length_mm: length, od_mm: od, bore_mm: bore } = dims;
  for (const [field, value] of [
    ["length_mm", length],
    ["od_mm", od],
    ["bore_mm", bore],
  ] as const) {
    if (!(value > 0 && Number.isFinite(value))) throw new Error(`${field} must be a positive number of millimetres, got ${shown(value)}`);
  }
  if (!(bore < od)) throw new Error(`bore_mm (${bore}) must be smaller than od_mm (${od}), or the tube has no wall`);
  if (crossSection === "hex") {
    const flats = od * HEX_FLATS_PER_CORNERS;
    if (!(bore < flats)) {
      throw new Error(`bore_mm (${bore}) must be smaller than the ${flats} mm across the flats of a hex tube with od_mm (${od}) across its corners, or the tube has no wall at its flats`);
    }
  }

  const radius = od / 2;
  const { segment } = line({ position: [0, 0, 0], heading: [1, 0, 0] }, "tube", length);
  const path = makePath([segment], { segment: 0, normal: [0, 1, 0] }, [
    [0, radius],
    [length, radius],
  ]);
  return { paths: [path], tyingZone: { path: 0, start_mm: 0, length_mm: length }, crossSection, boreRadius_mm: bore / 2 };
}
