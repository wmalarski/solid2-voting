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
- Unused code/dependencies: `pnpm knip` (configured in `knip.json`).
- Dev diagnostics: `pnpm dev` exposes `POST /__solid/diagnostics` (`begin`, `whyDidRun`, `costs`, `end`). Treat every `[CODE]` warning as a defect and follow the `reactivity-diagnostics` skill.
- Verification: use `captureArtifact`/`expectNoDiagnostics` from `@solidjs/diagnostics`; see the `agent-loops` skill.
- Additional solid-skills can be added with `npx skills add lxsmnsyc/solid-skills --agent opencode --skill <name>`.

## Cloudflare

- Migration plan: `documents/jazz-to-durable-objects-migration.md` describes replacing Jazz with Cloudflare Durable Objects step by step.
- This app deploys as a single Cloudflare Worker via Solid SSR start mode and the Cloudflare Vite plugin. It uses the `cf` CLI 1.0 and typed `cloudflare.config.ts`; do not add Wrangler config files or use Wrangler commands.
- Installed official Cloudflare skills: `cloudflare`, `cf-cli`, `durable-objects`, `agents-sdk`, `workers-best-practices`, `workers-development`, `frameworks-on-cloudflare`. Load the relevant skill before changing Workers config, bindings, Durable Objects, or streaming code.
- After changing bindings or configuration in `cloudflare.config.ts`, regenerate Worker types with `pnpm cf-typegen`.

## Localization

- Translations are an inlang project. Before localization work, read `project.inlang/README.md`. It covers checks, machine translation and editors. It is git-ignored, so search tools may skip it.
- Edit messages in `messages/{locale}.json`. Never edit `src/paraglide/`: Paraglide JS generates it.
- Use `m.message_key()` imports from `~/paraglide/messages.js`; do not add an i18n provider or runtime dictionary.
- Run `pnpm check:i18n` to validate messages. `vp check` lints message access via `paraglide/no-dynamic-message-access`.
