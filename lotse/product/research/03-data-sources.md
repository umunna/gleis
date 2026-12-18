# 03: Data sources and integrations (Austria)

Researched 2026-12-18 from official pages where reachable. No paid APIs called. Free public feeds read once to check what they contain. **[unconfirmed]** marks claims I could not verify on an official page.

## 1. Live departures, delays, journey planning

| Source | Coverage | Access | Licence / terms | Limits | Link |
|---|---|---|---|---|---|
| **db-vendo-client, `dbnav` profile** (what `live.js` uses) | DB Navigator API. Includes ÖBB trains; depth of Austrian regional and bus real-time **[unconfirmed]** | No key. Unofficial client (ISC) | README: "Strictly speaking, permission is necessary to use this library with the DB APIs." No public terms for this API | 60 req/min per IPv4, "possibly aggressive blocking" | github.com/public-transport/db-vendo-client |
| **ÖBB Scotty (HAFAS mgate)** via `hafas-client` / `oebb-hafas` | ÖBB-operated planner, all of Austria, real-time and disruption messages (HIM) | No key. Undocumented, unofficial | No published terms found **[unconfirmed]** | Unknown | fahrplan.oebb.at |
| **VAO REST API, "Start" tier** | VAO (run by the Verbünde, ÖBB and others): intermodal planner, departure boards, places, all Austria. Real-time included **[unconfirmed]** | Free. Sign a contract and email it; up to 15 working days to get a key | Key is personal and non-transferable. "Productive applications" allowed. Credit to VAO required and access can be cut without notice (per contract PDF, read via search summary only) **[unconfirmed]**. No support | Fixed daily quota; number not published | verkehrsauskunft.at/start |
| **ÖBB GTFS Fahrplan** | ÖBB-PV, CAT, Montafonerbahn. Timetable only, no real-time | Download after accepting terms | CC BY 4.0 | Updated yearly | data.oebb.at (soll-fahrplan-gtfs) |
| **Mobilitätsverbünde Österreich GTFS** (incl. Verbund Linie Steiermark) | All Austrian public transport, per Verbund. Timetables only | Registration required | Credit "Mobilitätsverbünde Österreich OG"; bans some uses (forum report) **[unconfirmed]** | n/a | data.mobilitaetsverbuende.at |
| **ÖBB-Infrastruktur "Zuglaufdaten" (MMTIS)** | Observed and historical delays and cancellations | Download | CC BY 3.0 AT, credit "Datenquelle: ÖBB-Infrastruktur AG" | **Updated weekly**, so not live | data.oebb.at |
| **GTFS-RT / SIRI for Austria** | No open national real-time feed found. SIRI4AT project (06/2026–11/2027) is drafting a national profile | — | — | Transitland real-time endpoints return 403 | projekte.ffg.at/projekt/5150202 |
| **Transitous (MOTIS)** | Community planner from open feeds; Austrian real-time coverage **[unconfirmed]** | Free, volunteer-run; ask before heavy use | Open data licences | Best effort | transitous.org/api |
| **Wiener Linien real-time** | Vienna only | No key | CC BY, commercial use with credit | None published | wienerlinien.at/open-data |

## 2. Lift and escalator status

| Source | Coverage | Access | Licence | Limits | Link |
|---|---|---|---|---|---|
| **Wiener Linien `trafficInfoList?name=aufzugsinfo`** (current `checkLifts`) | Vienna U-Bahn lifts only, not ÖBB stations | No key | CC BY | None published | wienerlinien.at/ogd_realtime |
| **ÖBB Scotty disruption RSS** (`tpl=rss_news_oebb`) | Austria-wide. The 2026-12-18 feed had 169 items, **11 of them lift outages** ("Technische Störung des Personenlift in Pöchlarn Bahnhof – Bahnsteig 1") | Public RSS, no key | No terms given; header says "© HaCon" **[ask ÖBB]** | Unknown | fahrplan.oebb.at/bin/help.exe/dnl?tpl=rss_news_oebb |
| **InfoToGo** | Most of about 1,000 ÖBB stations: disruptions shown "zeitgleich" with station monitors, lift availability, site plan, DE/EN | Web page; no API documented | ÖBB terms | — | infotogo.oebb.at |
| **ÖBB-Infrastruktur NeTEx (MMTIS)** | Static data on station facilities, tagged Aufzug, Fahrtreppen, Rollstuhl-Hebelifte, Infopoint, transfer times | Download | CC BY 3.0 AT | Yearly (13.12.2026–11.12.2027) | data.oebb.at |
| **DB FaSta** (for comparison) | Live status of lifts and escalators at DB InfraGO stations (Germany only) | Free4All plan, registration | CC BY 4.0 | 60 calls/second | developers.deutschebahn.com |

No live lift API from ÖBB was found. Parsing the RSS works for a demo; a launch needs ÖBB's permission.

## 3. Station maps and indoor layouts

| Source | Content | Access / licence | Link |
|---|---|---|---|
| ÖBB site plans (Lagepläne) | PDF per station, e.g. `Lageplan_8100514.pdf` on fahrplan.oebb.at, Linz Hbf map on oebb.at. Images, not data | Public. Reuse terms not stated **[ask ÖBB]** | fahrplan.oebb.at/hafas-res/img/station_info/ |
| bahnhof.oebb.at | Per-station facilities: lift yes/no, WC, opening hours, address (Mürzzuschlag: Kaplanplatz 5). No floor plan | ÖBB Immobilien terms | bahnhof.oebb.at |
| ÖBB Verkaufsstelleninformation API | Opening hours, ticket machine locations, lockers, other facilities | CC BY 4.0, via apiportal.oebb.at (page would not render for me) | mobilitaetsdaten.gv.at |
| GIP.at (ÖBB-Infrastruktur extract) | Rail network, stops, accessibility of entrances and stop facilities; indoor routing "where available" | Open data, licence not checked | mobilitaetsdaten.gv.at |
| OpenStreetMap (Simple Indoor Tagging, OpenStationMap) | Wien Hbf: 694 `indoor` features, 30 lifts. Mürzzuschlag: 20 `indoor`, 4 lifts, 3 platforms (Overpass count, 2026-12-18) | ODbL: credit, and share-alike if you build on the database | wiki.openstreetmap.org/wiki/Simple_Indoor_Tagging |

Platform-level detail only exists in OSM, and only at large stations. Small stations will need their own mapping, or the kiosk's existing poster images.

## 4. Replacement buses (SEV) and disruption notices

| Source | Content | Access | Notes |
|---|---|---|---|
| ÖBB Scotty RSS (same feed as §2) | 112 of 169 items mention Schienenersatzverkehr: sections, dates, affected trains | Public, terms unknown | Free text. **Bus stop locations are not in the feed** |
| unsereoebb.at/verkehrsmeldungen | Current issues plus planned replacement services | Web page | The page the kiosk points to |
| HAFAS / VAO journeys | SEV appears as bus legs with stop names and coordinates **[unconfirmed, test needed]** | As §1 | Best route to the stop location for an agent |
| Station area plan (kiosk "Umgebungsplan") | Marks the "Ersatzhaltestelle" | Image only | Fixed stop per station; could be mapped by hand |

## 5. ÖBB station kiosks (Infostele)

- **Fact (oebb.at):** the "digitale Infostele" is a touchscreen showing timetable changes, construction work, network and area plans, house rules, passenger rights, and "Informationen der Eisenbahnverkehrsunternehmen". It does not say how many exist or who supplies them.
- **Fact (infrastruktur.oebb.at):** at stations, ÖBB-Infrastruktur informs through main displays, monitors, InfoToGo and staff (Kundenlenker:innen).
- **Not found:** any developer programme, content API or third-party route onto the steles. Hardware and CMS not public. ÖBB-Infrastruktur runs FFG research on platform information and indoor navigation.
- **Inference:** railway companies supply content, probably under the network access terms (SNNB). For us the routes are (a) a QR code or tile on the stele opening our web app, or (b) a pilot contract. Both need a partner at ÖBB-Infrastruktur.

## 6. Speech and translation in the browser

| Option | Languages | Privacy | Limits |
|---|---|---|---|
| Web Speech `SpeechRecognition`, Chrome default | Many | MDN: audio sent to a server-based engine (Google); no offline use | Not in Firefox (behind a flag only) |
| Same, `processLocally = true` (Chrome/Edge 139+) | Only downloaded language packs (`install()`) | Audio stays on the device | Experimental; turned off on ChromeOS; no Safari |
| Safari `webkitSpeechRecognition` | Siri languages | Audio may go to Apple; needs Siri on; no offline use (third-party test) | Uneven results on iOS |
| `speechSynthesis` | Voices from the OS; Chrome desktop adds about 19 Google voices | Voices with `localService: false` are remote, so the text leaves the device | Voice set differs per device; kiosk OS decides |
| Hosted speech (Google, Azure, Whisper-class) | Broadest | Audio goes to a processor: needs a GDPR processing agreement and EU region **[EU region terms not checked]** | Paid per minute |
| DeepL API Pro (translation) | Major EU and Asian languages | Pro: text kept in memory only, not used for training, servers in Finland | Paid; Free plan differs |

At a public kiosk, server recognition records bystanders. Default to tap-to-talk, a visible mic indicator and on-device mode where available. Drop the prototype's "used for training" text.

## Recommended stack

**Demo**
- Trains: keep `db-vendo-client` `dbnav`, cached, with a clear "sample data" label when it fails (fixes the false "LIVE" badge). Apply for VAO Start now, since activation takes up to 15 working days.
- Lifts: Wiener Linien for Vienna, plus parsing the ÖBB Scotty RSS for "Personenlift" items elsewhere.
- Disruptions and SEV: the same RSS. Bus stop location hand-entered for the demo station (Mürzzuschlag: Kaplanplatz).
- Maps: OSM indoor where it exists, ÖBB Lageplan PDF as an image otherwise.
- Speech: Web Speech in Chrome with `processLocally` where available. Translation by the LLM already in the loop.

**Real launch**
- Trains: VAO paid contract (or ÖBB directly), with ÖBB GTFS and Verbund GTFS as the timetable base. Drop unofficial DB and Scotty endpoints.
- Lifts and SEV: a written agreement with ÖBB (Personenverkehr or Infrastruktur) for the disruption and lift feed. NeTEx MMTIS for static facilities.
- Maps: ÖBB-Infrastruktur data partnership, contributing to OSM indoor (ODbL) for the stations we cover.
- Kiosk: pilot with ÖBB-Infrastruktur at one Styrian station.
- Speech: EU-hosted service under a processing agreement, or on-device only. DeepL Pro or the LLM for translation.

## Risks

1. **Unofficial APIs:** dbnav and Scotty mgate can block or change without notice; DB says permission is needed.
2. **No open national real-time feed** in Austria yet (SIRI4AT runs to 11/2027). Real-time depends on a VAO or ÖBB contract.
3. **VAO Start:** quota not published and access can be cut without notice. Its suitability for a commercial product is unclear.
4. **Lift data outside Vienna** is free text in an RSS feed with no stated terms. False "lift OK" answers would harm wheelchair users: show "unknown" rather than "OK".
5. **SEV stop locations** are not machine-readable anywhere I found.
6. **Kiosk access** depends on ÖBB-Infrastruktur, with no public route in.
7. **Speech privacy:** server recognition in a public space, and different behaviour in each browser.
8. **Licence mix:** CC BY 4.0, CC BY 3.0 AT, ODbL and Verbund terms each need their own credit line in the product.
