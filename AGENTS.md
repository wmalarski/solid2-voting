# Agent notes

Solid 2.0 (`solid-js` 2.x + `@solidjs/web`): components run once, no re-render. Before editing Solid code, load the `solid-2.0` skill (or read `.agents/skills/solid-2.0/SKILL.md`) and check `node_modules/solid-js/CHEATSHEET.md` for 1.x differences.

- Read props, never destructure (`props.name`); pass values, not accessors (`<Child count={count()} />`).
- `createEffect(compute, apply)` takes two functions.
- Stores use the draft: `setStore(s => { s.user.name = "Ada" })`; no path setters or `produce`.
- Read reactive values in JSX, memos, or effects, never at component top level.
- Never write signals/stores in memos, effect computes, or component bodies; use event handlers, `onSettled`, or actions.
- Use 2.0 imports: `@solidjs/web` (not `solid-js/web`), `solid-js` (not `solid-js/store`).

Checks:

- Lint: `pnpm exec vp check` (`eslint-plugin-solid` `v2-strict`, configured in `lint/config.ts`).
- Dev diagnostics: `pnpm dev` exposes `POST /__solid/diagnostics` (`begin`, `whyDidRun`, `costs`, `end`). Treat every `[CODE]` warning as a defect and follow the `reactivity-diagnostics` skill.
- Verification: use `captureArtifact`/`expectNoDiagnostics` from `@solidjs/diagnostics`; see the `agent-loops` skill.
- Additional solid-skills can be added with `npx skills add lxsmnsyc/solid-skills --agent opencode --skill <name>`.
