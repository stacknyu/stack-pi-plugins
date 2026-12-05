---
description: Plan a large task, ask its questions, then hand it to a queue of Claude Code workers
argument-hint: <what to build> | resume <slug>
allowed-tools: Bash(node:*)
---
!`node "${CLAUDE_PLUGIN_ROOT}/claude.mjs" plan "$ARGUMENTS"`

Follow the planning instructions above. Ask the user every open question before the handoff.
