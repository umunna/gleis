# Design direction

Status: approved for building the web app (2026-12-18). Base look: L0 in Clay, Heatwave circle. See the log below.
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
- 2026-12-18: the user asked to explore https://colorhunt.co/palettes/gradient. Palettes read from that page: Today `#123B36 #3E8E7E #A9CDB8 #E4EEEA`, Paper slip `#F5F0E6 #C8B48A #7F8C6A #1E3B2F`, Night `#5BC0BE #3A506B #1C2541 #0B132B`, Station `#EEEEEE #B9E4E8 #167D8D #071B2B`. Mid-tones that fail 4.5:1 are not used for text. This is not approval to write production UI code.
- 2026-12-18: the user kept Station and asked to see others like it. Preview now defaults to Station and adds Color Hunt neighbours: Mint navy `#CFEAE0 #5B91A3 #2F4A63 #131B2B`, Ice `#EBF4F6 #7AB2B2 #088395 #09637E`, Fog `#EAEFEF #B8CFCE #7F8CAA #333446`, Harbor `#F2F2ED #7CD5C7 #118AB2 #464B71`. Still not UI approval.
- 2026-12-18: the user kept Fog and asked to work on font. Preview defaults to Fog. Type follows the recorded Apple/Emil rules: system font first, size-specific tracking, tighter leading on large times, tabular numbers, body capped near 65ch. Fonts to flip: System, Ubuntu, Board (Ubuntu Sans), Slip (DejaVu Serif headings). Still not UI approval.
- 2026-12-18: the user asked to use Apple fonts. Preview now uses SF Pro Text for body, SF Pro Display for headings and times, with New York as the other Apple face. SF Pro and New York are not installed on this Linux machine, so a local browser falls back until the preview is opened on an Apple device. Still not UI approval.
- Lapa Ninja MCP: the page refused automated reading (403). No endpoint known yet.

## Direction D: one agent for any trip (proposed 2026-12-18, not approved)

The user's words: "think of trips to anywhere. flights trains boats condos to stay in the agent will handle it all from the littlest things to the biggest issues, it will make the calls it will handle all request then pass it on to you".

- Scope widens from train stations to whole trips: flights, trains, boats and places to stay.
- The agent handles requests small and large, makes phone calls, and hands back the result to the traveller.
- Status: chosen by the user on 2026-12-18 as "big pitch, deep demo", not yet approved for UI code. Pitch: one agent for every trip that goes wrong (flights, trains, boats, buses, the night's stay). Demo: one full chain: a flight is cancelled, the agent finds the train alternative (Berlin to Amsterdam), works out what is owed (flight and train rules), shows the airline's duty to provide a hotel and finds a stay if needed, phones a teammate as the traveller's contact saying it is an AI, and hands back one summary with every claim prepared. Board work has not started.

### Direction D screens and mascot on the board (2026-12-18)

- L0 demo view and L1 to L7 phone screens, built from C5 and C7 to C8 (orange slip look).
- M1 pilot-fish mascot: removed at the user's request (2026-12-18).
- Open: which look wins, orange slip or Fog. Not approved for UI code.
- 2026-12-18: the user prefers L0. Board adds L0 in Clay, Fog, Station and Night (the orange was too bright), and animated A1 (Lotse calling) and A2 (Lotse listening).
- 2026-12-18: the user chose the React Bits Heatwave effect as Lotse's visual (colours #4a3a9c #8eb2ea #6e8c3c #d6f2ef #f2d48c, source bottom, mouse and click waves on). On the board as H1, and it drives A1 (calling: waves surge) and A2 (listening: waves follow the voice). Heatwave is a React component, so the app needs React or a plain-JS port.
- 2026-12-18: Clay is the base colour for now (L0 and L1 to L7). Heatwave sits inside the circle with the pulsing rings (where the fish was) and rises from the bottom; it is not a full-width horizontal band. Light text over colour uses mix-blend-mode: plus-lighter with a mid-tone (#b5968a over ink gives about #e0b09e, contrast 8.6:1) inside an isolated parent. Solid white buttons and dark text on clay stay as they are.
- 2026-12-18: Heatwave recoloured to match Clay. React Bits config: colors={['#2b1a14', '#6b3420', '#a85a38', '#f0c3a8', '#fbf3ec']}, source="bottom" (replaces the purple/blue/olive/mint/sand set).
- 2026-12-18: the user approved building the real web app ("do all this don't give me just a mockup"). Status for screens: approved, building. Lotse is a guide for the whole trip, not only a fixer. Frontend on Vercel, agent server on Render. Push to GitHub only after the user checks the site is responsive on all screens.
- 2026-12-18: the user rejected forms and tabs: rescue only works by the traveller describing it by voice or text, and the agent does the rest on the server. The app is now one conversation (circle, mic, text) with result cards; Today/Trip/Rescue tabs and mode pickers removed. Voice must work on all browsers (server transcription via xAI, browser fallback). Installable to the home screen with proper icons and favicon.
