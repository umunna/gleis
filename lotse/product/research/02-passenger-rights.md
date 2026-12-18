# 02 · Rail passenger rights, Austria and Germany

Researched 2026-12-18 from primary sources. Law: [Regulation (EU) 2021/782](https://publications.europa.eu/resource/celex/32021R0782.ENG.xhtml) ("Reg"), Austrian [EisbBFG](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20008278) (as amended 2024), German [EVO 2023](https://www.gesetze-im-internet.de/evo_2023/). Railway pages: [ÖBB FAQ](https://www.oebb.at/en/fragen-und-antworten/rechte-pflichten/fahrgastrechte), [ÖBB delays](https://www.oebb.at/en/reiseplanung-services/nach-ihrer-reise/fahrgastrechte/zugverspaetungen), [DB rules](https://www.bahn.de/service/informationen-buchung/fahrgastrechte/rechtliche-regelungen), [DB FAQ](https://www.bahn.de/faq/pk/service/buchung/fahrgastrechte), [apf FAQ](https://en.apf.gv.at/faq-schlichtungsverfahren-bahn).

## Short answers

1. **Compensation:** 25% of the fare at 60–119 min late, 50% at 120+ min. No payout under €4. The delay that counts is **arrival at the ticket's final destination**, not the original train's delay.
2. **Rerouting:** if a rerouted traveller arrives less than 60 min late, **nothing is owed** (Art. 19(9)). **calcRefund is wrong for rerouted travellers.**
3. **20-minute rule:** German only (EVO §11 for local tickets; DB tariff for domestic Sparpreis). ÖBB frees Sparschiene tickets at 60 min.
4. **Extra costs:** meals and hotel from 60 min late. Taxi only in narrow cases. Caps: Austrian regional €65 taxi / €100 hotel; German local €120.
5. **Biggest exception:** **Austrian single tickets used only on regional trains (R, REX, CJX, S-Bahn) get no compensation.** Severe weather and third-party causes remove compensation, not help on the spot.
6. **Claims:** ÖBB uses a bot, a contact form or paper; DB its account, order lookup, app or paper. Deadline about one year. Whether an app may claim for the traveller is undecided.
7. **Wording:** say "estimated" and name the conditions; never a firm figure.

## 1. Delay compensation

- 25% at 60–119 min, 50% at 120+ min ([Reg Art. 19(1)](https://publications.europa.eu/resource/celex/32021R0782.ENG.xhtml)). The base is "the full price which the passenger actually paid for the delayed service". A return ticket counts the leg's price, or half if the legs aren't priced (Art. 19(3)).
- Railways may refuse payouts under up to €4 per ticket (Art. 19(8)); ÖBB and DB both use €4.
- The delay counted is the delay "between the places of departure and final destination stated in the ticket" (Art. 19(1)). DB: once the traveller reaches the destination ≥60 min late, "unabhängig davon, welcher Zug … die Verspätung verursacht hat" ([DB FAQ](https://www.bahn.de/faq/entschaedigungsanspruch-nahverkehrszug-spaet-anschluss-fernverkehr-verpasst)). ÖBB's bot asks for "arrival delay of 60+ minutes".
- Nothing is owed if the traveller took the Art. 18 full refund (19(1)), knew of the delay before buying (19(9)), or the delay arose outside the EU (19(4)).
- Payment is due within one month; vouchers only if the traveller doesn't ask for money (Art. 19(7)).

## 2. Rerouting: the deciding rule

> "Passengers shall not have any right to compensation if they are informed of a delay before buying a ticket, or if a delay due to continuation on a different service or re-routing remains below 60 minutes." ([Reg Art. 19(9)](https://publications.europa.eu/resource/celex/32021R0782.ENG.xhtml))

So compensation follows the **actual arrival delay at the ticket's destination**, whichever train got the traveller there.

**Verdict on `calcRefund` (tools.js):** the 25%, 50% and €4 maths matches the law, but the input is wrong. It gets the original train's delay, so a traveller rerouted to arrive 35 min late is still quoted 25%. It should:

1. Use actual (or, mid-trip, forecast) arrival minus scheduled arrival at the ticket's final destination.
2. Return €0 when that delay is under 60 min, however late the original train was.
3. Return €0 for Austrian domestic single tickets on regional trains only (§5).
4. Return €0 if the traveller takes the full refund under Art. 18(1)(a).
5. Use the price of the delayed leg, or half the price of a return ticket (Art. 19(3)).
6. Mark Art. 19(10) causes as "may not be paid".

Rerouting carries its own rights. If the railway arranges rerouting, it must not cost the traveller extra (Art. 18(2)). If no rerouting is offered within **100 min** of the scheduled departure, the traveller may book rail, coach or bus and claim back "necessary, appropriate and reasonable costs" (Art. 18(3)). ÖBB adds that options it organises come first, and the cheapest must be chosen.

## 3. Cancellations, missed connections, 20 minutes

- If the traveller can expect to arrive ≥60 min late, they choose: full refund, rerouting at the earliest opportunity, or rerouting later (Art. 18(1)). Missed connections count only on a through-ticket or tickets bought in one transaction (Art. 12(3)). If a vendor combined separate tickets, the vendor owes a refund plus 75% (Art. 12(4)).
- **Germany:** with a local-only ticket, the traveller may take another train when they expect to arrive ≥20 min late ([EVO §11(1) no. 1](https://www.gesetze-im-internet.de/evo_2023/__11.html)). The railway may exclude this for heavily discounted fares, including the Deutschlandticket ([EVO §3(2),(4)](https://www.gesetze-im-internet.de/evo_2023/__3.html)). DB lifts train-binding "automatisch" at 20 min on domestic tickets and at 60 min on international ones. That is DB's tariff, not law.
- **Austria:** no 20-min rule. Sparschiene holders may take the next train if theirs is cancelled or ≥60 min late ([ÖBB FAQ](https://www.oebb.at/en/fragen-und-antworten/rechte-pflichten/fahrgastrechte)). The railway extends or upgrades the ticket as needed (EisbBFG §8(1)).

## 4. Extra costs

- At ≥60 min late or on cancellation, the railway offers meals "in reasonable relation to the waiting time". If a night's stay is needed, it offers a hotel plus transfer, limited to 3 nights for Art. 19(10) causes. If the train is stuck on the track, it offers transport off it ([Reg Art. 20(2)](https://publications.europa.eu/resource/celex/32021R0782.ENG.xhtml)).
- **Austria, regional and suburban trains:** reasonable public alternatives come first. Caps: **€65 taxi, €100 hotel**, with no cap for people with reduced mobility (EisbBFG §2(2)). ÖBB requires a taxi certificate from the train attendant, which "does not constitute an entitlement to a refund".
- **Germany, local tickets:** a taxi or other transport is allowed only if planned arrival is 0:00–5:00 with ≥60 min delay, or the day's last train is cancelled. Cap: **€120** (EVO §11(1) no. 2, §11(2)). Art. 20 meals don't apply on German local trains ([EVO §2(1)](https://www.gesetze-im-internet.de/evo_2023/__2.html)).

## 5. Exceptions

- **Austrian regional trains:** suburban and regional services are excluded from Art. 19(1)–(4) and (7)–(9) (EisbBFG §2(2)). ÖBB confirms "no entitlement" for single tickets on R, REX, CJX or S-Bahn alone, unless the same ticket includes a long-distance train. *This covers the Mürzzuschlag S1 kiosk.* Germany has no such exclusion.
- **Force majeure:** no compensation if the railway proves extreme weather, major disasters or health crises, passenger fault, or third parties such as people on the track, cable theft or police (Art. 19(10)). Strikes and infrastructure faults stay compensable. DB: "Ein gewöhnliches Unwetter fällt nicht unter diese Kategorie" ([DB FAQ](https://www.bahn.de/faq/gibt-es-auch-faelle-in-denen-ich-keine-verspaetungsentschaedigung-erhalte)). **Unclear for ÖBB:** its pages are silent, and press reports (secondary) say ÖBB still pays for weather. Rerouting and assistance apply regardless.
- **Season tickets:** each railway's own scheme applies (Art. 19(2)).
  - Austria: tickets valid 6+ months pay at least 10% of the monthly fare share for each month punctuality misses target (≥95% for regional trains). Shorter tickets: claim after expiry (EisbBFG §§4–5). ÖBB travelcards pay €1.50 per delay of ≥20 min.
  - DB: €1.50 (local) or €5 (long-distance) in 2nd class, with 20-min delays added up, at most 25% of the ticket value. BahnCard 100: €10. The Deutschlandticket counts as a local season ticket.
- **Discounted tickets:** compensation is a share of the price paid, so a free ticket gets €0.
- **Cross-border:** delays outside the EU are excluded (19(4)). Separate tickets disclosed before purchase carry no liability for missed connections (Art. 12(5)). ÖBB's bot takes only ÖBB tickets.

## 6. How to claim

| | ÖBB | DB |
|---|---|---|
| Online / app | Fahrgastrechte.Bot; contact form. App not listed | Account or DB Navigator → "Entschädigung beantragen"; or order lookup with **12-digit order number + surname**, no login ([DB FAQ](https://www.bahn.de/faq/wie-kann-ich-meine-entschaedigung-beantragen)) |
| Paper | Form + ticket + receipts to ÖBB Kundenservice, Postfach 75, 1020 Wien | [Fahrgastrechte-Formular](https://cms.static-bahn.de/wmedia/redaktion/aushaenge/fahrgastrechte/Fahrgastrechte-Formular_deutsch-feb25-2.pdf) to Servicecenter Fahrgastrechte, 60647 Frankfurt |
| Details | Ticket or booking code, receipts, delay confirmation | Itinerary, ticket, price proof, receipts, bank details (pays only to that account) |
| Deadline | 1 year after ticket validity ends | 12 months / 1 year after validity |

- Railways must accept the EU common form, may not reject a claim for skipping it, and must help clarify vague claims (Art. 18(7), 19(6)).
- **Unclear:** the Regulation itself sets no deadline for compensation claims. DB credits its 12 months to the Regulation, but the three months in Art. 28(2) apply to complaints.
- **Third parties:** apf accepts a representative "or a person of trust" with power of attorney ([apf FAQ](https://en.apf.gv.at/faq-schlichtungsverfahren-bahn)). ÖBB and DB don't say whether an app may file or take over the claim (**open question**). The safe pattern is to pre-fill the railway's form for the traveller to send (C8b).
- **Disputes:** apf (free, after a month without reply) or the German Schlichtungsstelle.

## 7. What the product may say

This is inference; no source governs app wording. The railway decides: it can invoke Art. 19(10) and it computes the delay and the fare base. So "Your refund is €15" can be false. Instead, write: "Estimated compensation: €15 (25% of €60, if you reach Graz Hbf 60+ min late). ÖBB decides." Also:

- Show €0 with the reason for Austrian regional trips, rerouted arrivals under 60 min, and weather or third-party causes.
- Never say "rebooked" or "sent" unless it happened.
