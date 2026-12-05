---
description: The pi-flow queue - status, usage (tokens and cost), log <id>, start, stop, retry, answer, parallel
argument-hint: status | usage | log <id> | start | stop | pause | retry [ids] | answer <ids> <text> | skip <ids> | parallel <n>
allowed-tools: Bash(node:*)
---
!`node "${CLAUDE_PLUGIN_ROOT}/claude.mjs" $ARGUMENTS`

Show the output above to the user as it is. Run no other queue command unless they ask.
