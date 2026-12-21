/**
 * How an error shows a value that reached a builder without being parsed, never as one of the values it is
 * refused for: a string in quotes, so "2" does not read as 2, a bigint with its n, an object as JSON where JSON
 * can write it out and by its kind where not, and anything else as String gives it.
 */
export function shown(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "object" && value !== null) {
    let json: string | undefined;
    try {
      json = JSON.stringify(value);
    } catch {
      json = undefined;
    }
    return json ?? Object.prototype.toString.call(value);
  }
  return String(value);
}

/**
 * How an error shows a number the builder worked out, rather than one it was
 * given: to six significant figures, so a turn count of 0.72 does not read as
 * 0.7200000000000001.
 */
export function figure(value: number): string {
  return String(Number(value.toPrecision(6)));
}
