# 08 — Regulation and standards (Austria, Germany)

Researched 2026-12-18 from primary sources (EUR-Lex texts fetched through the Publications Office, RIS, gesetze-im-internet, ETSI, EDPB, DSB). **This is not legal advice.** It reports what the sources say. ⚠ marks a point that is unconfirmed or needs a lawyer. Source numbers [n] refer to the list at the end.

## Requirements checklist

**Must** (the text of the law is clear, if the law applies to us)

| # | Requirement | Source |
|---|---|---|
| M1 | Kiosk: text-to-speech, personal headset socket, more than one sensory channel for timed prompts, a way to extend time, tactile keys with good contrast, accessibility mode needs no setup to switch on, works with hearing aids and telecoils | EAA Annex I §I 2(o)(i) [1]; BFSGV §7 [4]; BaFG Anl. 1 [2] |
| M2 | Voice is never the only way in: offer touch or keypad for every task | EAA Annex I §I 2(b) and §VI(f) [1] |
| M3 | Colour is never the only signal. The travel slip's urgency colour needs a text or icon too | EAA Annex I §I 2(d) [1] |
| M4 | Controls within reach: at least one of each type of control between 380 mm and 1,220 mm high; clear floor space of 760 × 1,220 mm; the 5 key on a keypad is tactile | EN 301 549 §8.3, §8.4.1 [5] |
| M5 | Web app and kiosk screens meet WCAG 2.1 AA now (EN 301 549 V3.2.1). Plan for WCAG 2.2 AA | [5][6][7] |
| M6 | Say "you are talking to an AI" at or before the first exchange, in an accessible form. This includes the named contact when the agent phones them | AI Act Art 50(1), (5) [17] |
| M7 | No emotion recognition from voice or face, and no biometric identification or categorisation | AI Act Art 5, Annex III 1 [17] |
| M8 | Rewrite the privacy notice from Source 1. Do not claim voice is "anonymised" unless that is proven | GDPR Art 5(1)(a), 13 [8]; EDPB VVA ¶105, 107 [12] |
| M9 | Using recordings for training needs its own legal basis, separate from answering the request | EDPB VVA ¶80 [12] |
| M10 | Access needs (wheelchair, blindness) are health data: get explicit consent or have another Art 9(2) basis | GDPR Art 9 [8] |
| M11 | The phone app reading sensors or using Bluetooth needs consent, unless strictly necessary for a service the user asked for | TDDDG §25 [14]; TKG 2021 §165(3) [15]; EDPB 2/2023 [13] |
| M12 | Data protection impact assessment before cameras, beacons or location tracking | GDPR Art 35(3)(c) [8] |
| M13 | Cameras: a sign naming the controller; delete after 72 h unless longer is justified (AT); no automated matching or evaluation by sensitive traits (AT) | DSG §12(4), §13 [9]; BDSG §4(2) [11] |
| M14 | Sending data to an AI provider outside the EU needs a processor contract and a transfer basis | GDPR Art 28, 44–46 [8][16] |
| M15 | No false status. Do not say "rebooked" or "LIVE" when that is not true | UCPD Art 6 [22] |
| M16 | Refund maths follows the regulation: 25 % or 50 %, cap of EUR 4, and no compensation if the rerouted delay stays under 60 min | Reg 2021/782 Art 19(8), (9) [19] |

**Should**

| # | Requirement | Source |
|---|---|---|
| S1 | Build to EN 301 549 V4.1.1 (WCAG 2.2) now | [6] |
| S2 | Keep voice processing on the device or kiosk where possible, and delete it after answering | EDPB VVA ¶106–108, 133 [12] |
| S3 | Crowd counting on the edge device: keep counts only, never images | EDPB 3/2019 [10]; DSG §12(4) [9] |
| S4 | Offer the EU common claim form (Reg 2024/949); it has a field for a representative | [20] |
| S5 | Prepare claims for the traveller to send. Do not file them for the traveller (see area 4) | RDG §2 [21] |
| S6 | One clearly marked "get a person" control on every screen | WCAG 2.2 SC 3.2.6 [7]; Source 4 |
| S7 | Plan for software product liability (new directive, transposition date 9 Dec 2026) | Dir 2024/2853 [23] ⚠ national status not checked |

**Open — for a lawyer**

| # | Question |
|---|---|
| L1 | Who is the EAA "service provider" or "manufacturer": us, or the railway or station operator? For regional transport only the kiosk is in scope; for long-distance rail the app and website are in scope too [1][2][3] |
| L2 | Is filing a claim *on behalf of* a traveller a regulated legal or collection service (DE: RDG §2, §10; AT: Winkelschreiberei, EGVG Art III; GewO §118 collection agencies ⚠ not checked)? |
| L3 | Does a kiosk microphone that picks up bystanders breach § 201 StGB (DE) or § 120 StGB (AT) [24]? |
| L4 | Will the EU-US Data Privacy Framework survive the appeal in case C-703/25 P? Is the chosen AI provider certified? |
| L5 | Do the spoken replies count as "synthetic audio" that must be marked under AI Act Art 50(2)? |
| L6 | Legal basis for contacting the named person, and how to tell them under GDPR Art 14 |
| L7 | Do the railways' own terms of carriage forbid assigning or representing claims? |

---

## 1. Accessibility

- **EAA [1]:** interactive information terminals are in scope as products (Art 2(1)(b)). For rail, Art 2(2)(c) covers websites, apps, e-tickets, real-time information and terminals; **for urban, suburban and regional transport only the terminals (point v).** Applies from **28 June 2025** (Art 31). Products already in use may continue until 28 June 2030; terminals in use before that date, at most 20 years (Art 32). Microenterprises providing services are exempt (Art 4(5)).
- **Austria, BaFG [2]:** the same scope; old terminals at most 20 years and no later than **28 June 2040** (§37(3)). Market surveillance: Sozialministeriumservice.
- **Germany, BFSG/BFSGV [3][4]:** the same scope (§1(3) Nr 2); old terminals at most **15 years** (§38(2)). BFSGV §16 applies the §7 kiosk rules to regional transport.
- **EN 301 549 [5][6]:** V3.2.1 (WCAG 2.1) is the cited version. V4.1.1 (WCAG 2.2 AA) was published on 2 Sep 2026. ⚠ We could not confirm its citation in the Official Journal (expected around 16 Dec 2026). Kiosks are "closed functionality": built-in speech output (§5.1).
- **Rail:** TSI PRM [18] §4.2.1.8(4) requires at least one ticket machine on the step-free route that a wheelchair user can reach. ⚠ Numbering from the original text. ÖNORM B 1600 and DIN 18040-1 are paid documents; ⚠ not checked.

## 2. Privacy

- **Voice [12]:** the EDPB calls voice "inherently biometric" (¶31). Anonymising it is "specially challenging" (¶105). Check that the voice is really unidentifiable before relying on anonymisation (¶107).
- **Location:** a position linked to one phone is personal data. Sensor access falls under ePrivacy Art 5(3) [13][14][15].
- **Cameras, Austria [9]:** DSG §§12–13 require logging, a sign and deletion after 72 h unless justified. They forbid automated matching. ⚠ Lower courts have questioned whether these sections fit the GDPR; they are still in force. The DSB says operators must check legality themselves, with no prior approval [9b].
- **Cameras, Germany [11]:** BDSG §4 names large rail facilities. But BVerwG 6 C 2.18 holds it inapplicable to private operators, so GDPR Art 6(1)(f) applies; the DSK guidance follows that ruling [11b][11c]. EU level: EDPB 3/2019 [10].
- **Named contact:** the contact must be told (Art 14). Send them no health details beyond what is needed.
- **AI provider in the US:** the adequacy decision 2023/1795 [16] survived the General Court (T-553/23, 2025). ⚠ An appeal is pending (C-703/25 P).

## 3. EU AI Act [17]

- **Dates:** bans from 2 Feb 2025; general-purpose AI rules from 2 Aug 2025; **Art 50 from 2 Aug 2026**. The Omnibus (Reg 2026/1744) moved Annex III high-risk rules to **2 Dec 2027** and Annex I to 2 Aug 2028.
- **Biometrics and emotion:** the Art 5(1)(h) ban covers law enforcement. The Art 5(1)(f) emotion ban covers work and education only. In a station both kinds of system are **high-risk** (Annex III 1(a), (c)).
- **Likely category (⚠ inference):** **limited risk, with Art 50 duties.** Annex III 2 names road traffic, not rail; Annex III 5 does not fit. Mind Art 5(1)(b), which bans exploiting vulnerabilities due to age or disability: older and disabled people are the main users.

## 4. Acting for travellers

- **Rights [19][20]:** Reg 2021/782 Art 18 (reimbursement, rerouting) and Art 19 (compensation, paid within one month). Railways may not reject a request just because it is not on the common form (18(7)). The common form's signature line reads "passenger or his/her representative".
- **Germany [21]:** a legal check of a specific person's case is a legal service (RDG §2(1)). Collecting claims as a business needs registration (§2(2), §10). ⚠ From memory, not re-checked: BGH VIII ZR 285/18 accepted a registered collection model; I ZR 113/20 held a document generator is not a legal service. A draft the traveller sends themselves is the lower-risk path.
- **Austria [21b]:** EGVG Art III(1)(1) penalises unauthorised commercial drafting "for use before courts or administrative authorities". ⚠ Whether a claim to a railway or the apf counts is unclear.
- **Consumer information:** UCPD Art 6–7 [22] forbids misleading information (Source 2 has examples). ⚠ Whether Art 9 of Reg 2021/782 (travel information) binds a third-party assistant is open.

## Sources

1. EAA, Dir (EU) 2019/882 — https://eur-lex.europa.eu/eli/dir/2019/882/oj
2. BaFG (AT) — https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20012316
3. BFSG (DE) §1, §38 — https://www.gesetze-im-internet.de/bfsg/__38.html
4. BFSGV §7 — https://www.gesetze-im-internet.de/bfsgv/__7.html
5. EN 301 549 V3.2.1 — https://www.etsi.org/deliver/etsi_en/301500_301599/301549/03.02.01_60/en_301549v030201p.pdf
6. V4.1.1 status (Irish National Disability Authority) — https://nda.ie/news/en301549-published
7. WCAG 2.2 — https://www.w3.org/TR/WCAG22/
8. GDPR — https://eur-lex.europa.eu/eli/reg/2016/679/oj
9. DSG (AT) — https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001597 · 9b. DSB FAQ — https://dsb.gv.at/faqs/foto-video
10. EDPB Guidelines 3/2019 (video) — https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-32019-processing-personal-data-through-video_en
11. BDSG §4 — https://www.gesetze-im-internet.de/bdsg_2018/__4.html · 11b. BVerwG 6 C 2.18 — https://www.bverwg.de/pm/2019/22 · 11c. DSK guidance (2020) — https://datenschutzkonferenz-online.de/media/oh/20200903_oh_vü_dsk.pdf
12. EDPB Guidelines 02/2021 (voice assistants) — https://www.edpb.europa.eu/system/files/2021-07/edpb_guidelines_202102_on_vva_v2.0_adopted_en.pdf
13. EDPB Guidelines 2/2023 (ePrivacy Art 5(3)) — https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-22023-technical-scope-art-53-eprivacy-directive_en
14. TDDDG §25 — https://www.gesetze-im-internet.de/ttdsg/__25.html
15. TKG 2021 (AT) — https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20011678
16. US adequacy decision (EU) 2023/1795 — https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj · appeal C-703/25 P — https://eur-lex.europa.eu/eli/C/2025/6610/oj
17. AI Act — https://eur-lex.europa.eu/eli/reg/2024/1689/oj · Omnibus (EU) 2026/1744 — https://eur-lex.europa.eu/eli/reg/2026/1744/oj
18. TSI PRM, Reg (EU) 1300/2014 — https://eur-lex.europa.eu/eli/reg/2014/1300/oj
19. Rail passenger rights, Reg (EU) 2021/782 — https://eur-lex.europa.eu/eli/reg/2021/782/oj
20. Common form, Reg (EU) 2024/949 — https://eur-lex.europa.eu/eli/reg_impl/2024/949/oj
21. RDG §2 — https://www.gesetze-im-internet.de/rdg/__2.html · 21b. EGVG (AT) — https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20005871
22. UCPD, Dir 2005/29/EC — https://eur-lex.europa.eu/eli/dir/2005/29/oj
23. Product Liability Directive (EU) 2024/2853 — https://eur-lex.europa.eu/eli/dir/2024/2853/oj
24. StGB §201 (DE) — https://www.gesetze-im-internet.de/stgb/__201.html · StGB §120 (AT) — https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10002296
