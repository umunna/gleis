# 09: Live train data across the EU

Researched 2026-12-18. Extends 03 (Austria). Rule: no partnerships or contracts. **Keyless** = open URL. **Self-service** = sign up for a key yourself. **Contract** = ruled out. **[unconfirmed]** = not verified on an official page.

Live check: Transitous answered keyless. Its ICE and NS legs had `realTime: true` (Berlin–Amsterdam, Munich–Vienna). The test ran at 02:30 CET, so few trains were running and no delays showed; real-time for FR, ES, CH, CZ, BE and DK was **not observed**, which proves nothing either way. bahn.de's web API returned `OPS_BLOCKED` to us on the first request.

## Coverage table

| Country / source | Live delays | Access | Licence | Limits | Link |
|---|---|---|---|---|---|
| **Transitous** (MOTIS, pan-EU) | Yes, where a real-time feed exists: DE, NL, PL, FR, ES, CH, CZ, BE, DK, IT; FlixBus/FlixTrain, European Sleeper. **None for Austria** | Keyless. User-Agent with app name and contact required | Per source; credit transitous.org/sources. **Non-commercial, open-source apps only** | No hard limit; over 720 `/plan` calls a day, ask first | transitous.org/api |
| **DB Navigator** via db-vendo-client `dbnav` (in use) | DE yes. Foreign trains (ÖBB, SBB, NS) shown, live depth **[unconfirmed]** | Keyless, unofficial | "Strictly speaking, permission is necessary" | 60/min per IPv4, "aggressive blocking" | github.com/public-transport/db-vendo-client |
| **EU NAPs** (MMTIS 2017/1926, amended 2024/490) | Estimated times due on NAPs from 1 Dec 2025 (Commission slides) **[article text not checked]**. In practice: DE, FR, NL, ES, CH yes; AT no | Per NAP | Per dataset | — | transport.ec.europa.eu (NAP list), napcore.eu |
| Trainline, Rail Europe | — | No public API found; partner-only **[unconfirmed]** | — | — | — |
| **DE** DELFI national GTFS-RT + SIRI-ET (Mobilithek) | Yes, all of Germany. DB long-distance once reported missing (2026 press) **[unconfirmed]** | Mobilithek account, self-service **[unconfirmed]**. Keyless mirror at germany.motis-project.org/gtfsrt | CC BY-SA | — | mobilithek.info/offers/858688352316981248 |
| **DE** gtfs.de realtime-free | Yes, 10 s refresh, regional; DB long-distance not listed | Keyless | CC BY-SA 4.0 | No guarantees | gtfs.de/en/realtime |
| **DE** DB OpenBoards / Timetables | Yes (stations in DE) | Self-service key | See §Germany | 10/s; Timetables 60/min **[unconfirmed]** | developers.deutschebahn.com |
| **FR** SNCF (TGV, Intercités, TER) | Yes: GTFS-RT trip updates and alerts, SIRI-Lite. Covers next 60 min, refreshed every 2 min | Keyless | ODbL | None stated | transport.data.gouv.fr/datasets/horaires-sncf |
| **CH** SBB, opentransportdata.swiss | Yes: GTFS-RT, SIRI-ET/SX, OJP | Self-service key ("access code") | ODMCH terms; credit source | GTFS-RT 5/min; OJP 50/min, 20k/day; SIRI-ET 2/min | opentransportdata.swiss |
| **NL** NS / OpenOV (NDOV) | Yes: trainUpdates.pb, incl. NS International ICE and Nightjet | OpenOV keyless; NS API self-service key | OpenOV CC0; NS terms | NS limits behind login **[unconfirmed]** | gtfs.openov.nl, apiportal.ns.nl |
| **BE** SNCB | Yes | Official GTFS-RT needs signed licence agreement (**contract**). **iRail keyless** | iRail licence not stated | iRail 3 req/s per IP | docs.irail.be |
| **IT** Trenitalia / RFI | Only unofficial (ViaggiaTreno). Transitous uses BusOne SIRI-ET proxy, non-commercial | Unofficial | None official | — | viaggiatreno.it |
| **ES** Renfe (AVE/LD/MD, Cercanías) | Yes: trip updates every 30 s, vehicle positions, alerts | Keyless | CC BY 4.0 (per Transitous config) | None stated | data.renfe.com |
| **PL** PKP PLK / Intercity | Community "Polish Trains" GTFS-RT covering all operators | Keyless | CC BY 4.0 (feed author); PLK publishes no API | — | gtfs.kasznia.net |
| **CZ** Správa železnic / ČD | Community CZPTT GTFS-RT. SŽ "refuses to provide a proper API" (FOSDEM 2026) | Keyless, community | Not stated | — | motis.obehy.cz |
| **DK** Rejseplanen API 2.0 | Yes | Application for an access ID, a few days **[unconfirmed]** | Free non-commercial up to 50k calls/month; commercial use needs a **contract** | 50k/month | labs.rejseplanen.dk |
| **AT** ÖBB | See 03. No open real-time; VAO Start is a signed contract, now **ruled out** | — | — | — | data.oebb.at |

## Germany in detail

| DB product | What | Access | Licence | Limits |
|---|---|---|---|---|
| **OpenBoards** | Departure and arrival boards for German stations: forecast times, stop cancellations, replacement trains, delay reasons, disruptions. Rail only | Free plan, self-service | Same terms as the web Bahnhofstafel | 10/s |
| **Timetables** (IRIS) | Station boards with live changes | Free, self-service; not in the current catalogue listing | CC BY 4.0 **[third-party]** | 60/min **[third-party]** |
| **FaSta** | Live status of lifts and escalators at DB InfraGO stations | Free4All, self-service | CC BY 4.0 | 60/s |
| **StaDa** | Station master data: accessibility, parking, opening hours | Free4All | CC BY 4.0 | 10/s; terms say one call a day per key (static data) |
| **OpenStation** | Station infrastructure in NeTEx, plus `siri-lite/fm.xml` (SIRI Facility Monitoring) | Self-service; DB recommends Mobilithek for production | CC0 | 7,500/day |
| RIS::Journeys / Boards / Connections | Full real-time data | **Paid, DB approval required (contract)** | Agreed by contract | — |

Static timetables: DELFI GTFS (CC BY 4.0, free registration at opendata-oepnv.de) and gtfs.de free feeds (7 days, updated daily).

## Lift and escalator status beyond Austria

- **Germany:** FaSta (live, CC BY 4.0). OpenStation SIRI-FM may also carry live status **[unconfirmed]**. bahnhof.de offers lift push alerts for travellers, but no API.
- **France:** SNCF Gares & Connexions publishes sensor-based lift and escalator status for every equipped station as CSV open data (ministry newsletter, 2025); refresh rate and licence **[unconfirmed]**. In Paris, IDFM publishes a status CSV refreshed 3 times a day.
- **Switzerland:** static lift master data only (data.sbb.ch `aufzugsstammdaten`). No live feed found.
- **Netherlands:** ProRail lists lifts out of service for a week or longer, updated weekly. No API found.
- **Others:** nothing found.

## Recommended stacks

**Today's demo: Germany, Munich–Vienna, Berlin–Amsterdam**
1. Keep `dbnav` as the main source for DE and DE–AT trips: it already works and shows ÖBB Railjets. Cache aggressively, since this machine is already blocked from bahn.de.
2. Add Transitous (keyless) as a second source and for Berlin–Amsterdam: DELFI covers the German side, OpenOV the NS ICE. Send a User-Agent with the app name and a contact URL. Keep usage light; the "prototype testing" allowance covers it.
3. Lifts: FaSta for German stations (self-service key; sign up today), Wiener Linien for Vienna.
4. Fallback for the rerouting agent: if both sources fail, label results "sample data".

**EU-wide launch, no contracts**
- Self-host **MOTIS** (MIT licence) on the same open feeds Transitous uses. Transitous itself bans commercial use. Feeds: DELFI GTFS and GTFS-RT, OpenOV, SNCF, Renfe, Polish Trains, CZPTT, FlixBus, European Sleeper, and SBB with a self-service key.
- DB OpenBoards and FaSta for German stations and lifts; SNCF lift CSV for France.
- iRail for Belgium until a no-contract SNCB route exists.
- **Gaps:** Austria (no open real-time) and Italy (no official feed). There, show timetable data plus a "live status unavailable" label rather than a guess.

## Risks

1. **Transitous terms:** non-commercial only, code must be open source, best effort, and it can cut any user. Fine for the demo, not for a product.
2. **dbnav is unofficial** and blocks. Its siblings were blocked from here today; the demo could lose live data mid-pitch.
3. **Share-alike licences:** DELFI real-time (CC BY-SA) and SNCF (ODbL) require share-alike for derived databases. Credit lines are needed for CC BY sources.
4. **Community feeds** (Polish Trains, CZPTT, DK SIRI, BusOne) depend on one maintainer each. Their upstream terms are unclear.
5. **Coverage holes:** Austria, Italy, Belgium (official feed), and possibly DB long-distance in DELFI. Cross-border legs may lose real-time at the border.
6. **Rate limits:** SBB GTFS-RT allows 5 calls a minute per key, which needs a server-side poller and cache. Rejseplanen's 50k calls a month runs out quickly.
7. **Lift data** exists live only in DE and FR. Elsewhere show "unknown", never "working".
8. **Night-time test:** real-time per country was only partly confirmed. Re-run the checks during the day before relying on them.
