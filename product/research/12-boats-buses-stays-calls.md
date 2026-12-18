# 12 — Boats, buses, stays and phone calls

Researched 18 Dec 2026 for Direction D (one agent for any trip that goes wrong). Covers the parts that are neither flights nor rail. AI Act Art 50 disclosure and privacy basics are in `08-regulation.md` (M6, M9) and are not repeated. ⚠ = unconfirmed or inferred. "Self-service" = a sign-up anyone can finish in minutes.

## Short answers

- **Boats (Reg 1177/2010):** 25 % of the fare back when you arrive 1–6 h late (depending on trip length), 50 % at double that. Accommodation is capped at €80 a night for 3 nights. Bad weather cancels both the hotel duty and compensation. Complain within 2 months. There is no EU-wide open ferry status feed. Finland's Digitraffic gives keyless AIS ship positions and port calls under CC BY 4.0. **aisstream.io shuts down on 31 Dec 2026 and no longer issues keys.**
- **Buses (Reg 181/2011):** full rights apply only to services of 250 km or more. The operator must offer rerouting or a refund once departure is >120 min late, or pay 50 % extra if it doesn't. Hotel only on trips over 3 h, capped at **€80 × 2 nights**. Complain within 3 months. **FlixBus real-time is in Transitous**: Transitous uses FlixBus's own GTFS-RT feed, which needs no key. Its licence is not stated ⚠.
- **Stays:** rail, air, sea and bus each owe a hotel; air has no cap. Booking.com and Expedia need partner approval. Amadeus self-service was reported closed in July 2026. Hotelbeds gives a self-service test key, capped at 50 requests a day. The realistic setup is OSM hotel data (Overpass, keyless) plus a **link out with the dates filled in**, and the traveller pays.
- **Calls:** a Twilio trial (self-service) is enough: Austria supported, sign-up country only, verified numbers only. xAI has a realtime voice API (grok-voice-3.0, $0.08/min, German supported). Its documented SIP path is inbound only. For an outbound call we bridge Twilio Media Streams to it ⚠. The ad-call bans in Austria and Germany cover advertising calls only. Recording without consent is a crime in Germany.
- **Mazed:** checked again 2026-12-18. mazed.io is a maze-message app. The hackathon sponsor is Mazed, and mazed.ai is a voice and video agent platform. Public docs are still "coming soon". Ask on site for the outbound-call path.

## 1. Boats: Regulation (EU) 1177/2010

Scope (Art 2): the rules apply when the port of embarkation is in the EU, or the service arrives in the EU on an EU carrier. They do not apply to ships certified for ≤12 passengers, crews of ≤3, trips under 500 m, or excursions. On cruises, Arts 18, 19 and 20(1),(4) do not apply. Member states may exempt public-service routes.

| Right | Rule | Article |
|---|---|---|
| Snacks/meals | Cancellation, or departure expected >90 min late | 17(1) |
| Accommodation | When a night's stay becomes necessary: on board or ashore, plus transport. **Cap €80/night, max 3 nights** (transport excluded) | 17(2) |
| Reroute or refund | Cancellation or >90 min late leaving. Refund within **7 days** | 18 |
| Compensation | **25 %** of the fare for an arrival delay of ≥1 h (journey ≤4 h), ≥2 h (4–8 h), ≥3 h (8–24 h), ≥6 h (>24 h). **50 %** at double those delays. Paid within 1 month, in money if the passenger asks. Carrier may set a minimum of up to €6. A return ticket counts as half the fare per leg | 19 |
| Exemptions | Accommodation does not apply when **weather endangers safe operation**. Compensation does not apply for weather or unavoidable extraordinary circumstances. No rights if the passenger was told before buying | 20 |
| Complaints | To the carrier within **2 months**. | 24 |

**Ferry data**

| Source | What | Access | Licence |
|---|---|---|---|
| Fintraffic Digitraffic (marine) | AIS positions and metadata, port calls (Portnet), MQTT live stream | Keyless. Send a `Digitraffic-User` app header with no personal data. 60 req/min per IP without the header | CC BY 4.0, "Source: Fintraffic / digitraffic.fi, license CC 4.0 BY" |
| aisstream.io | Global AIS websocket | **Key creation disabled. Service shuts down 31 Dec 2026** | not stated |
| Operator APIs | No open, documented ferry status APIs found ⚠ | — | — |

AIS shows where a ship is. It does not say a sailing is cancelled. The agent can infer "still in port 40 min after departure" ⚠, but that is a guess, not a status.

## 2. Buses: Regulation (EU) 181/2011

- **Scope (Art 2):** full rights on regular services of **≥250 km**. Below 250 km, only a few articles apply (non-discrimination, disability, information, complaints).
- **Art 19:** if departure is cancelled, delayed >120 min or overbooked, the operator must offer at once a choice of continuation, rerouting or a refund. If it doesn't, the passenger gets **50 % of the fare** on top of the refund, paid within 1 month. Refunds are due within 14 days.
- **Art 21:** applies to trips scheduled **>3 h**, when departure is cancelled or >90 min late. It covers snacks and meals, plus a hotel and help with transport when a night is needed: **€80/night, max 2 nights**. Art 23(2): no hotel in severe weather or major natural disasters.
- **Art 27:** complain to the carrier within **3 months**.
- **Unlike rail, sea and air, there is no compensation for arriving late.** Money is owed only when the operator fails to offer the choice.
- **FlixBus claims:** through its help-centre complaint and refund forms (help.flixbus.com), with receipts attached. Its terms repeat €80 × 2 nights and the 3-month limit. There is no claims API.
- **FlixBus real-time:** Transitous `feeds/eu.json` lists `https://global.api.flixbus.com/gis/v1/gtfs-rt/flavour/generic/region/eu/agency/bus_train/trip-update` as GTFS-RT. It answered HTTP 200 without a key (566 KB protobuf). Its licence and terms are not published ⚠, so querying Transitous is the safer route.

## 3. Places to stay when stranded

**What the traveller is owed**

| Mode | Hotel duty | Cap | Weather/force majeure |
|---|---|---|---|
| Air, Reg 261/2004 Art 9 | Hotel plus transport when a night becomes necessary. Also two phone calls or emails | **No cap in the text** | Care still owed (CJEU case law ⚠) |
| Rail, Reg 2021/782 Art 20 | Hotel plus transport | 3 nights when the Art 19(10) causes apply. National caps: see 02-passenger-rights | — |
| Sea, Art 17(2) | Accommodation on board or ashore | €80 × 3 nights | No hotel duty in unsafe weather |
| Bus, Art 21(b) | Hotel on trips >3 h | €80 × 2 nights | No hotel duty in severe weather |

The agent should first tell the traveller to ask the carrier to arrange the hotel. If the carrier doesn't, the traveller can book and keep receipts within the cap ⚠.

**Finding a stay without a partnership**

| Option | Access | Prices and availability? | Verdict |
|---|---|---|---|
| OSM via Overpass (`tourism=hotel|hostel|guest_house|apartment`) | **Keyless.** Fair use of about 10,000 queries and <1 GB a day. ODbL, credit OSM | No. Gives name, location, sometimes stars, phone and website | **Use** |
| Google Maps URLs (`google.com/maps/search/?api=1&query=hotels+near+…`) | **Keyless (officially documented)** | Shown to the user in Google Maps | **Use** as a link |
| Booking.com search link (`searchresults.html?ss=…&checkin=…&checkout=…&group_adults=…`) | No key. **The parameters are not officially documented** ⚠ | Shown on Booking | **Use**, but test first |
| Hotelbeds APItude | **Self-service** test key. Evaluation environment only, **50 requests/day**. Going live needs certification | Yes | Optional extra |
| Google Places API | **Self-service**, but needs a Cloud billing account with a card ⚠ | No prices | Not needed |
| Booking.com Demand API | Managed Affiliate Partner contract | Yes | Not allowed |
| Expedia Rapid | Partner application, then a site review | Yes | Not allowed |
| Amadeus hotel APIs | Self-service portal **reported closed 17 Jul 2026** (trade press). Enterprise only now ⚠ | — | Not allowed |

Rule: the agent finds and ranks places and builds the link. **The traveller confirms and pays on the booking site.** The agent never holds card details.

## 4. Phone calls by the agent

**Telephony**

| Provider | Sign-up | Trial limits | Outbound per min (paid) |
|---|---|---|---|
| **Twilio** | Self-service | 30 days and 75 free voice minutes. **Verified recipients only (max 5).** **Voice only within the sign-up country**, set by the phone number you sign up with. Austria and Germany are trial countries. Trial caller number is assigned by Twilio | AT mobile **$0.2730**, or $0.0495 from EEA origin. DE mobile $0.0420, some networks $0.3763 |
| Vonage | Self-service | €2 credit. **Trial voice goes only to your registered number** | not checked |
| Telnyx | Self-service. Card needed for pay-as-you-go | Outbound defaults to **US/Canada only**. International calls need Level 2 verification, about 48 h review. Trial: 10 min per call | Rates not shown on the page |

**Voice model: xAI**
- Realtime speech-to-speech over `wss://api.x.ai/v1/realtime`. Model `grok-voice-3.0` (2.0 deprecated). **$0.08/min**. There is an EU cluster (eu-west-1) with 10 concurrent sessions at base tier.
- Supports German (`de`) among 20+ languages. A line can be sent with `conversation.item.create` to be spoken word for word, for example a fixed AI disclosure.
- The SIP guide covers **inbound only**: Twilio, Telnyx, Plivo and Bandwidth sending calls to `sip.voice.x.ai`. The phone cookbook bridges Twilio Media Streams (μ-law) to the realtime socket for an incoming call. Using the same bridge for an **outbound** call that Twilio places is ⚠ inference, but μ-law is native, so no transcoding is needed.

**Law for an AI calling a person**

| Point | Austria | Germany |
|---|---|---|
| AI disclosure | AI Act Art 50(1) (see 08, M6). Say it in the first sentence | same |
| Unsolicited calls | TKG 2021 §174(1): **advertising calls** need prior consent | UWG §7(2) no. 1: **advertising calls** need express prior consent from consumers, at least presumed consent from businesses. §7(2) no. 2: automated calling machines need express consent |
| Recording | StGB §120: crime to record speech not meant for you, or to pass a recording on without the speaker's consent. A party to the call recording it is not covered by (1) ⚠ | **StGB §201: crime to record anyone's non-public speech without authorisation, including your own call**, up to 3 years |

- **Call to the traveller's contact, at the traveller's request, about their trip:** this is not advertising, so §174 and §7 do not apply ⚠. The person receiving the call is a third party, so the call still needs: the AI disclosure, who it is calling for, and a purpose basis under GDPR (traveller's request).
- **Call to a business** (hotel, operator line), for a service request: also not advertising ⚠. UWG §7(2) no. 2 targets *advertising* by automated callers. AI disclosure is still required.
- **Never record audio.** Keep only the text summary, and tell the person in the first sentence. Whether a live AI transcript counts as "recording" under §201 is untested ⚠.

## 5. Recommended demo setup

**Stay (keyless):**
1. Stranded point = the Berlin Hbf or Amsterdam Centraal coordinates. Overpass query: `nwr[tourism~"^(hotel|hostel|guest_house)$"](around:1500,lat,lon);out center tags;`.
2. Rank by distance, and by stars where tagged. Show the 3 best with OSM phone and website.
3. For each, give a Booking.com link with `checkin`/`checkout`/`group_adults` filled in, plus a Google Maps link. Next to it: "Airline must provide this. Ask the desk first, keep receipts." (no cap in Art 9).
4. "Book" opens the link; the agent pays nothing. Cache one Overpass response as a Wi-Fi fallback.

**One call (self-service, about 15 min of setup):**
1. Teammate A signs up for Twilio with an Austrian mobile, which makes the sign-up country Austria. They verify teammate B's mobile, B playing the traveller's contact (OTP to B).
2. The agent's tool calls Twilio `Calls.create(to=B, from=trial number, twiml=<Connect><Stream url="wss://<tunnel>/media"/></Connect>)`. The server bridges μ-law ↔ `wss://api.x.ai/v1/realtime` (grok-voice-3.0, eu-west-1).
3. Fixed opening line, spoken word for word: "Hallo, hier spricht Lotse, ein KI-Assistent. Ich rufe im Auftrag von [traveller] an, wegen der Reise heute. Das Gespräch wird nicht aufgenommen."
4. Tools during the call: `get_trip_summary`, `end_call`. After the call, the transcript text becomes a line in the final summary.
5. Public URL: an ngrok or cloudflared tunnel ⚠. Fallback if the phone call fails: the same voice session in the browser, without the phone network.

Cost: free within the trial, otherwise about $0.13/min ($0.08 xAI + $0.0495 Twilio, EEA origin), plus the hackathon's Grok credits.

## Risks

- The Twilio trial may assign a non-Austrian caller number or play a trial notice ⚠. Test early in the morning. Vonage (calls the registered number only) is the backup.
- The outbound bridge is not documented by xAI ⚠. Allow 1–2 h. A failed call during the demo should fall back to the browser voice session.
- The Booking.com URL parameters are undocumented and may change. Keep the Google Maps link as the backup.
- The FlixBus feed licence is unknown. Don't redistribute it raw.
- aisstream ends 31 Dec 2026. Don't build on it.
- Legal readings marked ⚠ are not legal advice. Self-booked hotel costs and the transcript-vs-recording question are the soft spots.

## Sources

- Reg 1177/2010 — https://eur-lex.europa.eu/eli/reg/2010/1177/oj
- Reg 181/2011 — https://eur-lex.europa.eu/eli/reg/2011/181/oj
- Reg 261/2004 Art 9 — https://eur-lex.europa.eu/eli/reg/2004/261/oj
- Digitraffic — https://www.digitraffic.fi/en/marine-traffic/, /support/instructions/, /terms-of-service/
- aisstream.io — https://aisstream.io/documentation
- Transitous feeds — https://github.com/public-transport/transitous/blob/main/feeds/eu.json
- FlixBus — https://global.flixbus.com/passenger-rights, https://help.flixbus.com
- Overpass — https://dev.overpass-api.de/overpass-doc/en/preface/commons.html
- Google Maps URLs — https://developers.google.com/maps/documentation/urls/get-started
- Booking.com Demand API — https://developers.booking.com/demand/docs/getting-started/prerequisites
- Expedia Rapid — https://developers.expediagroup.com/rapid/setup
- Hotelbeds — https://developer.hotelbeds.com/documentation
- Amadeus closure — https://www.phocuswire.com/amadeus-shut-down-self-service-apis-portal-developers
- Twilio — https://www.twilio.com/docs/usage/tutorials/how-to-use-your-free-trial-account, https://www.twilio.com/en-us/voice/pricing/at, /de
- Vonage — https://api.support.vonage.com/hc/en-us/articles/212554438
- Telnyx — https://developers.telnyx.com/docs/account-setup/levels-and-capabilities
- xAI — https://docs.grok.com/developers/model-capabilities/audio/voice-agent, …/voice-agent/sip, https://docs.grok.com/developers/pricing, https://docs.x.ai/cookbook/examples/voice-agent-phone
- TKG 2021 §174 — https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20011678&Paragraf=174
- StGB (AT) §120 — https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10002296&Paragraf=120
- UWG §7 — https://www.gesetze-im-internet.de/uwg_2004/__7.html
- StGB (DE) §201 — https://www.gesetze-im-internet.de/stgb/__201.html
