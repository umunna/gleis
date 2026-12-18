# Principles: building persistent agents

Source: LangChain, "Building Persistent Agents", 8 December 2026, by Sydney Runkle, Victor Moreira, Harrison Chase and Nathan Drezner. https://www.langchain.com/blog/building-persistent-agents

Saved 2026-12-18 at the user's request, as principles for our agent. Paraphrased, not quoted. Sections A to F come from the article's text. Section G comes from a summary of the later part of the page, which could not be read word for word: check it against the article before relying on it.

## A. What a persistent agent is

1. It works toward a goal that lasts beyond a single run, not just a task that ends when done.
2. It is always on.
3. It gets better from past runs.
4. It works with several people and on several surfaces.
5. Judge its behaviour three ways: **designed** (the harness and a reliable runtime), **observed** (traces, evaluations, analysis), **governed** (permissions and limits enforced by code, not by asking nicely).

## B. Goal-oriented

6. Give the goal a measurable target and metrics the agent can track, so it can see its progress and correct itself.
7. Build domain knowledge step by step: the agent acts, a person corrects it, and it remembers the correction next time.
8. Scope the agent so its work is easy to review, which makes feedback easy to give.
9. Handle alignment three ways: the model's training, observability that catches loopholes early, and governance that blocks destructive actions.

## C. Always on

10. Event-driven: it starts work on real-world events or schedules, not only on prompts.
11. Highly available: it stays reachable and steerable while it works in the background.
12. Proactive: it schedules its own check-ins, through a heartbeat (a run at fixed intervals with general goal instructions) and a scheduler it uses for its own runs.

## D. Improves over time

13. It saves what it learns in one session and uses it in the next.
14. It learns from four signals: seed knowledge, feedback, outcomes, and discovery.
15. Memory is stored as files: models read and edit files well, and people can audit them.
16. Memory is curated: keep what matters, remove stale or contradictory entries. A scheduled background run over recent traces ("dreaming") updates it.

## E. Many people, many surfaces

17. Several people may use it in one session. Work out tools and credentials from the context and the participants, since each message may come from a different person.
18. Keep tools that act as one person (such as sending email) switched off in shared spaces.
19. Make it reachable on several surfaces. Keep its state outside any one surface, so something started in one place can continue in another.
20. The pillars depend on each other: goals need event-driven wake-ups, alignment needs learning from feedback, and multi-surface only feels always-on if the experience is consistent everywhere.

## F. Designed behaviour

21. Split the design into the **harness** (how it behaves once started) and the **infrastructure** (how it is started and run: runtime plus environment).
22. Assemble context just in time: summarise near the context limit, move large tool input and output to files, and reveal tools and skills progressively.
23. Use middleware to add deterministic checks and guardrails anywhere in the loop.
24. Let the agent schedule its own runs, and use background subagents so the orchestrator stays available.
25. Scope memory per user, per agent and per organisation.
26. Reconfigure prompt, tools and skills mid-conversation, so the agent only uses what the current user is allowed to use.
27. Stream structured events, so any client can follow a conversation.
28. Runtime: APIs to start conversations and runs, a cron-style scheduler, interactive runs ahead of background runs, a decided policy for messages that arrive mid-run, and durable execution so work survives outages.

## G. Observed and governed behaviour (from a summary; unverified)

29. Designed, observed and governed behaviour work as one system.
30. Queue work by default; a new message may interrupt the active run.
31. Save progress and pending approvals outside the process, and cap retries.
32. Keep client connections separate from execution.
33. Keep governance outside prompts. It should answer: which agents exist, who they act for, what they may do, how to stop them, and what they did.
34. Give each agent its own identity, with credentials kept outside its environment.
35. Enforce spending caps, policies and network allowlists at the model, tool and sandbox boundaries.

Failure modes the article names: reward hacking (an agent told to remove all bugs deletes the code); a tool acting as one person reaching a colleague's inbox in a shared channel; corrections duplicated across many per-account agents. From the summary only: looping on broken tools, retry loops burning budget, prompt injection leaking long-lived keys, behaviour drifting as memory changes, shared keys hiding which agent acted.

## How these apply to our agent

Our working reading, for the team to confirm. Not from the article.

- **Goal (6):** the traveller reaches the destination knowing what to do, with any refund claim prepared. Measurable: a route chosen, the traveller told, the contact told, the claim ready.
- **Event-driven and proactive (10, 12):** "Watch this train" already polls every minute. Make it the agent's heartbeat: it wakes on a delay or cancellation, not only when asked.
- **Governed by code (5, 9, 23, 33):** the refund rules stay in code (`calcRefund`). Sending a claim, messaging a contact or anything that costs money needs the traveller's confirmation, enforced in code, not in the prompt.
- **Many surfaces (19):** a session that starts on a station kiosk continues on the phone after the QR scan, so the state lives on the server, not in the kiosk.
- **Shared spaces (17, 18):** a kiosk is a shared device. Tools that act as the traveller (texting their contact, starting a claim) run only after the traveller confirms, and nothing personal stays on the kiosk afterwards.
- **Memory as files (15, 25):** per-traveller preferences (step-free, language, who to tell) only with consent. Station knowledge, such as which lifts tend to fail, lives at the organisation level.
- **Structured events (27):** the server already streams each step as an event, which suits kiosk, phone and judges' screen alike.
- **Durable execution (28, 31):** a watched train must survive a server restart, so the watch state and pending approvals are saved, not held in memory.
- **Observed (5):** keep tracing every decision (the README plans Langfuse) and use the traces to check the agent's choices.
