/**
 * Turns the raw content files into what the app shows: the libraries, and each
 * pattern either validated with its armature, or failed with its issues. Pure:
 * the files themselves are read in content-files.ts.
 */
import {
  ArmatureLibraryFile,
  checkLibraries,
  MaterialLibraryFile,
  validatePattern,
  type Armature,
  type ArmatureLibrary,
  type Issue,
  type MaterialLibrary,
  type Pattern,
} from "@hnyta/schema";

export interface LoadedPattern {
  readonly ok: true;
  /** The file the pattern came from, such as "pheasant-tail-nymph-bh.json". */
  readonly file: string;
  readonly pattern: Pattern;
  readonly armature: Armature;
  /** Warnings from the checks. Errors would have failed the pattern. */
  readonly warnings: readonly Issue[];
}

export interface FailedPattern {
  readonly ok: false;
  readonly file: string;
  readonly issues: readonly Issue[];
}

export type PatternEntry = LoadedPattern | FailedPattern;

export interface Content {
  readonly armatures: ArmatureLibrary;
  readonly materials: MaterialLibrary;
  /** One entry per pattern file, sorted by file name. */
  readonly patterns: readonly PatternEntry[];
}

function zodIssues(prefix: string, error: { issues: readonly { path: readonly PropertyKey[]; message: string }[] }): Issue[] {
  return error.issues.map((issue) => ({
    level: "error" as const,
    path: [prefix, ...issue.path.map(String)].join("."),
    message: issue.message,
  }));
}

export function loadContent(
  rawArmatures: unknown,
  rawMaterials: unknown,
  rawPatterns: Readonly<Record<string, unknown>>,
): Content {
  const files = Object.keys(rawPatterns).sort();
  const armatureFile = ArmatureLibraryFile.safeParse(rawArmatures);
  const materialFile = MaterialLibraryFile.safeParse(rawMaterials);
  const armatures: ArmatureLibrary = armatureFile.success ? armatureFile.data.armatures : {};
  const materials: MaterialLibrary = materialFile.success ? materialFile.data.materials : {};

  const libraryIssues: Issue[] = [
    ...(armatureFile.success ? [] : zodIssues("armatures", armatureFile.error)),
    ...(materialFile.success ? [] : zodIssues("materials", materialFile.error)),
    ...(armatureFile.success && materialFile.success ? checkLibraries(armatures, materials) : []),
  ].filter((issue) => issue.level === "error");
  if (libraryIssues.length > 0) {
    return { armatures, materials, patterns: files.map((file) => ({ ok: false, file, issues: libraryIssues })) };
  }

  const patterns = files.map((file): PatternEntry => {
    const result = validatePattern(rawPatterns[file], armatures, materials);
    if (!result.ok) return { ok: false, file, issues: result.issues };
    const armature = armatures[result.pattern.armature.model];
    if (!armature) {
      // validatePattern already refuses an unknown armature; this keeps the types honest.
      return { ok: false, file, issues: [{ level: "error", path: "armature.model", message: "unknown armature" }] };
    }
    return { ok: true, file, pattern: result.pattern, armature, warnings: result.issues };
  });
  return { armatures, materials, patterns };
}
