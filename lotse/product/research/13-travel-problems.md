# 13 · Travel problems: what goes wrong, how it is solved today, what Lotse adds

Researched 2026-12-18. Scope: the problem landscape. Flight rules and data are in report 11; boats, buses, stays and phone calls in report 12; rail rights in reports 02 and 10. "Unconfirmed" means the figure comes from a secondary source or I could not read the primary document.

## Short answers

1. **Disruption dominates.** Flight delays and cancellations make up about 83% of German ADR cases (söp/SRUV 2025) and 95% of Austrian apf flight cases (2024). Only about 38% of passengers who are owed compensation claim it (EU estimate for 2018). Rail disruption is a distant second.
2. **Baggage is the most common second problem on the same trip.** Europe has the worst mishandling rate of any region: 12.3 bags per 1,000 passengers (SITA, 2024). Claim deadlines are short: 7 days for damage, 21 days for delay.
3. **The costly but rarer problems** are medical emergencies, car-rental damage disputes (cases doubled from 2021 to 2024), operator insolvency and accommodation not honoured. Lost passports and theft are common but cost less money than time.
4. **Add to the demo:** a checked bag that doesn't arrive, a receipts-and-deadlines ledger that also serves as the insurance pack, and a check on why the flight was cancelled. All three are small, and none breaks the chain.
5. **Leave out of the build:** pickpocketing, roaming, insolvency handling and accessibility booking. Mention the rest in the pitch.

## Ranked table (reach × cost)

| # | Problem | How common | Cost to traveller | Source |
|---|---|---|---|---|
| 1 | Flight delay / cancellation (incl. missed flight connections) | ~287 M passengers in Europe affected by delay or cancellation, 30% of all passengers (2024, AirHelp, industry data, **unconfirmed**). SRUV: ~35,000 of ~42,000 new cases are flights, 82.9% (2025). apf: 53% of flight cases delays, 42% cancellations (2024) | €250–600 compensation per person. apf average recovered €534 per closed flight case (2024). Claim rate about 38% (2018) | [ORF/AirHelp](https://orf.at/stories/3381332/), [SRUV 2025](https://www.tageskarte.io/tourismus/detail/schlichtungsstelle-reise-verkehr-meldet-rekord-fuer-2025.html), [apf 2024](https://wien.orf.at/stories/3303517/), [SWD(2023)386](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:52023SC0386) (38% read via a Council document) |
| 2 | Rail delay / cancellation / missed connection | SRUV ~6,200 cases, 14.8% (2025). apf 1,412 rail applications (2024) | apf average €176 per closed case (2024) | as above; see report 10 |
| 3 | Baggage delayed, damaged, lost | 33.4 M bags mishandled worldwide. Europe 12.3 per 1,000 passengers. 74% delayed, 18% damaged or pilfered, 8% lost (2024) | Up to 1,519 SDR (≈US$2,000) per passenger since 28 Dec 2024, plus days without belongings | [SITA 2025](https://www.sita.aero/resources/surveys-reports/sita-baggage-it-insights-2025/), [Business Traveller](https://www.businesstraveller.com/business-travel/2025/06/13/aviation-mishandled-baggage-rates-improve-in-2024/), [ICAO](https://www.icao.int/sites/default/files/secretariat/legal/LEB%20Treaty%20Collection%20Documents/2024_Revised_Limits_of_Liability_Under_the_Montreal_Convention_of_1999_en.pdf) |
| 4 | Strikes (ATC, airline, rail) | 2023 ATC strikes: >11 M passengers affected (A4E tally, **unconfirmed**). 2024 SRUV peak partly strike-driven | Same as #1. An ATC strike usually removes compensation but not care | [Eurocontrol strike note](https://www.eraa.org/sites/default/files/eurocontrol-impact-atm-related-strikes_2023-11-15_09_42_22.pdf) |
| 5 | Illness / medical emergency abroad | 34% of UK travel-insurance claims are medical (2024). ~242 M EHICs in circulation (2022) | Average medical payout £1,528. Medical claims total £262 M of £472 M (2024, UK) | [ABI via Insurance Times](https://www.insurancetimes.co.uk/news/travel-insurance-payouts-reach-472m-for-2024-abi/1456142.article), [EC EHIC](https://employment-social-affairs.ec.europa.eu/news/european-health-insurance-card-20th-anniversary-2024-12-11_en) |
| 6 | Travel-insurance claims (all causes) | >500,000 UK claims (2024). Cancellation ~27%, lost possessions ~21% (Which? survey, year unclear) | £472 M paid (2024, UK) | ABI as above; [Which?](https://www.which.co.uk/news/article/the-most-common-travel-insurance-claims-revealed-aEpbn8J7cUzN) |
| 7 | Car-rental disputes | ECC-Net cases: 2,545 (2021) → 5,305 (Jan–Nov 2024). >20% are disputed damage charges (2023) | Damage charges and deposits, often hundreds of euros (no average published) | [ECC-Net](https://www.eccnet.eu/news/largest-number-car-rental-cases-3-years-0) |
| 8 | Accommodation not honoured / not as described / scam | No EU-wide figure. ECC Ireland: hotels 6% of complaints (2025). Which?: 14% of guests who had a problem found it not as described (date unclear). Fraud complaints highest on Booking.com | Night's cost plus a last-minute rebooking | [ECCI 2025](https://www.eccireland.ie/wp-content/uploads/2026/08/2026.08.25-ECCI-Annual-Report-2025-ENG-web-version.pdf), [Which?](https://www.which.co.uk/news/article/top-hotel-booking-site-problems-revealed-afcXV5d8Bjm3), [Which? scams](https://www.which.co.uk/news/article/the-scam-crisis-on-booking.com-aAj2P4i2c06f) |
| 9 | Refunds for cancelled bookings | Main reason in 42% of apf rail cases (2024, report 07). Package cases at SRUV tripled to 531 (2025). ECC-Net flags vouchers pushed instead of refunds (2024) | Full ticket or package price held back | SRUV, [ECC-Net 2024](https://www.ecc.fi/uploads/sites/4/ecc_net-report2024.pdf) |
| 10 | Lost / stolen passport | UK alone: ~30,000 emergency travel documents a year (FCDO). No EU-wide count found | Fees, missed flights, 1–3 days | [FCDO](https://www.gov.uk/guidance/consular-assistance-how-the-foreign-commonwealth-development-office-provides-support) |
| 11 | Pickpocketing / theft | No victimisation rate found. Barcelona ~239 thefts a day (2025 police data, via Quotezone, **unconfirmed**) | Phone, cards, documents | [Quotezone](https://www.quotezone.co.uk/travel-insurance/guides/pickpocketing-statistics-in-europe) |
| 12 | Package / airline insolvency | Rare but huge: Thomas Cook stranded ~600,000 people (2019). FTI bookings worth "high three-digit millions" (2024). Average loss €431 per passenger in airline insolvencies (ECC-Net 2024) | Whole holiday, repatriation | [Euronews](https://www.euronews.com/2019/09/23/thomas-cook-collapses-stranding-600-000-holidaymakers-around-the-globe), [Tagesspiegel](https://www.tagesspiegel.de/wirtschaft/keine-losung-gefunden-fti-storniert-alle-reisen-11833982.html), ECC-Net 2024 |
| 13 | Accessibility assistance failures | 5.99 M assistance users at UK airports (2025). About a quarter dissatisfied (Which?). 67% of EDF respondents say air travel isn't equally accessible (2025) | Missed flights, injury, dignity | [UK AAIG 2026](https://assets.publishing.service.gov.uk/media/6ad7657813c9ff4fd08ed5fb/2026-aviation-accessibility-implementation-group-annual-report.pdf), [EDF](https://www.edf-feph.org/air-travel-report-exposes-multiple-barriers-for-passengers-with-disabilities/) |
| 14 | Overbooking / denied boarding | **No EU-wide figure found** | €250–600 + rerouting | n/a |
| 15 | Roaming | Mostly solved in the EU. Ferry, plane and satellite networks are not covered | Bill shock (no figures) | [vzbv 2026](https://www.vzbv.de/sites/default/files/2026-09/26-08-21_vzbv_input_BEREC%20opinion%20on%20the%20Roaming%20Regulation.pdf) |
| 16 | Language barriers | No robust figure | Worsens all of the above | ECC-Net car rental |

## Solution paths today, and what Lotse can do

E2E = Lotse can do it end to end within the constraints. Prep = it prepares and the traveller sends or pays. Fit = fit with the demo chain (Berlin–Amsterdam cancellation).

| Problem | Rights, channel, deadline | What goes wrong | Lotse: E2E / Prep · data needed | Fit · Effort · Value |
|---|---|---|---|---|
| Flight disruption | Reg 261. Airline form, then ADR | 62% never claim. Blanket "extraordinary circumstances" | In the chain (report 11) | Core |
| Rail / missed connection | Reg 2021/782 | Separate tickets lose connection rights | In the chain (report 10) | Core |
| Baggage | Montreal Art. 31: written complaint within **7 days** (damage) or **21 days** (delay). Sue within 2 years. PIR at the airport desk before leaving the hall | No PIR filed. Receipts for essentials not kept. Deadline missed | E2E: reminder, receipts list, deadline tracking. Prep: PIR text, claim letter to the airline. Data: WorldTracer ref (traveller enters it), airline claim form URLs | **High · S · High** |
| Strike / cancellation cause | Airline's own staff strike: compensation is owed (CJEU C-28/20, 2021). ATC strike: no compensation, but care and rerouting still apply | Airlines label everything "strike" or "weather" | E2E: ask the traveller for the stated reason, explain the effect, put it in the claim. Data: news/Eurocontrol notices (public) | **High · S · Med** |
| Expenses and insurance | Policy terms. Usually needs carrier confirmation, receipts and a police report for theft | Missing documents, late notice | E2E: ledger of receipts, cancellation proof and timeline exported as one pack. Prep: the insurer claim (insurer portals, no API) | **High · S · High** |
| Medical | EHIC: state healthcare on local terms (no private care, no repatriation). 112. Insurer's line | No card. Private clinic bills | E2E: nearest public hospital or pharmacy, insurer number. Data: OSM, the traveller's policy | Low · M · High |
| Car rental | No specific EU law. Contract, chargeback, ECC-Net | Old damage blamed on the renter. Upsells | E2E: timestamped photo walk-round. Prep: dispute letter | Low · M · Med |
| Accommodation | Contract or platform terms. In a package: the organiser must fix it, with a price reduction (PTD Art. 13–14) | No booking on arrival. Fake listing | E2E: alternative stay (report 12). Prep: call, platform complaint | Med · S–M · High |
| Refunds | Air: 7 days (Reg 261 Art. 8). Package: 14 days (PTD Art. 12(4)). Rail: 1 month | Vouchers instead of cash. Silence | Prep: refund demand letter with deadline, then ADR form. E2E: deadline watch | Med · S · Med |
| Lost passport | Police report. Own embassy, or any EU state's if absent (Dir. 2015/637). EU emergency travel document (Dir. 2019/997) | Wrong office, missing ID copy | E2E: nearest embassy, checklist. Prep: police report in the local language. Data: public embassy lists, OSM | Low · S · Med |
| Theft | Police report (insurers want it quickly). Block cards | No report filed | E2E: card-blocking numbers. Prep: report text | Low · S · Med |
| Insolvency | PTD Art. 17: fund refunds and repatriates (e.g. DRSF). Flight-only bookings not protected | Separately booked parts are not covered | Prep: identify the fund, claim form, chargeback letter | Low · M · High, rare |
| Accessibility | Reg 1107/2006: notify **48 h** ahead. Rail: 24 h | Airline doesn't pass the request on to the airport | Prep: request and confirmation chase | Low · M · High for few |
| Denied boarding | Reg 261 Art. 4, as for cancellation | Volunteers accept vouchers worth less than what's owed | Same engine as #1 | Med · S · Med |
| Roaming | Roam-like-at-home until 2032 (Reg 2022/612), EU/EEA, land networks only | Bill shock at sea, in Switzerland | E2E: warning before a ferry | Low · S · Low |
| Language | n/a | Worsens everything | Lotse's calls speak the local language | Built in |

## Recommendation

**(a) Add to today's demo chain (all small, all sit inside the existing story):**
1. **Bag didn't make it.** The traveller's checked bag is stuck after the cancellation and they take the train. Lotse flags the 21-day deadline (7 if damaged), drafts the delayed-bag claim and starts a receipts list for essentials. It runs right after the train step.
2. **One ledger, two claims.** Every cost in the chain (train, hotel, meals, essentials) goes into one ledger with a deadline per claim. The summary exports it as the airline claim and as an insurance evidence pack. It upgrades the summary rather than adding a step.
3. **Why was it cancelled?** Before computing what is owed, Lotse takes the airline's stated reason and explains its effect: an airline staff strike means compensation, an ATC strike means care only. It sits in the compensation step and uses report 11's rules.

**(b) Pitch, "Lotse also handles":**
- **Lost passport:** nearest embassy (any EU state's if yours has none), what to bring, and a police report in the local language.
- **Medical:** nearest public hospital, your EHIC rights, and a call to your insurer.
- **Hire car:** timestamped photos at pick-up and return, and a dispute letter if you're charged.
- **Booking not honoured:** it calls the property, finds tonight's alternative and files the complaint.
- **Refund held back:** a demand letter with the legal deadline, then arbitration.
- **Theft:** card-blocking numbers and a police report ready to hand in.
- **Accessibility:** it books assistance 48 hours ahead and chases the confirmation.

**(c) Leave out:**
- **Pickpocketing prevention:** no reliable data and nothing an agent can do.
- **Roaming:** mostly solved by EU law, low value.
- **Insolvency flows:** rare, and they need fund-specific forms.
- **Filing insurance claims:** insurers run portals with no APIs, and Lotse never files anyway. The evidence pack in (a)2 covers it.
- **Overbooking as its own feature:** it uses the same engine as cancellation.
