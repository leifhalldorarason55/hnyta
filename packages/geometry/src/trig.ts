/**
 * Deterministic sine and cosine.
 *
 * ECMAScript only guarantees correctly rounded results for + - * / and
 * Math.sqrt. Math.sin, Math.cos, Math.atan2, Math.hypot and the rest are
 * "implementation-approximated", so V8, JavaScriptCore and SpiderMonkey may
 * differ in the last bit. Generators in this package must produce the same
 * buffers on every device (docs/ARCHITECTURE.md, section 6), so all
 * trigonometry goes through this function, which uses only the guaranteed
 * operations in a fixed order. A test scans the sources and fails on any use
 * of Math outside a short list of exact members.
 *
 * Accuracy: the absolute error of both results stays under 2e-16 for |x| up
 * to a million radians, which is far beyond what a fly needs. Where a sine or
 * cosine crosses zero the absolute error is far smaller than that (under
 * 1e-20), because the reduction below carries pi/2 to about 86 bits. The tiny
 * result is still not correct to its own last place: it is typically good to
 * about ten digits, and to as few as six at the rare large angles that land
 * closest to a multiple of pi/2. Angles beyond a million radians are refused.
 */

// pi/2 split in two parts (the fdlibm constants): HI holds the first 33 bits,
// the last two of them zero, so k * HI is exact for integers k up to 2^22, and
// LO is the remainder.
const PIO2_HI = 1.5707963267341256;
const PIO2_LO = 6.077100506506192e-11;

/**
 * The reduction stays exact to about 6.5 million radians (k up to 2^22). The
 * limit is a round number well inside that, and the accuracy stated above is
 * tested only up to it.
 */
const MAX_ANGLE_RAD = 1e6;

/** sin(r) for |r| <= pi/4, Taylor series in Horner form. */
function sinKernel(r: number): number {
  const z = r * r;
  // 1/3!, 1/5!, ... 1/17!
  const p =
    -1 / 6 +
    z * (1 / 120 +
    z * (-1 / 5040 +
    z * (1 / 362880 +
    z * (-1 / 39916800 +
    z * (1 / 6227020800 +
    z * (-1 / 1307674368000 +
    z * (1 / 355687428096000)))))));
  return r + r * z * p;
}

/** cos(r) for |r| <= pi/4, Taylor series in Horner form. */
function cosKernel(r: number): number {
  const z = r * r;
  // 1/4!, 1/6!, ... 1/18!
  const p =
    1 / 24 +
    z * (-1 / 720 +
    z * (1 / 40320 +
    z * (-1 / 3628800 +
    z * (1 / 479001600 +
    z * (-1 / 87178291200 +
    z * (1 / 20922789888000 +
    z * (-1 / 6402373705728000)))))));
  return 1 - 0.5 * z + z * z * p;
}

/** Why sinCos has no answer for an angle. */
const refused = (x: number): Error => new Error(Number.isFinite(x) ? `sinCos takes angles up to ${MAX_ANGLE_RAD} radians either way, got ${x}` : `sinCos needs a finite angle, got ${x}`);

/** Returns [sin(x), cos(x)] for x in radians. */
export function sinCos(x: number): readonly [sin: number, cos: number] {
  if (!(x >= -MAX_ANGLE_RAD && x <= MAX_ANGLE_RAD)) throw refused(x);
  const k = Math.round(x / (PIO2_HI + PIO2_LO));
  const r = x - k * PIO2_HI - k * PIO2_LO;
  const s = sinKernel(r);
  const c = cosKernel(r);
  // k is a whole number well under 2^31, so its last two bits say which quarter turn it is, below 0 too.
  switch (k & 3) {
    case 0:
      return [s, c];
    case 1:
      return [c, -s];
    case 2:
      return [-s, -c];
    default:
      return [-c, s];
  }
}

export const DEG_TO_RAD = Math.PI / 180;

/** atan(t) for 0 <= t <= 0.2, Taylor series in Horner form. */
function atanKernel(t: number): number {
  const z = t * t;
  // 1/3, 1/5, ... 1/21
  const p = -1 / 3 + z * (1 / 5 + z * (-1 / 7 + z * (1 / 9 + z * (-1 / 11 + z * (1 / 13 + z * (-1 / 15 + z * (1 / 17 + z * (-1 / 19 + z * (1 / 21)))))))));
  return t + t * z * p;
}

/**
 * How far round the armature a place is, as a share of a turn from 0 up to 1:
 * from the top, +Y, toward +Z. The inverse of sinCos, for a place off the
 * axis, and like it made of the guaranteed operations alone. The angle is
 * brought under 45 degrees by turning the place, and halved twice, so the
 * series is short: the error stays under 1e-15 of a turn.
 */
export function turnOf(y: number, z: number): number {
  const a = Math.abs(y);
  const b = Math.abs(z);
  const off = Math.sqrt(a * a + b * b);
  if (!(off > 0)) throw new Error("a place on the axis is not round it anywhere");
  // The tangent of half the angle from the nearer of the two axes, and then of half of that.
  const half = Math.min(a, b) / (Math.max(a, b) + off);
  const eighth = (4 * atanKernel(half / (1 + Math.sqrt(1 + half * half)))) / (2 * Math.PI);
  const quarter = b <= a ? eighth : 0.25 - eighth;
  const right = y >= 0 ? quarter : 0.5 - quarter;
  if (z >= 0 || right === 0) return right;
  const left = 1 - right;
  return left < 1 ? left : 0;
}
