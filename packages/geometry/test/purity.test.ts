/**
 * The geometry package must stay free of rendering code, clocks, randomness
 * and engine-dependent math. These tests read its source files to check.
 *
 * It is a text scan, not a parser. It is strict where that is cheap: every
 * file under src must be a .ts file, imports may only name a sibling file or
 * the schema package, and the word Math may only appear in front of a member
 * that every engine computes exactly. Comments are removed first, in one pass
 * that knows about strings, so a comment marker inside a string or inside
 * another comment hides nothing. An escape is a backslash and the character
 * after it, or a backslash and a CR LF, which is one line continuation. Known
 * limits: a regular expression literal that holds a quote or a comment marker
 * can confuse that pass, and so can a template literal with a backtick inside
 * a ${} substitution. The import scan can be misled by a string that holds
 * import or export and a quote of the other kind, followed by a string that
 * holds that quote and then from and an allowed name.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const packageDir = fileURLToPath(new URL("..", import.meta.url));
const srcDir = join(packageDir, "src");

/** Every file under a directory, whatever its extension. */
function allFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? allFiles(full) : [full];
  });
}

/**
 * Source with each comment turned into a space, so that prose about a banned
 * name is not a violation, and a comment between two words still parts them,
 * as it does for TypeScript.
 */
const withoutComments = (source: string): string =>
  source.replace(/("(?:\\(?:\r\n|[\s\S])|[^"\\\n])*"|'(?:\\(?:\r\n|[\s\S])|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)|\/\/.*$|\/\*[\s\S]*?\*\//gm, (_match, text: string | undefined) => text ?? " ");

/**
 * A module name in double or single quotes, read up to the quote it opened with.
 * A name that holds the other kind of quote is read whole, so "./a'/../../x" is
 * not mistaken for "./a". A name with a backslash in it, an escape or a line
 * continuation, is read as written, backslash and all, so it never passes as
 * an allowed name.
 */
const NAME = `(?:"((?:\\\\(?:\\r\\n|[\\s\\S])|[^"\\\\\\n])+)"|'((?:\\\\(?:\\r\\n|[\\s\\S])|[^'\\\\\\n])+)')`;

/** Module names a source text imports, in any of the forms TypeScript allows with a plain quoted name. */
function importsOf(code: string): string[] {
  const found: string[] = [];
  // A from clause counts only after import or export, so a string "from" in code (a step's from and to) is not an import.
  // Between them it may cross quoted names, escapes and line continuations included, as in
  // import { "a name" as name } from "...", but not a semicolon.
  const patterns = [
    new RegExp(`\\b(?:import|export)\\b(?:[^;"'\`]|"(?:\\\\(?:\\r\\n|[\\s\\S])|[^"\\\\\\n])*"|'(?:\\\\(?:\\r\\n|[\\s\\S])|[^'\\\\\\n])*')*?\\bfrom\\s*${NAME}`, "g"),
    new RegExp(`\\bimport\\s*${NAME}`, "g"),
    new RegExp(`\\bimport\\s*\\(\\s*${NAME}\\s*\\)`, "g"),
    new RegExp(`\\brequire\\s*\\(\\s*${NAME}\\s*\\)`, "g"),
  ];
  for (const pattern of patterns) for (const match of code.matchAll(pattern)) found.push((match[1] ?? match[2])!);
  return found;
}

/** A file beside this one in src (no way up and out of the package), or the schema package. */
const allowedImport = (name: string): boolean => /^\.\/[\w-]+$/.test(name) || name === "@hnyta/schema";

/**
 * The members of Math that ECMAScript requires to be exact. Everything else on Math is refused.
 * imul is one of them: the language defines it as a product of two whole numbers modulo 2^32, with nothing left to the engine.
 */
const EXACT_MATH = "PI|sqrt|abs|min|max|floor|ceil|round|trunc|sign|fround|imul";

const BANNED: readonly { what: string; pattern: RegExp }[] = [
  { what: "an import whose target is not a plain quoted name", pattern: /\b(import|require)\s*\(\s*(?!(?:"[^"`\n]*"|'[^'`\n]*')\s*\))/ },
  { what: "a triple-slash reference", pattern: /^\s*\/\/\/\s*<reference\b/m },
  { what: "a browser global", pattern: /\b(document|window|navigator|requestAnimationFrame|HTMLElement|OffscreenCanvas|WebGL\w*|THREE)\b/ },
  { what: "a clock", pattern: /\b(Date|performance|setTimeout|setInterval|process)\b/ },
  { what: "a source of randomness", pattern: /\bcrypto\b/ },
  // Only + - * / and Math.sqrt give the same bits on every engine. Trigonometry goes through sinCos.
  // Refusing every other mention of Math also catches Math["sin"], const { sin } = Math and const M = Math.
  { what: "Math outside its exact members", pattern: new RegExp(`\\bMath\\b(?!\\s*\\.\\s*(?:${EXACT_MATH})\\b)`) },
  { what: "the ** operator, which is Math.pow", pattern: /\*\*/ },
];

function violations(source: string): string[] {
  const code = withoutComments(source);
  return [
    ...importsOf(code).filter((name) => !allowedImport(name)).map((name) => `imports "${name}"`),
    // The triple-slash reference is itself a comment, so that one pattern reads the raw source.
    ...BANNED.filter(({ what, pattern }) => pattern.test(what === "a triple-slash reference" ? source : code)).map(({ what }) => `uses ${what}`),
  ];
}

describe("the geometry package has no rendering imports", () => {
  const files = allFiles(srcDir);

  it("finds the source files, and every one of them is a .ts file the scan reads", () => {
    expect(files.length).toBeGreaterThanOrEqual(7);
    expect(files.filter((file) => !file.endsWith(".ts") || file.endsWith(".d.ts")).map((file) => file.slice(packageDir.length))).toEqual([]);
  });

  it.each(files.map((file) => ({ file: file.slice(packageDir.length) })))("$file imports only its own files and @hnyta/schema, and uses nothing banned", ({ file }) => {
    expect(violations(readFileSync(join(packageDir, file), "utf8"))).toEqual([]);
  });

  it("depends on nothing but the schema package", () => {
    const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
    expect(manifest.dependencies).toEqual({ "@hnyta/schema": "workspace:*" });
    expect(manifest.devDependencies).toBeUndefined();
    expect(manifest.peerDependencies).toBeUndefined();
    expect(manifest.optionalDependencies).toBeUndefined();
  });
});

describe("the scanner itself catches what it is meant to catch", () => {
  const caught: readonly [source: string, expected: string][] = [
    [`import * as three from "three";`, `imports "three"`],
    [`import { useFrame } from '@react-three/fiber'`, `imports "@react-three/fiber"`],
    [`import "react";`, `imports "react"`],
    [`import type { Scene } from "three";`, `imports "three"`],
    [`export * from "three";`, `imports "three"`],
    [`export { Scene } from "three";`, `imports "three"`],
    [`import {\n  Scene,\n  type Mesh,\n} from "three";`, `imports "three"`],
    [`const ends = ["from", "to"];\nimport { from } from "three";`, `imports "three"`],
    [`import { "Scene" as Scene } from "three";`, `imports "three"`],
    [`export { 'default' as React } from 'react';`, `imports "react"`],
    [`import/**/{ Scene } from "three";`, `imports "three"`],
    [`import/**/three from "three";`, `imports "three"`],
    [`import/**/"three";`, `imports "three"`],
    [`import { "a\\"b" as Scene } from "three";`, `imports "three"`],
    [`export { 'it\\'s' as React } from 'react';`, `imports "react"`],
    [`import { "a\\\nb" as Scene } from "three";`, `imports "three"`],
    [`import { 'a\\\nb' as Scene } from "three";`, `imports "three"`],
    [`import { z } from "./a'/../../../schema/node_modules/zod";`, `imports "./a'/../../../schema/node_modules/zod"`],
    [`import { z } from './a"/../../../schema/node_modules/zod';`, `imports "./a"/../../../schema/node_modules/zod"`],
    [`import "./a'/../../../../apps/web/src/scene";`, `imports "./a'/../../../../apps/web/src/scene"`],
    [`const z = require("./a'/../../../schema/node_modules/zod");`, `imports "./a'/../../../schema/node_modules/zod"`],
    [`const three = await import("./a'/../../../../node_modules/three");`, `imports "./a'/../../../../node_modules/three"`],
    [`import { Scene } from "\\u0074hree";`, `imports "\\u0074hree"`],
    [`import * as t from "thr\\\nee";`, `imports "thr\\\nee"`],
    [`import "thr\\\nee";`, `imports "thr\\\nee"`],
    [`export * from 'thr\\\nee';`, `imports "thr\\\nee"`],
    // A backslash and a CR LF are one line continuation, as a checkout with Windows line ends writes them.
    [`import * as t from "thr\\\r\nee";`, `imports "thr\\\r\nee"`],
    [`import "thr\\\r\nee";`, `imports "thr\\\r\nee"`],
    [`export * from 'thr\\\r\nee';`, `imports "thr\\\r\nee"`],
    [`import { "a\\\r\nb" as Scene } from "three";`, `imports "three"`],
    [`import { 'a\\\r\nb' as Scene } from "three";`, `imports "three"`],
    [`import three = require("three");`, `imports "three"`],
    [`const three = await import("three");`, `imports "three"`],
    [`const three = require("three");`, `imports "three"`],
    [`import { scene } from "../../../apps/web/src/scene";`, `imports "../../../apps/web/src/scene"`],
    [`import { z } from "../../schema/node_modules/zod";`, `imports "../../schema/node_modules/zod"`],
    [`import { machine } from "../../fsm/src/index";`, `imports "../../fsm/src/index"`],
    [`import { helper } from "./nested/helper";`, `imports "./nested/helper"`],
    ["const three = await import(`three`);", "uses an import whose target is not a plain quoted name"],
    ["const three = require(`three`);", "uses an import whose target is not a plain quoted name"],
    [`const three = await import(name);`, "uses an import whose target is not a plain quoted name"],
    [`const three = await import("thr" + "ee");`, "uses an import whose target is not a plain quoted name"],
    [`/// <reference types="three" />`, "uses a triple-slash reference"],
    [`document.body.append(canvas);`, "uses a browser global"],
    [`const canvas = new OffscreenCanvas(1, 1);`, "uses a browser global"],
    [`const scene = new THREE.Scene();`, "uses a browser global"],
    [`const t = performance.now();`, "uses a clock"],
    [`const t = process.hrtime.bigint();`, "uses a clock"],
    [`const t = new Date();`, "uses a clock"],
    [`crypto.getRandomValues(bytes);`, "uses a source of randomness"],
    [`const x = Math.random();`, "uses Math outside its exact members"],
    [`const y = Math.sin(1);`, "uses Math outside its exact members"],
    [`const y = Math.atan2(1, 2);`, "uses Math outside its exact members"],
    [`const y = Math.hypot(1, 2);`, "uses Math outside its exact members"],
    [`const y = Math.asinh(1);`, "uses Math outside its exact members"],
    [`const y = Math.acosh(1);`, "uses Math outside its exact members"],
    [`const y = Math.atanh(1);`, "uses Math outside its exact members"],
    [`const y = Math["sin"](1);`, "uses Math outside its exact members"],
    [`const y = Math?.sin(1);`, "uses Math outside its exact members"],
    [`const { sin, cos } = Math;`, "uses Math outside its exact members"],
    [`const M = Math;`, "uses Math outside its exact members"],
    [`const y = globalThis.Math.cos(1);`, "uses Math outside its exact members"],
    [`const z = 2 ** 3;`, "uses the ** operator, which is Math.pow"],
    // A comment marker inside a line comment or a string must not hide the code up to the next block comment.
    [`// see packages/*/src for the callers\nconst y = Math.sin(1);\n/** doc */\nexport const z = 1;`, "uses Math outside its exact members"],
    [`const glob = "src/*";\nconst y = Math.sin(1);\n/** doc */\nexport const z = 1;`, "uses Math outside its exact members"],
    [`const glob = 'src/*';\nconst t = Date.now();\n/** doc */\nexport const z = 1;`, "uses a clock"],
    ["const glob = `src/*`;\nimport * as three from \"three\";\n/** doc */\nexport const z = 1;", `imports "three"`],
    [`const url = "http://example.test"; const y = Math.random();`, "uses Math outside its exact members"],
    // A line continuation inside a string does not end it, so a comment marker on the line after it hides nothing.
    [`const s = "a\\\n/*"; const y = Math.sin(1); /* */`, "uses Math outside its exact members"],
    [`const s = 'a\\\n/*'; const y = Math.sin(1); /* */`, "uses Math outside its exact members"],
    ["const s = `a\\\n/*`; const y = Math.sin(1); /* */", "uses Math outside its exact members"],
    [`const s = "a\\\r\n/*"; const y = Math.sin(1); /* */`, "uses Math outside its exact members"],
    [`const s = 'a\\\r\n/*'; const y = Math.sin(1); /* */`, "uses Math outside its exact members"],
  ];

  it.each(caught.map(([source, expected]) => ({ source, expected })))("$source", ({ source, expected }) => {
    expect(violations(source)).toEqual([expected]);
  });

  it("and lets clean code through", () => {
    expect(violations(`// Math.sin is banned\nimport { a } from "./a";\nimport type { Armature } from "@hnyta/schema";\nconst r = Math.sqrt(2) * Math.PI;`)).toEqual([]);
    expect(violations(`const n = Math.max(1, Math.ceil(x)) + Math.min(Math.floor(x), Math.round(x)) + Math.abs(x);`)).toEqual([]);
    expect(violations(`/* document, window and Date in a comment are prose */ export const one = 1;`)).toEqual([]);
    expect(violations(`for (const [name, value] of [["from", params.from], ["to", params.to]]) check(name, value);`)).toEqual([]);
  });
});
