# 01 Code inventory: AIM v7 and Delay Rescue

Read-only audit, 2026-12-18. Paths: `aim/` = `mainprototyp-old-v7/`; Delay Rescue files are at the repo root. `node --check` passes on all five root `.js` files. Nothing was run in a browser or against live services. **[unverified]** marks claims I could not check in code.

## 1. Feature tables

### AIM v7 (static page, no back end)

| Feature | Status | Where |
|---|---|---|
| Typed chat | Mock: keyword `includes()` → fixed text | aim/index.js:374-426 |
| Voice input (en-US) | Real browser API | aim/index.js:438-487 |
| Spoken replies (en-GB if present) | Real browser API | aim/index.js:490-514 |
| Departures (5 rows) | Mock, hard-coded; labelled "Real-time" | aim/index.html:127-178 |
| Station map | Missing (placeholder box and legend) | aim/index.html:94-117 |
| Navigation (6 steps, timer) | Mock: advances every `distance` seconds | aim/index.js:124-139, 229-233 |
| Station info and contacts | Mock, static | aim/index.html:189-245 |
| Dark mode, 3 text sizes | Real, not saved between visits | aim/index.js:70-121 |
| Privacy consent | Mock: Accept and Reject both unlock everything | aim/index.js:6-16 |
| Feedback by email | Broken: `emailjs` never loaded, form fields absent | aim/index.js:521-586 |

### Delay Rescue (Node server)

| Feature | Status | Where |
|---|---|---|
| Agent loop (max 12 rounds, SSE stream) | Real | server.js:34-78, 88-95 |
| Grok tool calling | Real code, not tested | server.js:18-28 |
| Scripted offline brain | Real, trip scenario only | mock-brain.js:9-43 |
| check_train / find_routes / departures | Real via db-vendo-client, falls back to replay | live.js:70-127; tools.js:50-76 |
| Lift status | Live only for Vienna when `LIVE_LIFTS=1`, otherwise replay or "unknown" | tools.js:110-132 |
| official_rules | Missing (`sponsors/apify.js` absent) | tools.js:4, 85 |
| calc_refund | Real, plain code | tools.js:100-107 |
| draft_claim | Mock: echoes its arguments, `submitted:false` | tools.js:89 |
| call_traveller / notify_contact | Mock: return `call_played` / `sent`, nothing sent | tools.js:91-93 |
| Rebooking | Missing (no such tool) | tools.js:10-40 |
| Page, prompt, replay data, Langfuse | Missing files: server cannot start | server.js:8,15,110; tools.js:4,7 |

## 2. Carry over, rework, drop

**As-is**
- `calcRefund` (tools.js:100-107): deterministic and small. Its input needs fixing (see D3).
- `live.js` station lookup, journey summary and departures (live.js:15-67, 110-127): station-agnostic and returns platform, delay and cancellation, which is what a station assistant needs.
- The tool-definition pattern and the agent loop (tools.js:10-45; server.js:57-77): easy to extend with station tools.
- Rule: never invent lift outages on real trips (tools.js:123-126).

**Rework**
- AIM chat UI (aim/index.js:322-371): keep the message list and typing indicator; replace `getAIResponse` with a call to the agent.
- Voice input/output (aim/index.js:438-514): it hard-codes en-US and en-GB, but the kiosk is German-only (sources.md). The language must follow the user.
- Departures panel (aim/index.html:129-178): keep the layout and feed it from `/departures`.
- Navigation modal (aim/index.js:124-247): keep the arrow display and spoken steps. Steps must come from station data and advance when the user taps, not on a timer.
- Server input handling (server.js:86-87): trip details travel in a GET query string. Use POST and validate the input.

**Drop**
- The privacy modal text (aim/index.html:15-26): it describes processing that does not exist.
- EmailJS feedback (aim/index.js:521-586): dead code that throws.
- Sponsor badges, cost display, "hackathon" user agent (server.js:50, 80-81; live.js:9): demo scaffolding.
- `mock-brain.js` as a product path: it only scripts one scenario and parses a fixed message shape (mock-brain.js:10). Keep it as a test fixture.

## 3. Defects that mislead or break

**AIM**
- A1 "Real-time departures" are fixed rows (aim/index.html:127, 136-176). At 15:00 the chat still says the next train is at 12:40 or 12:05 (aim/index.js:388). The chat gives that same answer to *any* message containing "train" or "time", e.g. "train to Jüterbog?".
- A2 Substring matching: "Which way to the exit?" contains "hi", so it gets the greeting reply (aim/index.js:419). "time" catches "sometimes".
- A3 Step-free contradiction: Station info says "Ramp access" (aim/index.html:234), but navigation sends everyone up an escalator (aim/index.js:137). The chat says platform 3 is "upper level" (aim/index.js:402), while the board lists platform 3 for the tram (aim/index.html:167).
- A4 Navigation advances on a timer whatever the user does: 10 s for "10 steps" (aim/index.js:233). The last step has distance 0, so "You have arrived" is cut off at once by the completion message (aim/index.js:138, 250-251).
- A5 The "listening" style never shows. The CSS selects `.microphone .listening` as a descendant (aim/style.css:188), but the class is added to `.microphone` itself (aim/index.js:449).
- A6 Closing the chat by tapping the mic again does not stop recognition. A later utterance is answered aloud into a hidden chat (aim/index.js:300-307).
- A7 Text-size buttons scale `body` font-size (aim/style.css:647-657), but most text is sized in `rem` (aim/style.css:68, 156, 214, 282), so much of it does not grow.
- A8 Script error at `emailjs.init` (aim/index.js:521, no script tag in aim/index.html). Earlier listeners still work. **[inferred, not run]**
- A9 `fa-arrow-up-right` (aim/index.js:160) may not exist in Font Awesome Free 6.4, so the arrow would be blank. **[unverified]**

**Delay Rescue**
- D1 The mode banner says "LIVE trains" (server.js:49) and is never updated. When live fails, tools quietly return replay trains, noting this only in `source` (tools.js:61-64, 72-75). Confirmed. Whether the page shows `source` is **unverifiable** (page missing).
- D2 With no realtime feed the train is reported "on time": delay defaults to 0 (live.js:61, 92). The offline brain then texts the contact that "the train is on time" (mock-brain.js:20).
- D3 The refund uses the original train's delay, not arrival on the chosen route (mock-brain.js:34). Confirmed for the offline brain. For Grok it depends on the missing prompt.
- D4 A blank price becomes `Number("undefined")`, which is NaN and serialises as null (server.js:42). That gives a refund of 0 and "No refund is owed for this delay" on a 72-minute delay (tools.js:104; mock-brain.js:42).
- D5 With `LIVE_LIFTS=1`, a non-Vienna station with no matching entry is reported `lift_ok: true` (tools.js:117-118). The call then says "the lifts are working" (mock-brain.js:40). The same line also claims "It is step-free" for direct routes, where no station was checked.
- D6 Step-free traveller, every route via a broken lift: `ok` is empty, and `best.id` throws (mock-brain.js:30-32), ending the rescue with an error.
- D7 The final message says "rebooked" (mock-brain.js:42), but no booking happens. `notify_contact` reports `sent` (tools.js:93).
- D8 Times are parsed in server-local time (live.js:25-29) but shown in Europe/Vienna (live.js:31). On a UTC host, "15:30" finds the 16:30 train.
- D9 HH:MM string sorting breaks across midnight: the best route (mock-brain.js:30) and the departure board (live.js:125). The board also lists long-distance trains first, not by time.
- D10 Operator guess by regex on the origin (mock-brain.js:33): Mürzzuschlag gets "DB" rules.
- D11 No auth on `/rescue?grok=true` (server.js:37, 88), so anyone who can reach the port spends the API key. The loop keeps running after the client disconnects (no `req.on('close')`).
- D12 README says "7 tools" (README.md:61); there are 9 (tools.js:10-40).

## 4. Accessibility and privacy

- No `aria-*`, `role`, `<label>` or `alt` anywhere in aim/index.html (grep). Feature tiles and the mic are clickable `<div>`s, so keyboard users cannot reach them (aim/index.html:51-62, 67).
- Icon-only buttons are named only by `title` (aim/index.html:31, 37, 40). Send and close have no name at all (aim/index.html:85, 266). The chat input has only a placeholder (aim/index.html:84).
- Chat replies are not in a live region (aim/index.html:78), so screen readers miss them. Modals have no dialog role, focus trap or Escape key (aim/index.html:13, 262).
- Train times `#ff7e5f` on white (aim/style.css:389) are about 2.5:1, below the 4.5:1 AA minimum.
- `lang="en"` with a German heading (aim/index.html:2, 15).
- Privacy text claims recordings are anonymised, used for training and deletable (aim/index.html:18-21). Nothing is recorded. Chrome's speech recognition does send audio to a cloud service. **[general knowledge, not in code]** Font Awesome loads from a CDN before consent (aim/index.html:8).
- Description promises GPS routing, an interactive map and native-language AI (aim/index.html:254-256). None of these exist.
- Delay Rescue sends name, contact and route to xAI (server.js:40-43) and to Langfuse traces (server.js:46, 60; module missing, so the contents are **unverified**). No consent step exists in the code. Personal data sits in URLs (server.js:86-87).

## 5. How they combine

- **Chat:** replace `getAIResponse` (aim/index.js:374) with an EventSource on an agent endpoint. Render `thought`/`done` as AI messages, `tool` as status lines, and speak `done.summary` via `speakText` (aim/index.js:490). This needs a chat-mode entry point: `rescue()` only accepts a trip form (server.js:40-43).
- **Departures:** fill `#trainSchedule` (aim/index.html:129) from `/departures?station=` (server.js:97-101). The rows map directly: line, destination, time, platform, plus delay and cancellation, which AIM lacks.
- **Nearest trains:** the agent's first tool. `departures()` plus `findRoutes()` (live.js:99-127) from the station the QR code or kiosk identifies.
- **Navigation:** feed `choose_route` change stations (tools.js:77-80) and `check_lifts` results into the step list (aim/index.js:124). Step-level indoor data has no source yet (open question in sources.md).
- **Station info:** replace static amenities with a station-data tool. Use the lift-unknown wording (tools.js:125) instead of the "Ramp access" claim.
