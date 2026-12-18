# Design direction

Status: not approved (C chosen to develop, still being worked on)
Board: https://claude.ai/artifact/9X6JwrSSLkDVm22TLdW7ot

No UI code is written until the user approves a direction in chat. Only then change the status to `approved` and name the direction.

## Directions on the board

- A. Platform sign: the answer, set like station signage
- B. Line diagram: the agent's steps as stops on a line
- C. Travel slip: the new plan and refund as one tear-off slip

## Decisions

- 2026-12-16: on mobile, the slip is horizontal: times on the left, tear-off stub on the right, main button at the bottom (C5, C2, C3, C4). On 2026-12-18 the user chose C5 as the base for the mobile screens. This is still not approval to write UI code. The tall version (C1) is for comparison only. C6, for a phone turned sideways, is proposed and not yet confirmed.
- 2026-12-16: the user picked C, Travel slip, as the direction to develop. This is not approval to write UI code.
- 2026-12-16: the user chose this post as design direction to use when UI work starts: https://x.com/emilkowalski/status/2132510977698783668
  - Content not read yet: X refused automated reading. Get the text or a screenshot from the user before applying it. Do not guess it from the author's other work.
  - This is a reference, not approval of a direction.
- 2026-12-18: the user chose https://github.com/emilkowalski/skills as the design reference. Skills read: emil-design-eng, apple-design, mobile-native, prototype, break-ui, find-animation-opportunities, remove-animations, ui-cheatsheet. This is a reference, not approval to write UI code.

## Open questions

- What happens when the traveller confirms the claim? Today `draft_claim` only prepares it, and nothing is sent.
- When live data fails, `tools.js` shows recorded sample trains, even for a real trip. The board proposes saying we can't see live trains instead.
- Product name. "Delay Rescue" is a teammate's working title, not the final name. Keep it easy to swap.
- Product definition. The user will send documents to turn into a product bible. Until then, the README is the only source for what the product is.
- Who is the main viewer: the traveller on a phone, or judges watching a demo?
- React Bits components need React. The app is plain Node with one HTML page. Add React, or rebuild the chosen effects in plain CSS and JS?

## Reference status (2026-12-16)

- React Bits: read. Split Flap Text, Stepper, Animated List and Counter fit this product.
- toools.design: read.
- Color Hunt: colorhunt.io does not resolve. colorhunt.co loads, but its palettes need a real browser.
- Lapa Ninja MCP: the page refused automated reading (403). No endpoint known yet.

## Direction D: one agent for any trip (proposed 2026-12-18, not approved)

The user's words: "think of trips to anywhere. flights trains boats condos to stay in the agent will handle it all from the littlest things to the biggest issues, it will make the calls it will handle all request then pass it on to you".

- Scope widens from train stations to whole trips: flights, trains, boats and places to stay.
- The agent handles requests small and large, makes phone calls, and hands back the result to the traveller.
- Status: chosen by the user on 2026-12-18 as "big pitch, deep demo", not yet approved for UI code. Pitch: one agent for every trip that goes wrong (flights, trains, boats, buses, the night's stay). Demo: one full chain: a flight is cancelled, the agent finds the train alternative (Berlin to Amsterdam), works out what is owed (flight and train rules), shows the airline's duty to provide a hotel and finds a stay if needed, phones a teammate as the traveller's contact saying it is an AI, and hands back one summary with every claim prepared. Board work has not started.
