# Changelog

## 0.7.0

- pi-flow 1.11.0: generated fix jobs stay within the file limit (findings sharing a fixture run in sequence instead of merging), one admission check for every generated job, generated items inherit focused checks, `[produces]` outputs, never-started items reopen by themselves, `amend`, effective settings at handoff, clearer progress posts.

## 0.6.0

- pi-flow 1.10.0: failed items are reworked from the code (rewritten, made to wait for what they lack, or given up with the reason) instead of retried unchanged; scope widening under full autonomy; background items run on `parallel` shared `pi --mode rpc` processes without MCP servers or subagents, instead of a new pi per turn; `parallel` caps agent sessions overall. Adds a test against the real Pi CLI.

## 0.5.0

- pi-flow 1.9.0: your parallelism as the ceiling, `[readonly]` items, releasing dependents of exhausted items, stronger retries, scaled repair budget, stray-process/simulator cleanup and a memory guard, progress reports and manager mode in the planning chat.

## 0.4.2

- pi-flow 1.8.2 / pi-check 1.2.1: fixes from the independent review (safe recovery, Web liveness, no truncated splits, reserved growth, config carry-over, retry correctness). Test fixes: a leaking `fetch` mock in `runner.test.mjs`, and `tests/package.test.mjs` resolves `playwright-core` through `playwright`.

## 0.4.1

- pi-flow 1.8.1: fixes items passing as DONE after dropping work to fit a size cap (no squeeze-to-fit fix round, lockfiles excluded from size, DONE confirmation, escape-hatch lint, config reset at handoff, checks always run).

## 0.4.0

- pi-flow 1.8.0: provider-outage waiting, autonomous decisions with a decision log, in-run slot recovery, merge checks outside the lock, overtime turn, start retries, persistent manager mode.

## 0.3.0

- pi-flow 1.7.0: bounded queue growth, WAITING/ALREADY DONE/BLOCKED kinds, automatic reconciliation of interrupted workers, model-free restarts and transient retries, plan limits/tiers and a plan lint at handoff, manager `answer`/`limits`/`skip`.
- pi-check 1.2.0: flaky-test reruns, measured scheduling lanes, tsgo, low-priority speculation.

## 0.2.0

- pi-flow: automatic isolated manager with a detached, no-model health tick and bounded approved-scope recovery; durable controls, explicit resume, worker quarantine and preserved failure work.
- pi-flow: reject dependency cycles and conflicting tags; prioritize critical-path prerequisites without serializing independent work; expose installed pi-check in worker worktrees.
- pi-check: correct shared-result invalidation and cancellation, reserve capacity for staggered heavy jobs, and preserve Go execution semantics and language-specific inputs. Fix symlinked CLI entrypoints and isolated-profile discovery.
- Add temporary-repository, fake-agent, real-resource-loader and native package-update regressions. No active installations are migrated automatically.
- Document Pi-native update notifications, explicit updates and versioned extension changelogs.
- Remove GitHub Actions CI; verification remains available locally through `pnpm test` and pi-check.

## 0.1.0

- First standalone collection of Stacknyu's Pi plugins.
- Includes pi-flow (task planning and queued implementation) and pi-check (shared, cached verification), with their existing tests and skills.
- Adds Git installation, local development instructions, and CI.
- Uses the documented TypeBox import for standalone Node tests and Pi loading.
