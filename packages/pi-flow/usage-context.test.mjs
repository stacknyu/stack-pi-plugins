import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sharedContext, usageSummary, usageLine } from "./runner.mjs";

test("every worker prompt starts with the same task documents, without AGENTS.md", () => {
	const repo = mkdtempSync(join(tmpdir(), "pi-flow-shared-"));
	mkdirSync(join(repo, ".tasks/t"), { recursive: true });
	writeFileSync(join(repo, "AGENTS.md"), "loaded by the harness");
	writeFileSync(join(repo, ".tasks/t/brief.md"), "the brief");
	writeFileSync(join(repo, ".tasks/t/rules.md"), "x".repeat(70_000));
	const c = { readFirst: "AGENTS.md, .tasks/t/brief.md, .tasks/t/rules.md and .tasks/t/missing.md" };
	const shared = sharedContext(repo, c);
	assert.equal(shared, sharedContext(repo, c));
	assert.match(shared, /===== \.tasks\/t\/brief\.md =====\nthe brief/);
	assert.doesNotMatch(shared, /loaded by the harness/);
	assert.doesNotMatch(shared, /rules\.md/, "a file over the cap is left for the worker to read");
	assert.equal(sharedContext(repo, { readFirst: "AGENTS.md" }), "");
});

test("usage adds up every session's tokens and cost per item, and re-reads a session only when it grew", () => {
	const repo = mkdtempSync(join(tmpdir(), "pi-flow-usage-"));
	const dir = join(repo, ".pi-queue", "sessions");
	mkdirSync(dir, { recursive: true });
	const turn = (input, cacheRead, cost) => JSON.stringify({ type: "message", message: { role: "assistant", provider: "p", model: "m", usage: { input, output: 10, cacheRead, cacheWrite: 5, cost: { total: cost, totalFromProvider: false } } } });
	const file = join(dir, "a.jsonl");
	writeFileSync(file, [JSON.stringify({ type: "session_info", name: "queue A01: do it" }), turn(100, 900, 0.5), ""].join("\n"));
	writeFileSync(join(dir, "b.jsonl"), [JSON.stringify({ type: "session_info", name: "queue B02: other" }), turn(50, 0, 0.25), ""].join("\n"));
	let u = usageSummary(repo);
	assert.equal(u.turns, 2);
	assert.equal(u.items.A01.cacheRead, 900);
	assert.equal(u.items.B02.cost, 0.25);
	assert.equal(u.billed, false);
	appendFileSync(file, `${turn(100, 900, 0.5)}\n`);
	u = usageSummary(repo);
	assert.equal(u.items.A01.turns, 2);
	assert.equal(u.cost, 1.25);
	assert.match(usageLine(u), /^3 model turns · input 2k \(88% from cache\) · cache writes 15 · output 30 · \$1\.25 at catalog prices$/);
	assert.equal(usageLine(undefined), "");
});
