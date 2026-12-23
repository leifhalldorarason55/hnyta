/**
 * What a step is built from, written out as text. The step runner keeps the
 * text with what it built, and by it tells whether a step differs from the one
 * it built before (stack.ts, restack). It keeps the text and not the values,
 * because a text stays as it is when a caller changes the object it was written
 * from.
 *
 * Two values with the same text give the same result. Two that differ in ways
 * that seldom matter may have two texts: that costs a step that is built again
 * and comes out the same.
 * - An object's keys are written in one order, whatever order they were put
 *   in, because params, materials and armatures are read by name. Only a
 *   reason can tell: one that shows an object where a number belongs shows it
 *   as it stands. The schema lets no such step by.
 * - A field that is there and undefined is written, and one that is absent is
 *   not. Almost every reader takes the two alike, but a tail's length is read
 *   by which of `mm` and `ratio` is there (tail.ts).
 * - A number is written so that it reads back as the same one, with 0 and -0
 *   apart, and a string always in quotes, so 2 and "2" are two.
 * - A typed array is written as the list of its numbers.
 * It writes plain data, as patterns, libraries and an armature's geometry are.
 * An object that holds itself has no text, and is an error.
 */
export function written(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "number") return Object.is(value, -0) ? "-0" : String(value);
  if (typeof value !== "object" || value === null) return String(value);
  if (Array.isArray(value) || ArrayBuffer.isView(value)) return `[${Array.from(value as ArrayLike<unknown>, (entry) => written(entry)).join()}]`;
  const fields = value as Readonly<Record<string, unknown>>;
  return `{${Object.keys(fields)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${written(fields[key])}`)
    .join()}}`;
}
