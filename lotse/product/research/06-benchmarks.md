# 06 — Benchmarks: who already does parts of this

Checked 2026-12-18 by web search and official pages. **[unconfirmed]** marks what we could not check on an official page or in reputable press. SBB pages refused automated reads, so SBB rows rest on search snippets of sbb.ch.

## Correction to 04-names.md

The claim is **broadly right; three details need fixing.** DB Info went live on **17 November 2026** as a website (db.info, formerly bahnhof.de) and a free app. It is run by **DB InfraGO**, not DB Fernverkehr. It shows all operators' trains neutrally, sells no tickets, shows lift status and offers contact with the Mobilitätsservice-Zentrale. Its "AI assistant" is **planned, not live**: it comes "nach Erprobung" (after testing) in the coming months. Door-to-door assistance is also planned. DB Bahnhof live left the app stores on 31 Dec 2024. Sources: [DB press release, 17.11.2026](https://deutschebahn.com/de/presse/pressestart_zentrales_uebersicht/Mehr-Infos-rund-ums-Bahnreisen-Neue-Auskunfts-App-DB-Info-ab-heute-kostenlos-zum-Download-14094036), [db.info](https://db.info/en/discover/bahnhof-de-is-becoming-dbinfo).

## Comparison

| Product | Owner | Platform | Station help | Disruption help | Accessibility | Languages | AI | Source |
|---|---|---|---|---|---|---|---|---|
| **DB Info** | DB InfraGO | Web, iOS, Android, platform QR codes | Departures, platforms, train formation, lifts, shops, lost property | Real-time changes, construction work. No tickets or rebooking | "Digitally barrier-free"; lift alerts; MSZ contact | Not stated **[unconfirmed]** | Assistant planned "after testing" | [DB press](https://deutschebahn.com/de/presse/pressestart_zentrales_uebersicht/Mehr-Infos-rund-ums-Bahnreisen-Neue-Auskunfts-App-DB-Info-ab-heute-kostenlos-zum-Download-14094036) |
| **DB Navigator** | DB | iOS, Android | Platform, train formation, occupancy | Trip alerts; compensation claim in app (account needed) | VoiceOver, 200% text, contrast | DE, EN | Kiana (below) | [App Store](https://apps.apple.com/DE/app/id343555245), [bahn.de](https://www.bahn.de/service/fahrplaene/fahrgastrechte/entschaedigung) |
| **Kiana** | DB | bahn.de, DB Navigator; BER pillar pilot | Station and accessibility questions | Suggests alternatives for booked trips. **Cannot book, rebook or cancel; no handover to staff** | Not stated | 9 at the BER pillar; app not stated | LLM chatbot. Random share of logged-in private customers; all users "end of 2026" | [bahn.de FAQ](https://www.bahn.de/faq/pk/service/ueber-uns/kiana), [ZDF](https://www.zdfheute.de/panorama/bahn-information-ki-kunden-hilfe-100.html), [heise](https://heise.de/-10516690) |
| **ÖBB App** | ÖBB | iOS, Android | Trip information | Real-time trip information | Partly WCAG 2.1 AA | **[unconfirmed]** | None in app found | [oebb.at](https://www.oebb.at/de/tickets-kundenkarten/weg-zum-ticket/app-angebot) |
| **ÖBB Scotty** | ÖBB | Web, iOS, Android | Departure boards, train radar, station info | Disruption and construction notices | Partly WCAG 2.1 AA | DE, EN | None | [App Store](https://apps.apple.com/at/app/%C3%B6bb-scotty/id315497345?l=en-GB) |
| **ÖBB.KI.Bot / Fahrgastrechte.Bot** | ÖBB | oebb.at | General FAQ | Explains changes and cancellation; claims for single tickets go through the bot. "No binding decisions" | — | Page DE only | Microsoft Copilot; "without human intervention" | [KI-Bot](https://www.oebb.at/de/fragen-und-antworten/ki-bot), [refunds](https://www.oebb.at/de/reiseplanung-services/kundenservice/refundierung-chatbot) |
| **SBB Mobile** | SBB | iOS, Android | Timetable | Personal push for cancellations, with reason and alternatives | Accessibility statement exists | DE, FR, IT, EN **[unconfirmed]** | "SBB Chat" beta on web **[unconfirmed]** | [SBB news](https://news.sbb.ch/en/019d7b7b-4a6d-768a-92b1-df482468a6a1/personal-push-notifications-available-on-sbb-mobile) |
| **SBB Inclusive** | SBB | iOS, Android | Location-based departures per platform, announcements, camera "Finder" for door buttons | Lift outage alerts, emergency call | For blind and low-vision users; certified by Access for all (2022) | **[unconfirmed]** | Camera recognition only | [sbb.ch](https://www.sbb.ch/en/travel-information/apps/sbb-inclusive.html) |
| **WienMobil** | Wiener Linien | iOS, Android | Departures; low-floor vehicle times | Disruption info; ramp outages in real time | Lift control is a separate app (Liftboy, Bluetooth) | **[unconfirmed]** | None | [Wiener Linien](https://www.wienerlinien.at/barrierefreiheit/informationen-zu-klapprampen-jetzt-auch-in-den-betriebsinformationen-der-wiener-linien) |
| **BusBahnBim** | Verbund Linie (Styria) | Web, iOS, Android | Stop search by GPS | Real time only where vehicles report GPS | — | **[unconfirmed]** | None | [verbundlinie.at](https://verbundlinie.at/en/timetables/timetable-app) |
| **NaviLens** | NaviLens (ES) | App + printed codes | Long-range codes read by camera | — | Blind and low-vision | Many | — | DACH: only a Stuttgart Hbf case study ([NaviLens](https://www.navilens.com/en/case-studies/stuttgart-hbf-klett)) |
| **Be My Eyes** | Be My Eyes (DK) | App | Volunteers, AI image description, company agents | Amtrak agents at 50+ US stations (2026) | Blind and low-vision | 180+ **[unconfirmed]** | Be My AI | [Amtrak expansion](https://www.bemyeyes.com/?p=21193983) |
| **Aira** | Aira (US) | App | Trained visual interpreters; free at partner airports | — | Blind and low-vision | EN mainly **[unconfirmed]** | — | [aira.io](https://aira.io/airports). No DACH partner found |
| **Wheelmap** | Sozialhelden | Web, app | Step-free status of places; live lift status (Elevate project, 2,957 lifts) | — | Wheelchair users | Many | — | [Elevate](https://www.bmv.de/SharedDocs/DE/Artikel/mFUND/Projekte/barrierefreies-routing-fuer-menschen-mit-mobilitaetseinschraenkungen-elevate.html?nn=76046) |
| **Video-Reisezentrum / PIA** | DB | Station booth or pillar | Live video agent, printed tickets and timetables | Advice from a human | Human contact | DE **[unconfirmed]** | None | [bahn.de](https://www.bahn.de/service/informationen-buchung/verkaufsstellen/video-reisezentrum) |
| **Kiosk pilots** | DB at BER (Kiana); Fraport + DB (FRAnny); Düsseldorf Airport (SAM); JR East (AI Sakura-san, "Mieru" announcements as text) | Pillars, phone | Connections, wayfinding | Information only | Voice + screen | BER 9; DUS DE/EN; JR 4 | Voice LLM / avatar | [heise](https://heise.de/-10516690), [DUS](https://www.dus.com/de-de/konzern/presse/medieninformationen/sam-passagierinformation), [FRAnny](https://www.businesstraveller.com/news/airports/mein-name-ist-franny-fraport-und-db-testen-kuenstliche-intelligenz/), [JR](https://groovyjapan.com/en/aisakurasan) |
| **Trainline Travel Assistant** | Trainline (UK) | App | — | **Issues refunds** for eligible tickets; escalates to humans | — | EN | LLM agent. Terms disclaim liability for losses | [Trainline](https://www.thetrainline.com/the-way-to-train/travel-assistant), [BTN](https://www.businesstravelnews.com/Transportation/Ground/Trainline-Adds-Disruption-App-Features) |
| **Lufthansa** | Lufthansa Group | App, chat | — | **Automatic rebooking**; the chat assistant rebooks and refunds | — | Several | AI chat assistant | [lufthansa.com](https://www.lufthansa.com/xx/en/flight-disruptions) |

Kiosk pilot lessons: Kiana at BER handled 1,000+ conversations, about half in English, and 5–10% led to a ticket bought by QR code. Its problems were airport noise, often a third try before it understood, a hard-to-follow voice, and staffed hours on weekdays 9–15 only.

## Human assistance: the hand-over target

| | ÖBB Mobilitätsservice | DB Mobilitätsservice-Zentrale (MSZ) |
|---|---|---|
| Book by | Phone **+43 5 1717 5**; online form | Phone **+49 30 65212888**; msz@deutschebahn.com; accessible form at msz.bahnhof.de (24/7) |
| Phone hours | Daily 06:00–21:00 | Mon–Fri 06:00–22:00; weekends and holidays 08:00–20:00 |
| Lead time | 12 h within Austria (trips before 09:00: by 18:00 the day before); **3 h** between 16 major stations; 24 h cross-border | Recommended by **20:00 the day before**; 24 h abroad; some regional rules say 24–48 h |
| Coverage | Help at stations and on trains; wheelchair places limited at Graz, Klagenfurt and Villach | Staff at almost 300 stations or sent there; regional trains' crews can help if booked; unstaffed stations need a booking |
| On the day | — | Be at DB Information at least 20 min before departure |

Sources: [ÖBB](https://www.oebb.at/en/reiseplanung-services/barrierefrei-reisen/mobilitaetsservice), [DB](https://int.bahn.de/en/booking-information/accessible-travel), [DB Bayern](https://regional.bahn.de/regionen/bayern/fahrplan/barrierefreies-reisen), [InfraGO access rules](https://bahnhof.de/cms/downloads/8ddaed8c-bad9-4c9c-95fa-ed732c9874e2/zugangsregelungen-stationservice.pdf).

How the product could hand over (inference):
- Fill the railway's own form (msz.bahnhof.de, ÖBB online form) from what the traveller has already said, in the same pattern as claim option C8b. Show it to the traveller to confirm before sending.
- If the phone line is open, offer to connect the call and show a short summary the traveller can read out or the agent can read to staff. Kiana and ÖBB's bot pass nothing on; the traveller starts again.
- Know the clock. A disruption at 21:30 in Austria or 20:30 on a German Sunday falls outside both lines. Then point the traveller to staff on site (DB Information, ÖBB counter, Human Nodes) or the train crew.
- When a reroute happens, flag that the booked assistance is now on the wrong train. We found no product that does this **[inference; check with MSZ]**.

## Gaps this product could own

1. **Acting, not answering, in DACH rail.** Kiana "cannot book, change or cancel". ÖBB's bot gives "no binding decisions". DB Info sells nothing. Only UK (Trainline refunds) and airline products (Lufthansa rebooking) act for the traveller. An agent that prepares the reroute and the claim and gets them confirmed has no local equal.
2. **Help without an account or an app.** Kiana is for logged-in DB customers only, and so far a random share of them. Compensation in DB Navigator needs the ticket in the account. A visitor, or Eleanor at a kiosk, has neither.
3. **A warm hand-over to people.** No bot found hands over context to staff or the assistance services. That is the persona's "easy access to a human".
4. **Rerouting that keeps assistance and lifts in mind.** Lift data exists (DB FaSta API, CC-BY; DB Info; Wiener Linien), and the assistance services exist. Nothing found joins them inside a disruption reroute.
5. **One helper for Austria and Germany.** Each railway has its own app, bot, phone line and lead-time rules. Cross-border trips need 24 h with both.
6. **Kiosks that work in a noisy hall.** Voice pilots struggle with noise (BER, and a warning about Düsseldorf). The ÖBB INFRA kiosk is German only and points away to QR codes. Touch first, voice as an option, large print and a printed slip suit the persona better.
7. **Languages.** DB Navigator and Scotty offer DE and EN only. Kiana's 9 languages exist only on the pilot pillar.

## Threats

- **DB Info plus an AI assistant.** DB's neutral info app, QR codes on platforms, lift alerts and a planned assistant together sit closest to our scope. DB InfraGO also owns the stations and the data.
- **Kiana for everyone** in DB Navigator by end of 2026, inside a ~EUR 50 m programme to 2027. Rebooking could be switched on later.
- **ÖBB Copilot bot** could move into the ÖBB app and onto ÖBB INFRA kiosks.
- **Trainline** sells DE and AT tickets and could bring its acting assistant to the continent **[inference]**.
- **Liability.** Trainline's terms disclaim losses from its AI. An agent that rebooks or files claims needs a clear rule on who answers for mistakes.
