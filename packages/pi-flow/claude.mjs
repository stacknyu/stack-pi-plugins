#!/usr/bin/env node
// pi-flow for Claude Code: the same planner, handoff and queue as the Pi extension, with workers run as `claude -p`.
import { registerHooks } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Claude Code installs carry no node_modules: the two Pi imports extension.ts needs are answered here.
// Thinking levels come from CLAUDE_MODELS below; `Type` is only used when Pi loads the extension.
const STUBS = {
	"@earendil-works/pi-ai": "export const getSupportedThinkingLevels = (m) => m.thinkingLevels ?? [];",
	typebox: "export const Type = {};",
};
registerHooks({
	resolve: (spec, ctx, next) => (STUBS[spec] ? { url: `data:text/javascript,${encodeURIComponent(STUBS[spec])}`, shortCircuit: true } : next(spec, ctx)),
});

/** Anthropic list prices in USD per million tokens, as of 2026-11-03. Cache write = 5-minute TTL (1.25x input). */
export const CLAUDE_PRICES_AT = "2026-11-03";
const EFFORT = ["low", "medium", "high", "xhigh", "max"];
export const CLAUDE_MODELS = [
	{ id: "claude-fable-5-2", cost: { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10 } },
	{ id: "claude-opus-5-5", cost: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 } },
	{ id: "claude-sonnet-5-5", cost: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 } },
	// prompts over 100k tokens cost $0.50 / $2.50
	{ id: "claude-haiku-5-5", cost: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 } },
].map((m) => ({ provider: "anthropic", thinkingLevels: EFFORT, ...m }));

const { handoff, planPrompt, control, liveLines, itemText, overviewText, problemText, makeSlug, taskFile } = await import("./extension.ts");
const { DEFAULTS, DIR, ensureDir, git, loadJson, readConfig, usageSummary, usageLine } = await import("./runner.mjs");
const { FLOW_DIR, TASKS_DIR, exclude } = await import("./setup.mjs");

const SELF = fileURLToPath(import.meta.url);
const CLI = SELF.replaceAll("\\", "/"); // forward slashes work in every shell, Git bash on Windows included
const HELP = `pi-flow for Claude Code

  plan <request>            create the task folder and print the planning instructions
  plan resume <slug>        print the planning instructions again for a task still being planned
  handoff <slug>            validate the plan, run its checks once, commit it and start the queue
  status (default)          where the queue stands, with tokens and cost
  overview                  counts, failures, parked and open items
  log <id>                  one item: status, usage, commit, last result
  report | problem          the end-of-run report | the last runner problem
  usage                     tokens and cost, total and per item
  start | stop | pause      control the queue
  retry|recheck|rerun|unpark|next|skip [ids]
  answer <ids> <text>       your decision for blocked items; they run again
  parallel <n>              how many items at once`;

/** Pi's config gets harness "claude" before the runner starts, so workers, checks and the manager run as Claude Code. */
function useClaude(cwd) {
	const file = join(cwd, DIR, "config.json");
	const cfg = loadJson(file, {});
	if (cfg.harness === "claude") return;
	mkdirSync(join(cwd, DIR), { recursive: true });
	writeFileSync(file, `${JSON.stringify({ configVersion: DEFAULTS.configVersion, ...cfg, harness: "claude" }, null, 2)}\n`);
}

function planText(cwd, slug, request) {
	return planPrompt(cwd, slug, request, CLAUDE_MODELS)
		.replace(/call the task_handoff tool on its own with slug "[^"]+"/, `run \`node "${CLI}" handoff ${slug}\` on its own`)
		.replace("model=Pi default", "model=Claude Code default")
		.replaceAll("task_handoff", "the handoff command");
}

async function main(cwd, [cmd = "status", ...rest]) {
	const text = rest.join(" ").trim();
	if (cmd === "plan") {
		if (!text) return "Usage: plan <request> | plan resume <slug>";
		if (/^resume\s+\S+$/.test(text)) return main(cwd, text.split(/\s+/));
		if ((await git(cwd, "rev-parse", "--is-inside-work-tree")).out.trim() !== "true") return "This folder is not a git repository.";
		await ensureDir(cwd);
		await exclude(cwd, `${FLOW_DIR}/`);
		const slug = makeSlug(cwd, text);
		mkdirSync(join(cwd, TASKS_DIR, slug, "map"), { recursive: true });
		writeFileSync(taskFile(cwd, slug), `${JSON.stringify({ slug, request: text, createdAt: new Date().toISOString(), status: "planning", harness: "claude" }, null, 2)}\n`);
		return planText(cwd, slug, text);
	}
	if (cmd === "resume") {
		const t = loadJson(taskFile(cwd, text), null);
		if (!t) return `No task "${text}".`;
		if (t.status !== "planning") return `Task ${text} was already handed to the queue. Use status, or retry + start for failed items.`;
		return `Continue planning task ${text}: read ${TASKS_DIR}/${text}/ (what exists so far), then carry on with the steps below.\n\n${planText(cwd, text, t.request)}`;
	}
	if (cmd === "handoff") {
		useClaude(cwd);
		const model = CLAUDE_MODELS.find((m) => `anthropic/${m.id}` === readConfig(cwd).model) ?? CLAUDE_MODELS[1];
		const r = await handoff(cwd, text, { model, modelRegistry: { getAvailable: () => CLAUDE_MODELS }, ui: { setStatus() {} } });
		return r.text.replaceAll("task_handoff", "the handoff command").replace("The live panel below shows progress; /task status for a summary.", "/queue status shows progress.");
	}
	if (cmd === "status") {
		const used = usageLine(usageSummary(cwd));
		const p = problemText(cwd);
		return `${liveLines(cwd).join("\n")}${used ? `\n\nusage: ${used}` : ""}${p ? `\n\nLast problem:\n${p}` : ""}`;
	}
	if (cmd === "overview") return overviewText(cwd);
	if (cmd === "log") return text ? itemText(cwd, text) : "Usage: log <id>";
	if (cmd === "problem") return problemText(cwd, 200) || "No recorded problem.";
	if (cmd === "report") {
		const f = join(cwd, DIR, "report.md");
		return existsSync(f) ? readFileSync(f, "utf8").trim() : overviewText(cwd);
	}
	if (cmd === "usage") {
		const u = usageSummary(cwd);
		const rows = Object.entries(u.items).sort((a, b) => b[1].cost - a[1].cost).map(([id, x]) => `  ${id}: ${usageLine(x)}`);
		return [`total: ${usageLine(u) || "nothing yet"}`, ...rows].join("\n");
	}
	if (cmd === "answer") {
		const [ids, ...words] = rest;
		return words.length ? control(cwd, { action: "answer", ids: ids.split(","), text: words.join(" ") }) : "Usage: answer <id[,id]> <your decision>";
	}
	if (["start", "stop", "pause"].includes(cmd)) {
		if (cmd === "start") useClaude(cwd);
		return control(cwd, { action: cmd });
	}
	if (cmd === "parallel") return control(cwd, { action: cmd, value: Number(rest[0]) });
	if (["retry", "recheck", "rerun", "unpark", "next", "skip"].includes(cmd)) {
		const ids = rest.join(",").split(",").filter(Boolean);
		if (cmd === "skip" && !ids.length) return "Usage: skip <ids>";
		if (cmd === "retry") useClaude(cwd);
		return control(cwd, { action: cmd, ids });
	}
	return HELP;
}

if (process.argv[1] === SELF) console.log(await main(process.cwd(), process.argv.slice(2)));
export { main };
