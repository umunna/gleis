# Product sources: what we have so far

Gathered 2026-12-18. This file holds facts and where they came from. Research and the product definition build on it. Mark anything you add as fact (with a source), inference, or open question.

## Source 5: "Adonai" plan (pasted by the user, 2026-12-18)

A one-page plan, written to be passed to a teammate. Product: a chat agent that reads uploaded train tickets, checks how late each train arrived, applies each country's rules in code, says "you're owed €X", and prepares each claim (pre-filled document, text, link, deadline). Future trips are watched until they become claimable. Starts with DB and ÖBB; NL, IT, FR "coming next". Sponsors named: Grok, Langfuse, Apify, Mazed (as a voice caller), Olostep, Daytona (skipped on purpose). Demo uses an "inject delay" button. Day plan: past-trip flow by 15:00, tracking by 16:00, freeze 16:45, backup video 17:30.
Status: under review against the research, not adopted. Points that conflict with the research are listed in the review given to the user on 2026-12-18.

## Core objective

A one-day agent hackathon, Friday 18 December 2026, at the WU Library & Learning Center: "No pitch decks. No slideware. Just agents that work." Credits on site for Grok models, Grok Build, Grok Bot and Mazed. The deliverable is a working agent. Full text in `CLAUDE.md`.

## What the user has said

- 2026-12-18: the user sent https://www.mazed.io/ and said "yes grok bot will handle it".
- 2026-12-18: the user said both Grok and Mazed are sponsors.
- The main product is a station assistant. The late-train rescue ("Delay Rescue") is one feature of it, not the product.
- An agent is being built into the main product. It should handle most of a journey problem on its own, starting with finding the nearest trains.
- The product needs a real name. "AIM" is the old prototype's name. "Delay Rescue" is a teammate's working title.
- The user wants a formal product definition (a "bible") made from these sources.
- Design is worked out on the board and approved by the user before UI code. Board: https://claude.ai/artifact/9X6JwrSSLkDVm22TLdW7ot. Status: `design/direction.md`.

## Source 1: AIM prototype, v7 (`mainprototyp-old-v7/`, removed 2026-12-18; in git history)

Footer: "© AIM Team, Hpi Design School, 2025". Files dated March 2026. Plain HTML, CSS and JS, no back end.

What a visitor sees: they scan a QR code at a station and open a web page.
- **Voice chat** in the browser (speech recognition, en-US) with spoken replies (en-GB voice). Replies are keyword matches with fixed text, not AI.
- **Train connections:** a fixed list of 5 departures for "Bhf Pirschheide" (Potsdam): S7, RE1, bus, tram, X1. Not live.
- **Station map:** a placeholder box with a legend. No real map.
- **Navigation:** 6 fixed steps (walk, turn, escalator) with arrows and spoken instructions, advancing on a timer. Not location-based.
- **Station info:** coffee shop, parking, bikes, food, toilets, "ramp access", plus phone numbers and website of the local operator (VIP Potsdam).
- **Accessibility:** dark mode, three text-size steps.
- **Privacy modal** claims voice recordings are anonymised and used for training. Nothing is recorded or stored, so the text is not true of the prototype.
- **Feedback by email (EmailJS):** the script calls `emailjs`, which the page never loads, and looks up form fields that do not exist. The script likely stops at that point; everything above it still runs.
- Description text promises "GPS routing", "an interactive map display of specific train stations" and AI chat "in your native language".
- Look: gradients (purple, navy, orange #ff7e5f to #feb47b), system fonts, Font Awesome icons.

## Source 2: Delay Rescue (repo root, teammate, uploaded 2026-12-16)

Node server, one commit. Tested 2026-12-16 in a scratch copy with stand-ins for missing files.
- Agent loop: Grok (xAI) chooses tools; a free scripted stand-in follows the same steps when there is no key.
- Tools: check_train, find_routes, check_lifts, official_rules, calc_refund, choose_route, draft_claim, call_traveller, notify_contact.
- Works in test: the loop, the scripted stand-in, the refund maths (25% from 60 min, 50% from 120 min, nothing if under EUR 4).
- Code present, untested: live trains and departures via `db-vendo-client` (DB planner, covers ÖBB), Grok calls, Vienna-only live lift status (Wiener Linien open data).
- Simulated: the phone call and the text message. Nothing leaves the server. No rebooking happens, though the final message says "rebooked". The claim is prepared, never sent.
- Missing from the repo: `public/index.html`, `prompts/system.md`, `data/replay.json`, `sponsors/langfuse.js`, `sponsors/apify.js`, `.env.example`. The server cannot start without them.
- Problems found: when live data fails, real trips get recorded sample trains while the page still says "LIVE". The refund uses the original train's delay even when the traveller is rerouted and arrives sooner.
- README frames it as a hackathon entry with sponsors (Grok, Langfuse, Apify, Daytona, Olostep and others) and a Friday build day.

## Source 3: photos of an ÖBB INFRA station kiosk (`mainprototyp-old-v7/pics/`, removed 2026-12-18; in git history)

Three phone photos of a free-standing portrait touchscreen. Two show its clock: 22:20 and 22:21, Tuesday 01.12.2026. A bakery-café sign is behind it. The area map on screen names Mürzzuschlag, so the station is probably Mürzzuschlag (inference).

What the kiosk shows:
- Top bar: clock, date, ÖBB INFRA logo. Banner: smoking not allowed on the platform.
- Home screen: "Bitte wählen Sie aus" over mostly empty space, with a carousel of three tiles.
  - **Aktuelle Lage:** a poster, "Ihr Zug steht? Schnee, Sturm, Ausfall?", that sends you to a QR code and unsereoebb.at/verkehrsmeldungen for live disruption news.
  - **Umgebungsplan:** an area map marking "Standort" and "Ersatzhaltestelle" (replacement bus stop), Kaplanplatz by the main entrance.
  - **Bahnunternehmen / Information:** a dense page of small text summarising passenger rules.
- Map screen: S1 line diagram (Spielfeld-Straß to Mürzzuschlag), S-Bahn and RegioBahn Steiermark network plan, QR codes for the BusBahnBim app and ÖBB Scotty, a phone timetable line (Verbund Linie, weekday hours).
- Controls: back, home, accessibility (wheelchair) buttons; small zoom and pan buttons.
- Footer: "Fahrgastrechte", with a QR code to oebb.at.
- On-screen text is German only.

Observations (inference, to check with users):
- At the moment of a disruption, the kiosk points away from itself: a QR code, a website, a phone line with office hours.
- Passenger rights appear as a wall of text and a QR code, with no help applying them to your own trip.
- The maps are static images of a printed poster.
- The home screen has room and attention to spare.

## Source 4: AIM System research report (`product/research/aim-system-report.pdf`)

HPI School of Design Thinking (d-school, Potsdam), "Global Design Thinking", term 2025/2026, team of four. 12 pages. It explains why the AIM prototype exists.

**Method:** desktop research, then field visits, contextual inquiry and semi-structured interviews with the public (students, commuters, elderly people) and service staff (shop and ticket-counter workers), plus network analysis. The report gives no number of interviews, no stations or dates, and no quotes apart from the persona's.

**Findings (as stated in the report):**
- Three issues mattered to nearly every group: sanitation (toilets available, clean, accessible), accommodation (seating, shelter, clear accessible paths), and ease of use (ticket machines and info kiosks felt complicated, unintuitive or unreliable).
- Their first, technology-led idea was "misaligned with user needs". Technology should enable basic needs and clear information, not be the main feature.
- Recommendations: put core amenities first, simplify interactions for all ages and skill levels, use sensor data only for a named problem (for example, toilet supplies or free seats).

**Persona: Eleanor, 67.** Bad hip, independent, busy. Needs simplicity, autonomy and peace of mind. Quote: "I need to catch the train, not have the train catch me by surprise." She can't see signs from far away, finds kiosks unintuitive, needs a route at her pace, and wants help without feeling like a burden. Feels overwhelmed and afraid of a costly mistake. Design implications: clarity (large print, physical and digital wayfinding), reliability (confirmation and reassurance at every step), easy access to a human.

**Concepts:**
- Idea 1, AIM, "Assisted Information Machine": digital kiosks across the station. Input by touch, keypad or voice: destination, language, access needs. Output: a printout or "digital send-off" with map, directions, timing and live updates. A translation hub and "central source of truth".
- Idea 2, HNS, "Human Navigation System": colour-coded lines on the floor (blue to platforms, yellow to toilets, green to exits), signs at decision points with walking times, and "Human Nodes", staff in bright vests at hubs.
- The report concludes the two are complementary and should be combined.

**Final concept, the integrated AIM system:**
- Physical kiosks with tactile keypads and Braille, large physical buttons for help, repeat and cancel, and large lit QR codes that move the session to the user's phone.
- A web app for elderly people, foreign visitors and disabled people: voice input, an indoor station map with turn-by-turn guidance from the phone's location, and continuous spoken guidance for blind users ("Proceed straight for 15 metres").
- Vision: "Google Maps for stations and airports", which needs exact layout maps from cities and transit authorities, with AI voice joined to the live map.
- Sensors: phone Wi-Fi and Bluetooth for rough position, inertial sensors for step counting (dead reckoning), compass for direction, microphone for voice. In the station: BLE beacons at walls, platform entrances and lifts for metre-level position, and cameras with anonymising edge processing to measure crowding.

**Reading notes (inference):**
- Some passages look carried over from another project: "physical studios", "functionality of the studios using data from sensors", "a three-year cycle ... in an educational or public service environment".
- The evidence base is thin for a formal product: no sample size or locations.
- The ÖBB INFRA kiosk in Source 3 is an existing version of the "complicated kiosk" the report describes.
- The prototype (Source 1) built a small part of this: voice chat, fixed departures, a placeholder map and timed directions. No location, kiosk hardware, printout, beacons or human-help path.

## Source 6: Mazed and Grok Bot (checked 2026-12-18)

Facts:
- https://www.mazed.io/ is a consumer app for sending maze messages to friends and family. It is not a voice or video agent platform. (read on the site)
- The user confirmed both Grok and Mazed are sponsors.
- The Luma page lists SpaceXSI, Mazed, and other sponsors, and a Mazed challenge: EUR 1,000 + EUR 500 in Mazed credits for the best project with a voice or video call agent powered by Mazed. Credits on site include Grok models, Grok Build, Grok Bot and Mazed. https://luma.com/spacexai-vienna
- https://www.mazed.ai/ is a multimodal agent platform for voice and video calls. Deploy to phone, web, or video. Docs at https://www.mazed.ai/docs say documentation is coming soon. Pricing page: free tier with about 1 hour of voice/video, then $0.10/min and $0.03/action.
- Grok Bot routines run on a schedule or an event. Scheduled runs are at least 5 minutes apart. Watching a web page is no more often than every 15 minutes. https://docs.grok.com/grok-bot/routine-triggers

Inference:
- The user likely meant mazed.ai, the hackathon sponsor, when they sent mazed.io.
- "Grok Bot will handle it" most likely means Grok Bot runs the watcher. A 1-minute poll is below Grok Bot's 5-minute schedule floor, so a 1-minute watch still needs our own server, or the demo uses a 5-minute Grok Bot routine.

Open:
- Confirm whether the Mazed sponsor product is mazed.ai. The user sent mazed.io; that site is a different product.
- Confirm what "it" is: the watcher, the call, or the whole agent.
- Mazed outbound calling to a teammate's phone is not documented on the public pages read today. Ask on site, and get the API or canvas steps with the credits.

## References the user asked to apply, not yet read

- 2026-12-18, LangChain post on X: read from the same article on LangChain's blog. Principles saved in `product/principles/persistent-agents.md`.
- 2026-12-16, Emil Kowalski post on X, a design direction for the UI stage: https://x.com/emilkowalski/status/2132510977698783668. Same status.

## Decisions so far

- 2026-12-18: the user said both Grok and Mazed are sponsors.
- 2026-12-18: the user said Grok Bot will handle it. Working reading: Grok Bot runs the watcher. Not yet confirmed.
- 2026-12-18: name changed from Gleo to Lotse (German for a ship's pilot; Fluglotse = air traffic controller), to fit every mode. No travel product of that name found in a web search; not trademark-checked. The team plan doc was rewritten for Direction D.
- 2026-12-18 (decided: "big pitch, deep demo", see Direction D): the user proposed going beyond trains to whole trips, meaning flights, trains, boats and places to stay, with the agent making calls and handling requests end to end. See Direction D in `design/direction.md`. Not yet researched: flight, ferry and accommodation data, and the rules for air (EU 261/2004), sea (EU 1177/2010) and bus (EU 181/2011).
- 2026-12-18: working name Gleo (Gleis + go), proposed at the user's request; not trademark-checked. Product: one agent that watches trips still to come (delay, connection and reroute alerts) and turns trips already made into prepared claims; it merges the Adonai plan with this research. Work split for two people: `product/team-plan.md`, also shared as a doc.
- 2026-12-18: the demo route is Berlin to Amsterdam. Data for today: Transitous (keyless) for routes and live delays; DB API Marketplace (FaSta, OpenBoards) for German lifts and departure boards, once someone registers. Not db-vendo-client: it was blocked on first request (report 09).
- 2026-12-18: scope widened from Austria to international and domestic trains across the EU, with Germany a priority because its delays are serious. Still no hardware and no partnerships.
- 2026-12-18: the goal is winning today's hackathon. The product is mix A + D: the disruption agent (new route, lift check, correct compensation, prepared claim) plus a shared live view for the person waiting.
- 2026-12-18: the user ruled out anything needing hardware or a partnership. Out: station kiosks, beacons, cameras, Apple or Google indoor maps, operator customers (such as a staff copilot), and data needing a signed contract (such as VAO's API). In: software on the traveller's own phone, using public data. The teammates' code is a reference only; the product is being assembled fresh.
- Design direction C, "Travel slip": the new plan and refund on one tear-off slip, with ground colour showing urgency.
- On mobile the slip is horizontal (screen C5).
- Claim sending: three versions on the board (C8a, C8b, C8c). Recommended C8b, fill in the railway's own form, with C8c as fallback. Not decided by the user.
- No UI code until the user approves.

## Open questions

- Where does it run: on station kiosks like ÖBB INFRA's, on the traveller's phone via QR code, or both?
- Is a railway or station operator meant to be a partner or customer?
- Which languages?
- Product name.
- Refund basis when rerouted.
- Demo date and which sponsor tools must appear.
- Where station maps and lift status come from outside Vienna.
- How much of the report's sensor vision (beacons, cameras) belongs in the product, and who would install and pay for it.
- How the human side (Human Nodes, ÖBB's own assistance service) connects to the digital product.
- Whether amenities (toilets, seating, shelter), the report's top finding, are in scope.
