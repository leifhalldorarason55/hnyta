# Hnýta

A fly-tying learning and design app for iOS, Android and the web. A fly is described once, as a pattern document, and that document drives both the step-by-step 3D player and the designer.

**Status:** pre-prototype. The pattern schema exists. The workspace tooling, the geometry generators and the app do not yet. See `docs/BACKLOG.md`.

## Layout

| Path | What it holds |
|---|---|
| `CLAUDE.md` | Rules for Claude threads working in this repository |
| `docs/DECISIONS.md` | What is decided, provisional and open |
| `docs/ARCHITECTURE.md` | How schema, geometry, layers and the state machine fit together |
| `docs/BACKLOG.md` | The first batch of tasks and the outline after it |
| `docs/PROJECT-INSTRUCTIONS.md` | The text pasted into the Claude project settings |
| `docs/reference/` | The original research report, kept as a historical record |
| `packages/schema/` | Pattern schema (Zod), cross-reference checks and a check script |
| `content/` | Armature and material libraries and the patterns |

## Check the content

Until the workspace has a test runner, and with Zod and tsx available:

```sh
npx tsx packages/schema/check-examples.ts content
```

Every line should say PASS, and the last line should say that all checks passed.

## Caveats

All dimensions in `content/` are placeholders, and the Icelandic strings are drafts that need review by a tier.
