---
name: ship-loop
description: Runs a Delay Rescue change through the agent graph - design gate, build and review loop, optimize loop. Use when asked to build, change or improve the app with the agents.
---

# Ship loop

You, the main session, run this graph and start each agent. Agents report back to you; they do not start each other.

```mermaid
flowchart TD
  T[Task] --> Q{Does it change the UI?}
  Q -- yes --> D[designer: board]
  D --> U{User approves?}
  U -- not yet, with feedback --> D
  U -- approved --> B[builder]
  Q -- no --> B
  B --> R[reviewer]
  R -- changes needed, up to 3 rounds --> B
  R -- pass --> O[optimizer]
  O -- code changed, up to 2 rounds --> R2[reviewer]
  R2 -- pass --> O
  R2 -- changes needed --> B
  O -- no further gain --> H[Report to user]
```

## Loops

| Loop | Repeats | Ends when | Limit |
|---|---|---|---|
| Design | designer, then the user's feedback | the user approves in chat | none, the user decides |
| Build | builder, then reviewer | reviewer returns `PASS` | 3 rounds |
| Optimize | optimizer, then reviewer | no measured gain | 2 rounds |

When a loop reaches its limit, stop and show the user what is still failing. Do not lower the bar to get out.

## Rules

1. Read `lotse/design/direction.md` before UI work. Without `Status: approved`, only the designer may run.
2. Give each agent the task, the files and what done looks like. Pass the reviewer's findings to the builder word for word.
3. One agent writes files at a time.
4. Skip the optimizer for docs, copy and one-line fixes.
5. Check an agent's claim against the diff or the output before you repeat it.
6. Commit, push or deploy only when the user asks.
