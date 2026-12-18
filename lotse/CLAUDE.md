# Core objective: read this first

This project is an entry for a one-day agent hackathon: Friday 18 December 2026, WU Library & Learning Center (Vienna), about 300 builders.

The brief, as the user pasted it:
> AI agents have come a long way. They use tools, organize information and run entire processes on their own until the job is done and something of value comes out the other end.
> No pitch decks. No slideware. Just agents that work.

Credits handed out on site: all Grok models, Grok Build, Grok Bot and Mazed. The organisers say to spend them all.

What that means for every piece of work here:
- The deliverable is an agent that works end to end on the day: it uses tools, runs the whole process on its own, and produces something of value. A demo of slides or mock-ups does not count.
- Our agent is Lotse (working name, chosen 2026-12-18; earlier Gleo): it takes a traveller's trip problem, on any mode, through to an outcome: a new route, the compensation owed with claims prepared, a place to stay if needed, the people waiting told. It grew out of the AIM station prototype and a teammate's Delay Rescue.
- Use Grok as the agent's brain where it fits, since credits are free on the day. Find out on site what Grok Bot and Mazed do.
- Scope: the pitch is one agent for every trip that goes wrong, across the EU: flights, trains, boats, buses and the night's stay. The demo goes deep on one chain: a cancelled flight, the train alternative Berlin to Amsterdam, what is owed, the hotel duty, a call to the traveller's contact, one summary. See Direction D in `design/direction.md`.
- No hardware and no partnerships: software on the traveller's own phone, using public data.
- Before starting anything that isn't the agent, check it serves this objective. If it doesn't, say so before doing it.

Where things are:
All Lotse files live in this `lotse/` folder.

- `product/sources.md`: everything known about the product and where it came from.
- `product/research/`: research reports.
- `product/principles/persistent-agents.md`: principles for building the agent (LangChain), with how they apply here.
- `design/direction.md`: design status. No UI code until the user approves a direction.
- `SETUP.md`: how to paste on-site credits.
- Repo root `.claude/skills/ship-loop/`: how the build, review and optimize agents work together.
