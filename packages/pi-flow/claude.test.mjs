import test from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claudeTurn, usageSummary } from "./runner.mjs";
import { CLAUDE_MODELS, main } from "./claude.mjs";

// Stands in for `claude -p --output-format stream-json`: records its arguments and prompt, answers like Claude Code.
const FAKE = `#!/usr/bin/env node
const fs = require("node:fs");
let prompt = "";
process.stdin.on("data", (d) => (prompt += d)).on("end", () => {
	fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ args: process.argv.slice(2), prompt }) + "\\n");
	const out = (o) => process.stdout.write(JSON.stringify(o) + "\\n");
	out({ type: "system", subtype: "init" });
	out({ type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: "a.ts" } }, { type: "text", text: "working" }] } });
	out({ type: "result", result: "DONE a.ts", is_error: false, num_turns: 3, total_cost_usd: 0.42,
		usage: { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 900, cache_creation_input_tokens: 50 },
		modelUsage: { "claude-sonnet-5-5": {} } });
});
`;

test("a Claude Code worker turn reports its reply and activity, records usage, and resumes its session on the next turn", async () => {
	const repo = mkdtempSync(join(tmpdir(), "pi-flow-claude-"));
	writeFileSync(join(repo, "claude.js"), FAKE);
	// Windows starts npm-style .cmd shims, not scripts with a #! line
	const bin = join(repo, process.platform === "win32" ? "claude.cmd" : "claude");
	if (process.platform === "win32") writeFileSync(bin, '@node "%~dp0claude.js" %*\r\n');
	else { writeFileSync(bin, FAKE); chmodSync(bin, 0o755); }
	const log = join(repo, "calls.jsonl");
	const ctx = { repo, pi: bin, env: { ...process.env, FAKE_LOG: log, CLAUDECODE: "1" }, stopRequested: () => false, c: { harness: "claude", model: "anthropic/claude-sonnet-5-5", thinking: "high" } };
	const seen = [];
	const first = await claudeTurn(ctx, repo, "s-1", "queue A01: add it", "do A01", 1, (a) => seen.push(a));
	assert.equal(first.status, "ok");
	assert.equal(first.reply, "DONE a.ts");
	assert.ok(seen.length > 0, "tool calls show up as activity");
	await claudeTurn(ctx, repo, "s-1", "queue A01: add it", "continue", 1);
	const calls = readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l));
	assert.deepEqual(calls[0].args.slice(0, 6), ["-p", "--output-format", "stream-json", "--verbose", "--session-id", "s-1"]);
	assert.ok(calls[0].args.includes("claude-sonnet-5-5") && calls[0].args.includes("--strict-mcp-config"));
	assert.equal(calls[0].prompt, "do A01");
	assert.deepEqual(calls[1].args.slice(4, 6), ["--resume", "s-1"]);
	const u = usageSummary(repo).items.A01;
	assert.equal(u.turns, 2);
	assert.equal(u.cacheRead, 1800);
	assert.equal(u.cost, 0.84);
});

test("the Claude Code CLI plans with the bundled Claude prices and points the planner at its own handoff", async () => {
	const repo = mkdtempSync(join(tmpdir(), "pi-flow-claude-plan-"));
	const { spawnSync } = await import("node:child_process");
	spawnSync("git", ["init", "-q"], { cwd: repo });
	spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "init"], { cwd: repo });
	const text = await main(repo, ["plan", "Add a greeting line"]);
	for (const m of CLAUDE_MODELS) assert.match(text, new RegExp(`anthropic/${m.id}: thinking=low,medium,high,xhigh,max; input=${m.cost.input}, output=${m.cost.output}`));
	assert.match(text, /claude\.mjs" handoff add-greeting-line`/);
	assert.doesNotMatch(text, /task_handoff/);
	assert.match(await main(repo, ["status"]), /queue not running/);
});
