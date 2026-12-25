/**
 * How near a place is to a fly and to what it is tied on, for the tests of the
 * tools: worked out here on its own, from the surface a step leaves and the
 * wires of the armature, and not with what the geometry package asks itself.
 */
import { PROFILE_SAMPLES, samplePath, type ArmatureGeometry, type RadiusProfile, type Vec3 } from "../src/index";

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** How far a place is out of a surface, past what a round one reaches there, or a hexagon with a flat on top. */
export function outOf(over: RadiusProfile, station: number, y: number, z: number): number {
  const k = station * (PROFILE_SAMPLES - 1);
  const [a, b] = [Math.floor(k), Math.ceil(k)];
  const [R, f] = [over.radii_mm, over.cornerRadii_mm].map((of) => of[a]! + (of[b]! - of[a]!) * (k - a)) as [number, number];
  if (f >= R) return Math.hypot(y, z) - R;
  // The nearest of the six sharp sides, as pieces of straight line.
  let least = Infinity;
  let inside = true;
  for (let side = 0; side < 6; side++) {
    const [p, q] = [side - 0.5, side + 0.5].map((n) => [(R - f) * Math.cos((n * Math.PI) / 3), (R - f) * Math.sin((n * Math.PI) / 3)] as const) as [readonly [number, number], readonly [number, number]];
    const [dy, dz] = [q[0] - p[0], q[1] - p[1]];
    const share = Math.min(1, Math.max(0, ((y - p[0]) * dy + (z - p[1]) * dz) / (dy * dy + dz * dz)));
    least = Math.min(least, Math.hypot(y - p[0] - share * dy, z - p[1] - share * dz));
    if ((y - p[0]) * dz - (z - p[1]) * dy > 0) inside = false;
  }
  return (inside ? -least : least) - f;
}

/** The armature's wires as pieces, but for those of the tying zone. */
export function wiresOf(geometry: ArmatureGeometry): readonly { readonly a: Vec3; readonly v: Vec3; readonly r: number }[] {
  const zone = geometry.tyingZone;
  return geometry.paths.flatMap((path, index) => {
    const { count, s_mm, positions: p, radii_mm } = samplePath(path);
    return Array.from({ length: count - 1 }, (_, k) => k).flatMap((k) => {
      if (index === zone.path && s_mm[k]! >= zone.start_mm - 1e-6 && s_mm[k + 1]! <= zone.start_mm + zone.length_mm + 1e-6) return [];
      const a: Vec3 = [p[3 * k]!, p[3 * k + 1]!, p[3 * k + 2]!];
      return [{ a, v: [p[3 * k + 3]! - a[0], p[3 * k + 4]! - a[1], p[3 * k + 5]! - a[2]] as Vec3, r: Math.max(radii_mm[k]!, radii_mm[k + 1]!) }];
    });
  });
}

/** How near a straight piece comes to another: one goes `long_mm` from `at` along `way`, of unit length, and the other from `a` as far as `v` says. */
export function apart(at: Vec3, way: Vec3, long_mm: number, a: Vec3, v: Vec3): number {
  const from: Vec3 = [at[0] - a[0], at[1] - a[1], at[2] - a[2]];
  const [mixed, square, on, off] = [dot(way, v), Math.max(1e-12, dot(v, v)), dot(way, from), dot(v, from)];
  const within = (value: number, most: number): number => Math.min(most, Math.max(0, value));
  let s = within((mixed * off - square * on) / Math.max(1e-12, square - mixed * mixed), long_mm);
  s = within(mixed * within((mixed * s + off) / square, 1) - on, long_mm);
  const t = within((mixed * s + off) / square, 1);
  return Math.hypot(from[0] + s * way[0] - t * v[0], from[1] + s * way[1] - t * v[1], from[2] + s * way[2] - t * v[2]);
}

/** How far a place is out of a piece of wire. */
export const farFrom = (point: Vec3, { a, v, r }: { readonly a: Vec3; readonly v: Vec3; readonly r: number }): number => {
  const w: Vec3 = [point[0] - a[0], point[1] - a[1], point[2] - a[2]];
  const share = Math.min(1, Math.max(0, dot(w, v) / Math.max(dot(v, v), 1e-12)));
  return Math.hypot(w[0] - share * v[0], w[1] - share * v[1], w[2] - share * v[2]) - r;
};
