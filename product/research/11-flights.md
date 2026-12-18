# 11 · Flights: EU 261 rules, claims, status data, rebooking

Researched 2026-12-18 for the demo chain in Direction D: a flight is cancelled (e.g. Berlin to Amsterdam), the agent finds a train, works out what the airline owes, shows the duty of care and prepares the claim. ⚠ marks a point that is unclear or unconfirmed. **(s)** means the figure comes from a search summary and the page itself was not read. **(m)** means a CJEU case number and holding given from background knowledge and not re-read today. ⚑ means a self-service sign-up (minutes, no contract). EUR-Lex blocked automated fetching all session, so the reform was read in the Council's final text, [PE-CONS 39/2/26 REV 2](https://data.consilium.europa.eu/doc/document/PE-39-2026-REV-2/en/pdf). Web searches ran out partway through, and parts 2–4 have gaps (marked).

## Short answers

1. **The reform passed, but it does not apply yet.** [Regulation (EU) 2026/2202](https://eur-lex.europa.eu/eli/reg/2026/2202/oj/eng/pdf) was adopted on 16 Sep 2026 and published in OJ L on 2 Oct 2026. It applies from **23 Oct 2027** ([EEA-Lex](https://www.efta.int/eea-lex/32026R2202) "compliance date"; also Air Journal and Lovguiden (s)). The EP approved the conciliation text on 7 Jul 2026 (P10_TA(2026)0238) (s). **Today's flights follow the unamended 261 and its case law**, so the engine needs both rule sets, keyed by flight date.
2. **Demo case, BER→AMS cancelled (under 1,500 km):** €250 is owed unless the airline gave 14+ days' notice, or offered a reroute within the Art. 5 time windows, or proves extraordinary circumstances. A train of about 6 h misses the "arrive <2 h late" window, so the €250 stays. The airline also owes meals, a hotel if a night is needed, transport, and two calls.
3. **Claims:** every airline in scope has an online form. It needs the booking code, flight number and date, names, and an IBAN. Lufthansa and Austrian publish power-of-attorney forms. Ryanair accepts third parties only after the passenger has claimed directly and waited 14 days. The safe pattern is the same as for rail: pre-fill the claim and let the traveller send it.
4. **Status data with no contract:** AeroDataBox ⚑ (RapidAPI Basic is free, 400 units/month, has a `Canceled` status and 365 days of history) is the best fit. Aviationstack's free tier (100 requests/month, no history) and FlightAware Personal ($5 of free credit, no history) are backups. OpenSky cannot see cancellations.
5. **Rebooking:** Duffel is the only self-service flight-search API found. Test mode is free but returns only a fake airline. Live mode needs account activation (business details), and searches without bookings are charged. Amadeus Self-Service closed on 17 Jul 2026 (s). The Kiwi Tequila status is ⚠ unconfirmed. For the demo, the alternative is the train (see 03 and 09), not a new flight.

## 1. Rules: Regulation 261/2004 as it applies today

| Rule | Today (flights before 23 Oct 2027) | From 23 Oct 2027 (2026/2202, read in PE-CONS) |
|---|---|---|
| Scope | Departures from the EU on any airline; arrivals in the EU on an EU airline unless the traveller already got benefits under non-EU law; also IS, NO, CH ([Your Europe](https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm)) | Not checked |
| Compensation | €250 for ≤1,500 km; €400 for intra-EU >1,500 km and others 1,500–3,500 km; €600 otherwise. Great-circle distance to the final destination | Same amounts (Art. 7(1)); distance by great circle, first origin to final destination (7(5)) |
| 50% reduction | If rerouted and arriving within 2/3/4 h of schedule, by band (€125/200/300) | Only band (c): arrival ≤4 h late (7(2)); also cuts if a reroute leaves earlier than booked (7(3)) |
| Delay compensation | 3 h+ at arrival: Sturgeon C-402/07 and C-432/07 (2009), confirmed in Nelson C-581/10 (m) | Arrival delay >3 h, now in the text (Art. 6(4)) |
| Cancellation notice | No compensation if told ≥14 days before; or 7–14 days before with a reroute departing ≤2 h early and arriving <4 h late; or <7 days before with ≤1 h early and <2 h late. The airline proves when it informed the passenger | 14 days; or <14 days with a reroute departing ≤1 h early and arriving <2 h late (5(5)). The 7-day tier is gone |
| Rerouting | Art. 8: refund, reroute "at the earliest opportunity" or later, under comparable conditions. Rail is not named in the article. ⚠ The 2016/2024 Commission guidelines reportedly allow other modes; text not read (EUR-Lex blocked) | Other modes named (8(2)(e)). The airline stays liable for arrival-delay compensation. Self-reroute allowed if nothing is offered within 3 h; reimbursed up to 400% of the ticket within 14 days (8(3)) |
| Care | Meals and refreshments in proportion to the wait; hotel if a night stay is needed; transport to it; two calls or emails. Care starts at 2 h / 3 h / 4 h by band; at 5 h+ delay, a refund. If care isn't given, keep receipts and claim them back | Refreshments every 2 h; a meal after 3 h, then every 5 h, max 3 a day; internet plus two calls. Hotel and transport. Hotel capped at **3 nights** only in extraordinary circumstances (9(6)); own expenses repaid within 14 days |
| Extraordinary circumstances | Weather, ATC decisions, security risks, political instability. Strikes by the airline's own staff are not extraordinary (SAS, **C-28/20**, 23 Mar 2021, [press release](https://curia.europa.eu/jcms/upload/docs/application/pdf/2021-03/cp210039en.pdf)); nor are wildcat strikes (Krüsemann C-195/17 (m)). Technical faults usually are not (Wallentin-Hermann C-549/07; van der Lans C-257/14 (m)). Bird strikes can be (Pešková C-315/15 (m)). External strikes (ATC, airport staff) can be | Non-exhaustive Annex: weather incompatible with safe flight; ATM and airport capacity limits; strikes at airports, ATC or ground handlers; **own-staff strikes only if the demands are ones only public authorities can meet**; hidden manufacturing defects revealed by the manufacturer or an authority; damage from third parties or animals. The airline must name the Annex item and show the causal link and that it took reasonable measures (7(9)) |
| Deadlines | 261 sets none; national limitation applies (Moré v KLM, C-139/11, 2012 (s)). **DE: 3 years** (BGB §§195, 199, from the end of the year) (s); **NL: 2 years** ⚠ not confirmed from a primary source; **AT:** ⚠ not checked | Passenger must claim **within 9 months**; airline must pay or justify within 30 days and send claim instructions within 96 h of the journey (7(4), 7(9)). ⚠ Whether national court limits change was not checked |
| Third parties | No rule in 261 | "The operating air carrier may require evidence of a valid mandate" (7(9)) |
| Missed connections | Covered on one booking (Folkerts C-11/11 (m)) | Written in (Art. 6b): rerouting, care, and compensation if >3 h late at the final destination |

**Enforcement:** In Germany, the [LBA](https://www.lba.de/EN/AirPassengersRights/Complaint_Procedure/Complaint-_Procedure_node.html) takes complaints for flights up to 2 years old, after the airline has been asked. It can fine airlines but does not collect individual claims, and a complaint does not stop limitation (s). In the Netherlands, the ILT takes complaints (⚠ deadline cited as 1 year in older sources (s)). Austria: apf ⚠ not checked. Your Europe: complain to the airline first; if there is no answer within 2 months, go to the national body, ADR or the European Small Claims procedure.

## 2. Claim channels

| Airline | Channel | Details needed | Representative | Notes |
|---|---|---|---|---|
| Lufthansa | [Online application](https://www.lufthansa.com/us/en/support/fast-compensation/compensation-flight-disruptions), feedback form, post | Booking details, receipts, bank details | [PoA form](https://www.lufthansa.com/content/dam/lh/documents/common/power-of-attorney/lh_power-of-attorney_EN.pdf): names, addresses, flight, date, booking code (s) | The page itself returned 403 to fetching |
| Austrian | Online form ⚠ URL not confirmed | as LH ⚠ | [PoA form](https://www.austrian.com/content/dam/austrian/global/documents/footer/os_power-of-attorney_EN.pdf) (s) | Lufthansa Group |
| Eurowings | ["Ausgleichsanspruch" claim site](https://www.eurowings.com/en/faq/flight-disruptions/claims-and-compensation.html) | Flight and booking data, bank details (s) | ⚠ No PoA form found | |
| KLM | [klm.com/claim](https://www.klm.com/claim) | 6-character KLM/AF booking code (s) | ⚠ Not stated | Travel-agent bookings: no online refund. Compensation goes to the operating carrier (s) |
| easyJet | [EU261 portal](https://www.easyjet.com/claim/en/eu261); a separate expense form | Booking ref (E… or K…), EZY/EJU/EZS flight number, receipts (s) | Booker or passenger; ⚠ agencies not addressed | Says industrial action isn't eligible, which goes beyond C-28/20 for its own staff |
| Ryanair | [Help centre EU261](https://help.ryanair.com/hc/en-ie/sections/12488602662545-EU-261-Passenger-Rights) | ⚠ Not read | Only after a direct claim plus 14 days or an unsatisfactory answer, with proof of authority ([T&Cs](https://www.ryanair.com/ie/en/useful-info/help-centre/terms-and-conditions/termsandconditionsar_197583062)) (s) | Campaigns against "claims chasers" |

**Claim agencies.** In Germany, AirHelp-style firms work as registered debt collectors under the RDG, by assignment of the claim. The BGH (II ZR 84/20, Air Berlin) upheld collection by a registered collector. Lower courts split in 2025–26 on collectors registered abroad: AG Erding held an unregistered assignment void, LG Memmingen did not (s). Whether CJEU C-11/23 (29 Feb 2024) struck down an airline's no-assignment clause was not confirmed. ⚠ Austria not checked. **For Lotse:** don't take assignments and don't collect money. Pre-fill the claim and let the traveller submit it, which avoids the RDG question.

## 3. Flight status data

| Source | Access | Free tier | Live status + cancellations | Past flights | Limits / licence |
|---|---|---|---|---|---|
| [AeroDataBox](https://aerodatabox.com/pricing/) | ⚑ RapidAPI or API.Market key; direct from $19 | RapidAPI Basic: free, 400 units/month, 1 req/s | Yes: `status` includes `Canceled`, `CanceledUncertain`, `Delayed`, `Diverted` (OpenAPI spec). Endpoints: `/flights/number/{n}/{date}`, airport FIDS, airport-to-airport distance | 365 days on Basic | Basic is non-commercial, attribution required. Flight status is Tier 2 (2 units), so about 200 calls a month. Coverage not worldwide |
| [Aviationstack](https://aviationstack.com/pricing) | ⚑ key | 100 requests/month, non-commercial | Real-time, "30–60 s" delay. `cancelled` status ⚠ not confirmed (docs not read) | Not on Free (from $49.99) | |
| [FlightAware AeroAPI](https://www.flightaware.com/commercial/aeroapi/) | ⚑ account plus card ⚠ | Personal: up to $5/month of free query fees | Flight info at $0.005 per result set; cancellation alerts need Standard ($100/month) | Not on Personal | Personal is for personal and academic use only, 10 result sets/min |
| [OpenSky](https://openskynetwork.github.io/opensky-api/rest.html) | Anonymous or ⚑ OAuth client | 400 / 4,000 credits a day | **No**: built from transponder data, so a cancelled flight never appears | Flights batched nightly; max 2-day windows | ⚠ Terms not read |
| [Lufthansa Open API](https://developer.lufthansa.com/docs) | ⚑ Public Plan ⚠ sign-up not confirmed | "Limited number of requests" | Flight status by route and airport; LH Group only. ⚠ Cancel field not read | ⚠ | Commercial use needs the Partner Plan |
| Airport sites (BER, AMS) | Web pages | – | Yes on departure boards | Usually today only | ⚠ Schiphol's public flight API not checked today; scraping is fragile |

## 4. Rebooking

- **[Duffel](https://duffel.com/pricing)** ⚑: test mode is free and returns "Duffel Airways" offers only. Live mode needs account activation with business details ("under 2 minutes" (s)). Fees: $3 per order, 1% for Managed Content, $2 per paid ancillary. Searches beyond a 1,500:1 search-to-book ratio cost $0.005 each, so with no bookings every live search is charged. **Use only for a clearly labelled test search, if at all.**
- **Amadeus Self-Service:** closed on 17 Jul 2026. Production access now needs an Enterprise contract (PhocusWire, Skift, AirLabs (s)). Not usable.
- **Kiwi Tequila:** ⚠ status not confirmed (the page is JavaScript only). Believed closed to new partners; treat as needing approval.
- **Conclusion:** no contract-free API books flights. The demo shows the airline's own rebooking duty, finds the train (rail sources in 03 and 09), and links to the airline's rebooking page.

## 5. Recommended demo setup

1. **Detect:** AeroDataBox via RapidAPI Basic ⚑: `GET /flights/number/{flight}/{date}` returns `status=Canceled`. Before the demo, find a real recent cancellation in the 365-day history and save its JSON as a fixture to replay if the network fails.
2. **Distance:** the AeroDataBox distance endpoint, or a local great-circle calculation from airport coordinates (BER–AMS is under 1,500 km, so band €250).
3. **Rules:** the old-regime engine (below), plus a `regime` switch for flights from 23 Oct 2027.
4. **Train:** rail journey search (see 03 and 09), shown as the reroute the airline must pay for or the traveller books.
5. **Care and hotel:** list what the airline owes now, and whether a hotel is needed given the time of arrival.
6. **Claim:** pre-fill the airline's form fields and a cover letter citing Art. 5, 7, 8 and 9. The traveller sends it. Save receipts for care costs.

**Engine fields:** `flight_no`, `operating_carrier`, `marketing_carrier`, `carrier_is_eu`, `dep_airport`, `arr_airport`, `dep_in_eu`, `arr_in_eu`, `scheduled_dep`, `scheduled_arr`, `actual_arr`, `status` (cancelled / delayed / diverted / denied boarding), `notice_given_at`, `distance_km` (great circle, first origin to final destination), `band`, `intra_eu`, `regime` (2004 / 2026_2202, by flight date), `reroute_offered` {dep, arr, mode}, `arrival_delay_min`, `reduction_pct`, `compensation_eur`, `extraordinary_claimed`, `cause_category` (weather / ATC / external strike / own-staff strike / technical / other), `cause_is_extraordinary` (per case law, or per the Annex after 2027), `care_due` {meals, hotel_nights, transport, calls}, `care_threshold_h`, `refund_due_5h`, `self_reroute_allowed`, `self_reroute_cap`, `claim_channel_url`, `required_fields[]` (booking code, names, flight, date, IBAN, receipts), `representative_allowed`, `limitation_country`, `limitation_years`, `claim_deadline`, `enforcement_body`, `source_url`, `checked_on`.

## Risks

- **The cause is unknown at claim time.** Airlines rarely say why a flight was cancelled. The engine should state "€250 owed unless the airline proves extraordinary circumstances", not promise payment.
- **Rail as a reroute:** under today's text this rests on Commission guidance that was not re-read (⚠). If the traveller books the train themselves, repayment is not guaranteed before 2027.
- **Free-tier licences** (AeroDataBox Basic, Aviationstack Free, FlightAware Personal) are non-commercial. That is fine for a hackathon demo, but a product needs paid plans.
- **Quotas are small** (about 200 AeroDataBox status calls a month). Cache responses and use a fixture.
- **Two regimes:** the reform changes notice rules, extraordinary circumstances and deadlines from 23 Oct 2027. The final OJ text was not read (EUR-Lex blocked); the article numbers here come from PE-CONS.
- **Gaps from the search cut-off:** Austrian limitation and agency law, the Dutch 2-year rule, Ryanair and Austrian form fields, Aviationstack status values, Kiwi.
