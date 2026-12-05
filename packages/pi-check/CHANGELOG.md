# pi-check changelog

## Unreleased

- Runs on Windows: check commands go through Git for Windows' bash, tools are found by their `.exe`/`.cmd` names, Python virtualenvs in `Scripts/`, and timed-out checks end with their process tree.
- Installs as a Claude Code plugin; `/check` runs the CLI.

## 1.2.4

- Type-check failures that name an absolute path (a dependency's file in `node_modules`) are recognised as the same failure in every worktree. Each worktree's root was part of the failure ID, so a pre-existing base failure counted as new and failed unrelated items.

## 1.2.3

- The `pi-check` command is installed again: npm 11 dropped the `./cli.mjs` bin path from 1.2.2.

## 1.2.2

Large runs are no longer slower than the test runner alone.

- **No quadratic bookkeeping.** Each finished unit used to rebuild every unit of its project (two `git ls-files` and a full import scan) and the main checkout's state, all on the broker's one thread: a 9,600-unit run took over an hour and the broker stopped answering. Units are now rebuilt only when files were added or removed; base-branch state is reused for 10 s. A full 867-unit Worker typecheck and test run took 5 min instead of over an hour.
- **No CPU oversubscription.** vitest gets `--maxWorkers` equal to the CPU the broker allocated (unless the project sets it), and test batches hold 250 files instead of 80, so modules are transformed fewer times.
- **A busy broker is not a dead one.** Clients keep pinging for up to a minute before reporting it unresponsive.
- Type-only imports no longer make a test depend on a file; package `exports` resolve to the real file; only the test runner's own config and named setup files are inputs of every test (a deploy config's import closure was the whole app).
## 1.2.1

Fixes from an independent review of 1.2.0.

- **Retries can no longer hide failures.** Every failure of the retry run counts, including tests that passed the first time. A retry that gives no verdict (timeout, crash, no result) makes the unit an error, which is never cached and never passes.
- Flaky tests recovered in earlier retry rounds stay reported, also on units that still fail for another reason. `/check flaky` / `pi-check flaky` list all of them (status shows the top 20 plus `flakyTotal`).
- The retry policy is part of a test unit's cache key.
- Batches only combine units of the same lane, so a measured-heavy unit no longer rides in a fast-lane batch.

## 1.2.0

- **Flaky tests.** A failing test is run once more (Go: only the failed tests; other runners: the failed files). If it passes, the unit passes and the test is reported as flaky; `/check flaky` and `pi-check flaky` list them with counts. `flakyRetries: 0` disables.
- **Measured lanes.** Unit durations are recorded; a unit that has run before uses the fast or heavy lane by its real duration (`fastMs`, default 20 s). An explicit `lane` still wins.
- **tsgo.** Projects that depend on `@typescript/native-preview` are type-checked with `tsgo` (with `--checkers` sized to the job's CPU allocation); `tsgo: false` opts out.
- **Quieter ahead-of-time runs.** Speculative jobs run at the lowest CPU priority and idle I/O (`speculateQos: "low"`); `"background"` confines them to efficiency cores on macOS.

## 1.1.1

- Run command helpers asynchronously so native Pi and Pi Web remain responsive; report failed, killed or truncated command results as warnings.
- Skip invisible status polling in print/JSON mode while retaining native/RPC status support and session-local shutdown behavior.
- Add isolated command and lifecycle compatibility regressions.

## 1.1.0

- First standalone public npm package, `@stacknyu/pi-check`, maintained in the Stack Pi Plugins monorepo. pi-flow is not installed as a dependency.
- Includes shared-result revalidation, cancellation fixes, staggered CPU allocation and Go execution/input correctness from the collection's v0.2.0 release.
- Ships its own Pi extension, skill, CLI, release notes and runtime files; supports independent Pi-managed updates.
