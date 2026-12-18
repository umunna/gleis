# 05 · Indoor positioning and step-by-step guidance in stations

Scope: how accurately a phone can locate itself inside a station, how blind and partially sighted travellers are guided today, and what a QR-launched web app can do. Where the map data comes from is covered in report 03. Researched December 2026. **Unconfirmed** marks claims I could not check against a primary source.

## Short answers

1. **Accuracy.** No single technique gives reliable metre-level positioning in a busy station. BLE beacons reach about 1.6 m on average in dense research deployments. Wi-Fi fingerprinting gives about 5–9 m. Phone dead reckoning drifts by about 2–5 % of the distance walked. UWB and camera-based positioning can get below a metre, but UWB needs special anchors and camera results vary widely by venue.
2. **Blind guidance.** The standard is ITU-T F.921 (from Wayfindr), and it is technology-neutral. In European stations the proven approach is NaviLens codes placed on existing signs and floors (Madrid Atocha, Stuttgart Hbf, London Euston, Amsterdam Centraal), not beacons. Published results are mostly qualitative.
3. **Web app limits.** A browser web app **cannot do beacon positioning**. iOS Safari has no Web Bluetooth, and Chrome on Android keeps advertisement scanning behind a flag. A web app *can* use the camera, motion sensors and compass (after the user taps to allow), plus coarse geolocation, which has no floor field.
4. **Platform maps.** Apple's Indoor Maps Program is free. The operator provides an IMDF map and does a Wi-Fi survey, and no beacons are needed. Google indoor maps work through a partner programme. OSM uses Simple Indoor Tagging.
5. **Crowd sensing.** SBB and Network Rail already measure crowding without storing images, using 3D sensors (SBB) and LiDAR (Network Rail).
6. **Recommendation.** Start with no hardware: good maps and spoken directions based on landmarks at decision points, plus camera-read codes. Add beacons or Apple/Google indoor positioning only with an operator partner and a native app.

## 1. Accuracy by technique

| Technique | Accuracy reported | Costs and caveats |
|---|---|---|
| **BLE beacons** | 1.6 m average error and 93.8 % of 260 turns correct (NavCog3, [Sato et al.](https://www.ri.cmu.edu/app/uploads/2018/01/p270-sato.pdf)). Fingerprinting gives < 2.6 m at 95 % with 1 beacon per 30 m² and < 4.8 m with 1 per 100 m² ([Cambridge](https://www.cl.cam.ac.uk/~rkh23/site/publication/pub42)) | Crowds absorb the signal. At Pimlico the transmit rate had to go up "10 times", beacons went on ceilings, and the team gave up on absolute positioning in favour of triggers at waypoints ([ustwo](https://ustwo.com/blog/validating-wayfindr/)). About US$20 per unit in bulk ([Houston Metro](https://preview-prod.w.houstonchronicle.com/business/article/Beacons-put-Metro-at-forefront-of-disabled-12941475.php)). Battery life is months to years ([PolyU](https://ira.lib.polyu.edu.hk/bitstream/10397/88979/1/Kwok_Performance_evaluation_ibeacon.pdf)); in practice batteries were swapped about every 1–2 years ([Blacksburg Transit](https://www.rfidjournal.com/?p=73010)) |
| **Wi-Fi fingerprinting** | < 8.5 m at 95 % in the same test ([Cambridge](https://www.cl.cam.ac.uk/~rkh23/site/publication/pub42)) | Needs a survey. Apple asks for a re-survey if the Wi-Fi network is replaced ([Apple FAQ](https://register.apple.com/resources/indoor/program/faq)) |
| **Wi-Fi RTT** (802.11mc/az) | 90th-percentile range error of about 1–4 m, depending on bandwidth ([AOSP](https://source.android.com/docs/core/connect/wifi-rtt)) | Android 9 or later only, and the access points must support FTM ([Android](https://developer.android.com/develop/connectivity/wifi/wifi-rtt)). No iOS or browser API (**unconfirmed** for iOS) |
| **Dead reckoning (PDR)** | 2.5–5 % of distance walked ([Sensors 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3444061)), < 5 % ([IPIN 2016](https://trepo.tuni.fi/bitstream/10024/129025/1/IPIN_Racko_PostPrint.pdf)) | Most of the drift comes from heading (gyroscope bias), so it needs regular fixes from landmarks, codes or beacons |
| **UWB** | Vendor consortium claims "a few centimetres" ([FiRa](https://firaconsortium.org/sites/default/files/2022-08/Unleashing-the-Potential-of-UWB-Regulatory-Considerations.pdf)) | Needs UWB anchors. On iPhone it works only in native apps ([Apple](https://developer.apple.com/documentation/nearbyinteraction)). No measured station figure found |
| **Visual positioning** | 0.3–1 m in a museum or with known objects ([PMC6069275](https://pmc.ncbi.nlm.nih.gov/articles/PMC6069275), [PMC5712973](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5712973/)). 4 m at the 90th percentile in large malls ([EyeLoc](https://innovationcenter.msu.edu/wp-content/uploads/2021/06/EyeLoc-Smartphone-Vision-Enabled-Plug-n-play-Indoor-Localization-in-Large-Shopping-Mall.pdf)) | Repetitive interiors such as long corridors and identical platforms confuse it ([Springer 2025](https://link.springer.com/article/10.1007/s44285-025-00044-5)). Google indoor Live View runs in "train stations" in Berlin and Frankfurt, but only inside Google Maps ([Google](https://blog.google/products/maps/sustainable-immersive-maps-announcements/)) |
| **Fused, competition conditions** | Best 75th-percentile error: 5.5 m and 11.7 m on site, 0.9 m off site ([IPIN 2018](https://publikationen.bibliothek.kit.edu/1000105357/59298896)) | Real venues perform far worse than lab tracks |

## 2. Guiding blind travellers

- **ITU-T F.921 (08/2018)** grew out of Wayfindr. It sets out functional requirements for audio navigation and deliberately avoids prescribing technology ([ITU summary](https://www.itu.int/dms_pubrec/itu-t/rec/f/T-REC-F.921-201808-I!!SUM-HTM-E.htm)). I read the summary only, not the full text.
- **Wayfindr trials, London Underground.** Pimlico used 16 beacons and 12 users ([AOP](https://www.aop.org.uk/ot/news/2015/03/03/vision-app-trialled-on-the-tube), [ustwo](https://ustwo.com/blog/validating-wayfindr/)); Euston followed in 2015 ([TfL](https://tfl.gov.uk/info-for/media/press-releases/2015/december/wayfindr-launches-with-major-london-underground-trial-at-euston)). User lessons:
  - Short instructions at significant waypoints beat frequent absolute ones.
  - Distances in metres or strides were unnecessary.
  - A beep before each instruction worked well.
  - Stair counts and direction reassured users.
  - Users preferred synthetic speech.

  This argues against the d-school report's "Proceed straight for 15 metres". No quantitative Euston results were published (**unconfirmed**).
- **NaviLens.** Codes are stuck over existing signs with no cabling; NaviLens claims a reading distance of "100 ft" and 42 languages ([NaviLens](https://www.navilens.com/en/sectors/transport/trains)). Rail sites: Madrid Atocha (first rail pilot, 2019), Málaga, Donostia, FGC Barcelona, London Euston, Belfast Grand Central, Amsterdam Centraal (≈175 codes at guide-line junctions, [case study](https://www.navilens.com/en/case-studies/amsterdam-cs-prorail)), and Versailles ([NaviLens](https://www.navilens.com/en/sectors/transport/trains)). At Stuttgart Hbf, DB placed codes on the floor at the ends of tactile guide strips in April 2024, tested with blind users ([case study](https://www.navilens.com/en/case-studies/stuttgart-hbf-klett)). TMB Barcelona has hundreds of codes ([Accessible EU](https://accessible-eu-centre.ec.europa.eu/navilens-smart-signage-system-inclusive-way-finding-spain_en)). NYC MTA received US$2M to expand it ([MTA](https://mta.info/accessibility/stationlab/navilens)). **None of these sources publishes independent outcome data.** Users need the NaviLens app.
- **Austria.** Wiener Linien runs POPTIS, guidance text for blind people in the U-Bahn ([Wiener Linien](https://www.wienerlinien.at/web/wl-en/accessible-mobility); page blocked automated access, content taken from the search snippet), and piloted smart glasses with BLE beacons ([Nagarro](https://www.nagarro.com/hubfs/Success-Story-Upstream_Mobility_DE_final-1.pdf)). The ways4all research project tested RFID guidance at Wien Hbf ([FH Joanneum](https://www.fh-joanneum.at/en/project/ways4all/)). I found nothing on whether either became permanent, and no ÖBB beacon or NaviLens rollout (**unconfirmed**).
- **Switzerland.** SBB Inclusive detects the station and lists departures by platform with VoiceOver. It was certified by the Access for all foundation in 2022 and does not do step-by-step guidance ([SBB](https://www.sbb.ch/en/travel-information/apps/sbb-inclusive.html)). How it detects the station is not stated.

## 3. What a phone browser can access

| Capability | iOS Safari | Android Chrome |
|---|---|---|
| Web Bluetooth (GATT) | No, and "no plan" to add it ([WHATWG status](https://raw.githubusercontent.com/whatwg/bluetooth/main/implementation-status.md)) | Yes |
| BLE advertisement scanning (beacons) | No | Behind a flag only ([same](https://raw.githubusercontent.com/whatwg/bluetooth/main/implementation-status.md)) |
| Motion and orientation sensors | Yes, from iOS 14.5, after a user tap (`requestPermission`). Heading comes from `webkitCompassHeading` ([caniuse](https://caniuse.com/mdn-api_deviceorientationevent_requestpermission_static), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static)) | Yes |
| Generic Sensor API | No ([caniuse](https://caniuse.com/mdn-api_sensor)) | Yes |
| Camera (`getUserMedia`) | Yes, from iOS 11 ([caniuse](https://caniuse.com/stream)) | Yes |
| WebXR AR | No ([caniuse](https://caniuse.com/wf-webxr-ar)) | Yes |
| Web NFC | No ([caniuse](https://caniuse.com/webnfc)) | Yes |
| Geolocation | Gives latitude, longitude and accuracy, **with no floor field** ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/GeolocationCoordinates)). Whether Apple or Google indoor positioning feeds the browser is **unconfirmed** | Same |

**Consequence:** with "QR code opens a web app", beacon guidance is not possible on either platform for ordinary users. A web app can still use the QR code's known location, camera-read markers at decision points, dead reckoning between fixes, and spoken landmark directions.

## 4. Platform indoor maps: what the operator provides

- **Apple:** the operator registers the venue, supplies an IMDF map (an OGC Community Standard, [OGC](https://docs.ogc.org/cs/20-094/)), and walks it with the Indoor Survey app. Requirements: 2.4 GHz Wi-Fi, no beacons, no fees, and a re-survey after major Wi-Fi or wall changes ([Apple](https://register.apple.com/resources/indoor/program/indoor_maps), [FAQ](https://register.apple.com/resources/indoor/program/faq)). Positioning is for native apps (MapKit/Core Location).
- **Google:** floor plans go through a partner programme with property owners ([Google](https://www.google.com/maps/about/partners/indoormaps/), [availability](https://support.google.com/product-documentation/answer/1685827?hl=en)). Current intake terms are **unconfirmed**.
- **OSM:** Simple Indoor Tagging uses `indoor=room/area/level` with `level=*`, which is mandatory ([wiki](https://wiki.openstreetmap.org/wiki/Simple_Indoor_Tagging)). For data coverage, see report 03.

## 5. Crowd sensing

- **SBB** measures footfall with 3D sensors at Zürich HB, Winterthur, Zug and other stations. Processing happens on the sensor, only counts leave it, and no images are recorded or stored ([SBB](https://company.sbb.ch/en/company/responsibility/safety/data-protection/people-flow-stations.html); page blocked automated access, content from the search snippet). The vendor is not named.
- **Network Rail** bought Createc's LiDAR crowd monitoring for Waterloo after trials at Euston and Waterloo. It reports crowd size and speed without identifying individuals ([GOV.UK](https://www.gov.uk/government/news/crowd-watch-dasa-funded-ai-and-lidar-innovation-helps-enhance-crowd-safety)).
- Also: ProRail measures crowds anonymously ([TU/e](https://www.tue.nl/en/news-and-events/news-overview/24-11-2020-social-distancing-research-at-train-stations-makes-platforms-safer)), Thales sells density analytics on existing CCTV ([Thales](https://connect.thalesgroup.com/en/news/cameras-turn-crowded-train-stations-into-useful-data)), and DB lists flow regulation as a purpose of its station CCTV ([bahnhof.de](https://bahnhof.de/en/privacy/video-surveillance-at-train-stations)).

This is operator infrastructure. A third-party product can only use the data if the operator shares it.

## 6. Recommended phased approach

**Phase 0: no hardware (works in a web app).**
- Scanning a QR code gives the starting point.
- Routes come from the station graph (report 03).
- Spoken instructions follow the Wayfindr lessons: landmarks, waypoints, stairs and lifts, and no metre counts ([ustwo](https://ustwo.com/blog/validating-wayfindr/)).
- The user confirms each step ("I'm at the escalator"), or the next printed code re-anchors the position.
- Dead reckoning is optional and used only between fixes.

Cost: mapping effort plus printed codes. NaviLens claims 12 weeks from start to rollout ([NaviLens](https://www.navilens.com/en/sectors/transport/trains)); its price was not found. Build for interoperability with codes already installed (NaviLens at Atocha, Stuttgart and Euston) rather than competing with them.

**Phase 1: platform positioning, operator partner.**
- The operator does Apple IMDF plus a Wi-Fi survey (free, [Apple](https://register.apple.com/resources/indoor/program/indoor_maps)) and joins Google's partner programme.
- Needs a native app or App Clip to get the position (App Clip route **unconfirmed**).
- Expect metres, not sub-metre, accuracy.

**Phase 2: beacons at decision points.**
- Hardware is about US$20 per beacon ([Houston](https://preview-prod.w.houstonchronicle.com/business/article/Beacons-put-Metro-at-forefront-of-disabled-12941475.php)), plus survey, mounting and battery rounds every 1–2 years ([Blacksburg](https://www.rfidjournal.com/?p=73010)).
- Needs a native app.
- NavCog-level results took dense placement and site tuning ([Sato et al.](https://www.ri.cmu.edu/app/uploads/2018/01/p270-sato.pdf)).
- Station-wide installation cost was not found.

**Phase 3: full fusion plus crowd data.** Beacons, Wi-Fi, dead reckoning and vision, plus operator crowd feeds. Only realistic as an operator programme; no cost found in primary sources.

**Bottom line:** the d-school's "metre-level" guidance by sensor fusion is not achievable from a QR-launched web app. Phase 0 is achievable now and fits the report's own conclusion: technology should support basic needs, not be the feature.
