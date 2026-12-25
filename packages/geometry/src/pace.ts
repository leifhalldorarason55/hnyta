/**
 * How a band of fibers goes along the axis while it goes round. Most go at one
 * pace. One whose fibers are counted starts closer (winding.ts, A2), and what
 * follows its front asks here where that is: the free end while the body is
 * wound (strand.ts), and the app's front.
 */

/**
 * Its paces as shares of an even one, and when it goes at them, in turns: at
 * `starts` until it has gone round `slow` times, faster by as much each moment
 * from there until it has gone `risen`, and at `pace` from then on.
 */
export interface BandPace {
  readonly starts: number;
  readonly slow: number;
  readonly risen: number;
  readonly pace: number;
}

/** A band that goes at one pace all the way. */
export const EVEN_PACE: BandPace = { starts: 1, slow: 0, risen: 1, pace: 1 };

/** How far along a band is that has gone round so many times, in turns at an even pace. */
export function alongAt({ starts, slow, risen, pace }: BandPace, gone: number): number {
  if (pace === starts) return gone;
  const up = Math.min(risen, Math.max(slow, gone)) - slow;
  return starts * Math.min(slow, gone) + starts * up + ((pace - starts) * up * up) / (2 * (risen - slow)) + pace * Math.max(0, gone - risen);
}

/** How many times a band has gone round that is so far along, in turns at an even pace: alongAt the other way about. */
export function goneAt(band: BandPace, along: number): number {
  const { starts, slow, risen, pace } = band;
  if (pace === starts) return along;
  if (along <= starts * slow) return along / starts;
  const past = along - alongAt(band, risen);
  if (past >= 0) return risen + past / pace;
  const [up, faster] = [along - starts * slow, (pace - starts) / (risen - slow)];
  return slow + (2 * up) / (starts + Math.sqrt(starts * starts + 2 * faster * up));
}
