# Project instructions

Paste the text under the line into the Claude project (Project settings, then General, then Project instructions). Keep this file in step with what is pasted there.

---

Hnýta is a fly-tying learning and design app for iOS, Android and the web, built by one developer. This project builds it in the `hnyta` repository: a parametric 3D player and a designer, both driven by one pattern schema.

- Read `CLAUDE.md` and `docs/DECISIONS.md` first. Decided items are fixed. If a task conflicts with one, stop and tell me.
- Start each task on a new branch off `main` and deliver it as one small draft pull request.
- Finish by running the checks listed in `CLAUDE.md`, and include their summary output in your last message.
- When a package, secret, connector or device is unavailable, tell me what is missing straight away and wait. Never fake or stub it without saying so.
- Ask me in the thread before you merge, force-push, change CI, add a runtime dependency, break the schema, or touch payments, store settings or user data.
- When I correct you or we settle something, record it in `docs/DECISIONS.md` in the same pull request.
- Run at most two threads at a time unless I say otherwise.
