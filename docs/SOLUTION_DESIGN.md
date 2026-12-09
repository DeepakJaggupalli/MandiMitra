# MandiMitra — Solution Design Document v2.0

**AI-powered market intelligence for horticulture farmers in Andhra Pradesh**

- **Programme:** TechBharat AI CoE, Cohort #2 · Problem statement C2-17
- **Team:** Deepak Jaggupalli, Alasapuri Likhith Srikar
- **Version:** 2.0 (as built) · 9 December 2026 · updates v1.0 of 13 October 2026
- **Status:** Built and live; field test pending
- **Live app:** https://mandimitra-alpha.vercel.app
- **Code:** https://github.com/DeepakJaggupalli/MandiMitra

*Data in this document: real AGMARKNET prices up to 8 December 2026. Word and PDF copies: [MandiMitra_Solution_Design_Document_v2.docx](MandiMitra_Solution_Design_Document_v2.docx), [PDF](MandiMitra_Solution_Design_Document_v2.pdf). All documents: [docs/README.md](README.md).*

## About this version

Version 1.0 of this document (13 October 2026) was the plan agreed before development. This version 2.0 keeps the same ten sections and records **what we actually built, what changed and why**. Results use real AGMARKNET data up to 8 December 2026, the same numbers the live app shows.

**The design in one paragraph.** MandiMitra reads the official daily mandi prices (AGMARKNET, through the data.gov.in API) for tomato, onion and banana at 17 Andhra Pradesh markets. Twice a day it collects and cleans them, predicts a 7-day price range, compares nearby markets on the money the farmer takes home after transport and commission, and explains the answer in simple Telugu or English, by text or voice. It only advises; the farmer decides. It is live at https://mandimitra-alpha.vercel.app.

### What changed from v1.0

| Topic | v1.0 plan | As built | Why |
| --- | --- | --- | --- |
| Markets | 6 to 8 example markets (Madanapalle, Pattikonda, Kurnool, Anantapur, Kadapa, Vijayawada) | 17 crop-market series chosen from what actually reports | Anantapur, Kadapa town and Vijayawada had no reports for these crops in the source; many tomato yards near Madanapalle report daily |
| Data sources | AGMARKNET, e-NAM, NHB, IMD | AGMARKNET (data.gov.in API), Open-Meteo weather, OpenStreetMap | One official, licensed, daily source was enough for prices; e-NAM and NHB have no open API we could use |
| Arrivals | Used as a forecast signal | Not available yet | The data.gov.in resources have no arrival quantities; the app is ready for them |
| Hosting | Docker Compose on a cloud VM | Vercel (Mumbai region) and GitHub Actions, free tiers | No server to maintain; automatic deploys; no cost |
| Getting the data | Direct API calls | Through a small token-locked relay in Vercel Mumbai | data.gov.in refuses connections from servers outside India |
| Database | PostgreSQL 16 for everything | Pipeline output as JSON files deployed with the API; PostgreSQL (SQLite fallback) for staff data | Prices change twice a day, so files are simpler and faster; a permanent Postgres (Neon) is the next step for approvals |
| Language model | Indic LLM writes the answers | Rules and fixed templates answer from the tools; an LLM is optional and may only reword, with every number checked | Templates scored 50 of 50 with no made-up numbers; no hosted API needed |
| Speech | Bhashini / AI4Bharat services | The browser's speech recognition for the mic; Telugu voice from the phone, or from our server (Piper with an AI4Bharat voice) when the phone has none | Works without accounts or keys; many phones and Windows PCs have no Telugu voice |
| Login | Phone OTP for everyone | No account for farmers; username and password with roles for staff | No personal farmer data on our side; OTP needs a paid SMS service |
| Farmer screen | One price card per crop | Small tiles (price and next 7 days); details behind a tap | Mentor feedback on 27 November: the phone screen was too crowded |
| Rise / fall | Trend label | An arrow only where the model's past calls were right at least 6 in 10; otherwise "can't say for sure" | Real prices move a lot; an unearned arrow would mislead |
| Other crops | Not planned | 45 more crops a farmer can follow, prices only | Farmers grow more than three crops; forecasts stay on the tested crops |

## 1. Problem and objective

### 1.1 Problem statement

Horticulture produce such as tomato, onion and banana is perishable, and its price can rise or fall sharply within days. A farmer deciding when and where to sell usually depends on a phone call to a trader or a neighbour. Public price data exists, but it is spread across several websites, uses different names and units, shows only past prices and is not written for farmers. So the farmer cannot easily answer: What is the price today in nearby markets? Is it going up or down? Which market gives me more money after transport? Should I sell today or wait?

The real data confirms the problem: tomato prices at nearby yards often differ by hundreds of rupees per quintal on the same day, and a week later the price is on average about 26% away from today's.

### 1.2 Target users (unchanged)

| User | How they use MandiMitra today | Type |
| --- | --- | --- |
| Horticulture farmers | Tiles with today's price and the next 7 days, Telugu audio, favourite markets, price alerts, best market for their lot, questions by voice or text | Primary |
| Farmer Producer Organisations (FPOs) | Multi-market table, collective-sale planner in tonnes, share prices with members | Primary |
| Extension workers, RSK staff | Answer farmers with evidence; approve big-move warnings and the weekly Telugu bulletin | Primary |
| Traders and aggregators | Price levels and trends across markets | Secondary |
| ANGRAU AMIC, Horticulture and Marketing Departments | Forecast accuracy report, data-quality report, audit log | Secondary |

### 1.3 Objectives and where they stand

| # | Objective | How we show it | Status |
| --- | --- | --- | --- |
| 1 | Daily prices for the selected crops and markets in one clean place | Automatic update twice a day; date and source on every screen | Done. 36 of 36 tracked runs succeeded |
| 2 | A 7-day price range instead of a single "guaranteed" price | Better than the simple baseline; about 8 in 10 prices inside the range | Range: 82% inside (met). Error 3.9% lower than "last price" (target 10%, not met) |
| 3 | Compare markets on money in hand | Markets ranked by net price after transport and commission | Done, within 200 km, costs editable |
| 4 | Explain every result simply | Top 3 reasons per forecast; 8 of 10 test users understand | Reasons done (for LightGBM forecasts); user test pending |
| 5 | Telugu, voice or text, on a basic phone | At least 85% of about 50 test questions right | 50 of 50 on our set; 37 of 40 on an independent reviewer's questions |
| 6 | Warn about big price moves | Alerts at a target price or an unusual move | Done; unusual-move warnings go out only after officer approval |

### 1.4 Expected impact

Unchanged from v1.0: better choice of selling day and market for farmers, evidence for collective selling for FPOs, consistent data-backed answers and a ready weekly bulletin for extension staff, and more use of existing public data for government. Income impact can only be measured in a field pilot; the PoC shows the approach works on real data.

## 2. The solution as built

### 2.1 Solution overview

| Question | Answer |
| --- | --- |
| What did we build? | A Telugu-first web app that installs like a phone app and turns the official daily mandi prices into simple selling advice: today's price, the next 7 days, the best market after costs, and the reasons. |
| Who uses it? | Farmers on their phones; FPOs, extension and RSK staff on the dashboard; experts and admins on the accuracy and data-quality screens. |
| What problem does it solve? | Market data is scattered, technical and only about the past, so farmers cannot use it to decide when and where to sell. |
| What does the farmer get? | An answer in under a minute, for example: "Today ₹X per quintal at Madanapalle. Next 7 days: likely between ₹Y and ₹Z. Palamaner gives about ₹W more per quintal after costs." A rise or fall arrow appears only when it has been earned. |

Design principles kept from v1.0: use existing public data; show ranges, never guaranteed prices; start with simple models and keep a complex one only where it is better; every number traceable to its source and date; the farmer decides; Telugu first and light enough for a low-cost phone.

### 2.2 Key features

| # | Feature | As built | Status |
| --- | --- | --- | --- |
| 1 | Daily price board | Modal price per quintal on small tiles grouped by crop, one tile per market; min, max and every variety's price on the detail page; date and source shown | Done |
| 2 | Trend view | Chart with 7-day, 30-day, 90-day and 1-year views; plain trend labels ("rising", "falling", "up and down") | Done |
| 3 | 7-day price range | Most likely price, 80% range, confidence level; arrow only where earned | Done |
| 4 | Best market finder | Markets within 200 km ranked by money in hand per quintal for the farmer's quantity and pickup town or GPS; map | Done |
| 5 | "Why?" explanation | Top three reasons from the model itself (TreeSHAP), each marked as pushing the price up or down | Done (LightGBM forecasts) |
| 6 | Telugu voice and chat | Questions by voice or text in Telugu script, Telugu in English letters, or English; answers spoken in Telugu on every device | Done |
| 7 | Price alerts | Target price for any crop and market, checked when the app opens; phone notification | Done |
| 8 | FPO / extension dashboard | All markets in one table, collective-sale planner, accuracy report, review queue, weekly bulletin | Done |
| + | Offline and installable | Last loaded prices and Telugu audio clips work without internet | Added |
| + | Other crops | 45 more crops, latest prices at every AP market that reported in the last 30 days | Added |

### 2.3 Solution workflow

Every request follows the same five steps as in v1.0:

| 1. User input | 2. Processing | 3. AI analysis | 4. Checks | 5. Output |
| --- | --- | --- | --- | --- |
| Farmer taps a tile, picks crop, quantity and town, or asks by voice or text | Prices fetched and cleaned twice a day; names, units and varieties matched | 7-day range, earned arrow, best market after costs, top reasons | Data date and freshness, frozen-feed rule, confidence, numbers only from data | Tile, chart, spoken Telugu answer or alert; the farmer decides |

## 3. AI and agentic AI approach

As planned, AI is used only where simple rules are not enough, every model has a simple baseline it must beat, and the language model never produces numbers.

### 3.1 AI components

| Component | v1.0 plan | As built |
| --- | --- | --- |
| Forecasting | Baselines, SARIMA, LightGBM; best model per crop kept | Last price, same as last week, 7-day average, SARIMA (statsmodels) and LightGBM per crop and per day ahead. Chosen per market on a calibration period; tested on 120 unseen days |
| Price range | Conformal / quantile ranges (MAPIE) | Split-conformal 80% ranges from past errors, in our own code; they widen when prices are unstable. 82% of unseen prices fell inside |
| Rise / fall arrows | Not in v1.0 | Shown only where the model's past weekly calls (beyond ±3%) were right at least 6 in 10, with at least 15 calls |
| Explanation | SHAP for LightGBM | TreeSHAP values grouped into plain topics (momentum, level, season, rain, other markets, stability) |
| Unusual movement | Rolling statistics and Isolation Forest (PyOD) | Rolling statistics confirmed by scikit-learn Isolation Forest; drafted as warnings for officer approval |
| Language model | Indic LLM or hosted API | Not required. Rules understand the question and templates write the answer from tool output. An LLM can be switched on as a fallback for understanding and for rewording; reworded text is used only if every number matches the tools |
| Speech | Bhashini / AI4Bharat | Mic: the browser's speech recognition (Telugu or English); the text is shown for checking before it is sent. Voice: the phone's Telugu voice, or our server's Piper voice (AI4Bharat IndicVoices-R, CC-BY-4.0) when the phone has none |

### 3.2 Agent workflow

| Agent | Trigger | Tools | Decision | Human role |
| --- | --- | --- | --- | --- |
| Data Agent | Twice a day (09:30, 18:00 IST) and on demand | fetch_agmarknet, fetch_weather, match_names, convert_units, check_quality, save_data | Rules: duplicates, units, one consistent price per day, frozen feeds, impossible values | Admin accepts or excludes flagged records |
| Forecast Agent | After each data update | build_features, run_baselines, run_models, make_range, explain_forecast, detect_unusual | Model with the lowest calibration error per market; low confidence when history is short | Expert reviews the accuracy report before a model change |
| Market Advisor | A question by voice or text | get_price, get_trend, get_forecast, compare_markets, speech to text, text to speech | Calls read-only tools; answers with the data date; says so when it cannot answer | Farmer decides |
| Alert Agent | After each forecast | check_targets, detect_unusual, draft_alert, draft_weekly_bulletin | Target alerts go straight to the farmer; warnings and bulletin are drafted | Officer approves before farmers see them |

### 3.3 Human-in-the-loop and guardrails

| Point in the flow | Who | Decision |
| --- | --- | --- |
| Selling decision | Farmer / FPO | Always the user's; the app only advises |
| Flagged or suspicious data | Admin | Accept or exclude before use (26 records waiting today) |
| Big-move warnings and weekly bulletin | Extension officer / RSK | Approve, edit or hold before farmers see them |
| Model change or new crop | Team + mentor | Approve after reading the accuracy report |

- Each agent can use only its own tools; every tool a farmer reaches is read-only.
- Numbers come only from the data and the models; any reworded text is checked number by number.
- Every answer shows the data date and source; every agent action is logged.
- Low-confidence forecasts are marked; old and frozen prices are labelled and left out of comparisons.
- Nothing buys, sells or makes payments.

## 4. Data

| Data source | v1.0 plan | As built |
| --- | --- | --- |
| AGMARKNET daily mandi prices | Core data via data.gov.in | Used: every Andhra Pradesh record for the three crops since 2022, refreshed twice a day (GODL-India licence) |
| e-NAM dashboards | Cross-check and fill gaps | Not used: no open API; possible later for arrivals and grades |
| NHB statistics | Season and supply context | Not used yet |
| Weather | IMD / open weather | Open-Meteo rainfall and temperature per market (free, no key); rainfall is a LightGBM input |
| Crop calendar | ANGRAU / Horticulture Dept. | First estimates, labelled as such; to be validated |
| Market locations and distances | Public directory + OpenStreetMap | OpenStreetMap locations; road distance estimated as straight line × 1.3 |
| Transport and commission costs | FPO / trader survey | First estimates that the farmer can edit; survey still to do |
| Telugu test questions | About 50, team-made | 50 questions with expected answers, run by the automated tests |

### 4.1 Data quality as handled

- Raw records 20,665; clean daily prices 12,009; duplicates removed 243; frozen repeats left out 385; records waiting for review 26.
- Names matched to the exact AGMARKNET names; two renamed markets joined after checking the price level; a sub-yard that copies another yard's numbers treated as one market.
- One consistent price per market and day: the main variety where one dominates, the median where several are reported every day.
- A price repeated unchanged for 15 or more reports is treated as a stopped feed (Kuppam since 18 August 2026): no forecast, left out of comparisons.
- Missing days are reported, never filled in. Short-history markets get a pooled model with low confidence, or prices only.

### 4.2 Privacy and security as built

- Farmers need no account. Favourites, alerts and chosen crops stay on their own phone. The browser turns speech into text; no recordings are stored by MandiMitra.
- Staff log in with roles (admin, officer, FPO); staff and agent actions go to an audit log.
- The data.gov.in key, relay token and login signing key live only in GitHub and Vercel secret stores, never in the code.
- HTTPS everywhere. Follows the DPDP Act 2023 principles of consent, purpose and minimum data.

**Data plan outcome.** We collected daily history since 2022 for the three crops. Models are trained on older data, chosen on a calibration period (from 12 April 2026) and measured on the last 120 days (10 August 2026 to 8 December 2026), which no model had seen.

## 5. Solution architecture

The layers follow the v1.0 reference flow: users, frontend, backend, AI / agent layer, data layer and external systems. The daily refresh runs in GitHub Actions and the site redeploys itself after each run. Figure 1 on the next page shows the whole system; a scalable copy is docs/architecture.svg in the repository.

<img src="img/architecture.png" width="900" alt="Figure 1: MandiMitra solution architecture as built.">

*Figure 1: MandiMitra solution architecture as built.*

### 5.1 Key design decisions

| # | Decision | Kept? | Note |
| --- | --- | --- | --- |
| 1 | Build on AGMARKNET, not a new data system | Kept | Official data.gov.in API |
| 2 | Show a range and confidence, never one fixed price | Kept | Plus arrows only where earned |
| 3 | Simple models first, complex only if better | Kept | LightGBM is used only at markets where it beat the simpler models on the calibration period |
| 4 | Rank markets by net price after costs | Kept | Old or frozen prices are left out |
| 5 | LLM writes words, never numbers | Kept, stricter | Templates write the answers; an LLM is optional |
| 6 | Telugu first and light PWA | Kept | Telugu audio on every device; offline cache |
| 7 | Serverless hosting on free tiers | New | Vercel Mumbai + GitHub Actions instead of a VM |

### 5.2 Technology stack

| Layer | v1.0 plan | As built |
| --- | --- | --- |
| Frontend | React + TypeScript PWA, Recharts, Leaflet | Same: React 18, TypeScript, Vite, Recharts, Leaflet, Workbox service worker |
| Backend | Python 3.12, FastAPI, Pydantic, APScheduler | Python, FastAPI, Pydantic on Vercel serverless (Mumbai); GitHub Actions schedule instead of APScheduler |
| Data processing | Pandas, NumPy | Same |
| ML / forecasting | statsmodels, LightGBM, scikit-learn, SHAP, MAPIE, PyOD | statsmodels, LightGBM (with its built-in TreeSHAP), scikit-learn; conformal ranges in our own code |
| AI / speech | Indic LLM; Bhashini / AI4Bharat | Rule-based assistant with optional LLM; browser speech; Piper TTS with an AI4Bharat Telugu voice |
| Database | PostgreSQL 16 | JSON pipeline output; PostgreSQL when configured, SQLite fallback |
| Infrastructure | Docker Compose on a VM | Vercel (Hobby) and GitHub Actions |
| Security | Phone OTP, roles, HTTPS, audit | Staff login with roles (JWT), HTTPS, audit log, secrets in secret stores |
| Quality | GitHub Actions, pytest, backtests | Same: 23 automated tests and a production build on every change; backtest on every pipeline run |

## 6. User journeys and screens

| Journey | 1. Input | 2. System | 3. AI | 4. Output | 5. Decision |
| --- | --- | --- | --- | --- | --- |
| Farmer: sell today or wait? | Asks by voice "Madanapalle lo tomato rate entha?" or taps the tile | Speech to text in the browser; crop and market found; latest data loaded | Forecast Agent's range and earned arrow; Advisor compares nearby markets | Spoken Telugu and written answer with date and source | Farmer chooses day and market |
| FPO: where to send 10 tonnes? | Crop, quantity and pickup point on the dashboard | Distances and costs for every market within 200 km | Net price ranked; old prices left out | Table of markets with money in hand for the whole lot | Manager plans dispatch |
| Officer: weekly bulletin | Opens the review queue | Week's prices and moves summarised | Alert Agent drafts the Telugu / English bulletin and warnings | Draft for review | Officer edits, approves and shares |

### 6.1 Screens (the real app, replacing the v1.0 mockups)

<img src="img/phone_home.png" width="240" alt="Figure 2: Phone: home tiles; a forecast with an earned arrow; the assistant answering a Telugu-in-English question."> <img src="img/phone_forecast.png" width="240" alt="Figure 2: Phone: home tiles; a forecast with an earned arrow; the assistant answering a Telugu-in-English question."> <img src="img/phone_ask.png" width="240" alt="Figure 2: Phone: home tiles; a forecast with an earned arrow; the assistant answering a Telugu-in-English question.">

*Figure 2: Phone: home tiles; a forecast with an earned arrow; the assistant answering a Telugu-in-English question.*

<img src="img/desktop_home.png" width="900" alt="Figure 3: Desktop: all markets on the left, the selected market in full on the right.">

*Figure 3: Desktop: all markets on the left, the selected market in full on the right.*

<img src="img/desktop_markets.png" width="900" alt="Figure 4: Best market finder: money in hand per quintal after transport, commission and handling.">

*Figure 4: Best market finder: money in hand per quintal after transport, commission and handling.*

## 7. MVP / PoC scope and results

Scope as delivered: tomato, onion and banana at 17 Andhra Pradesh markets (tomato: B. Kothakota, Kalikiri, Kuppam, Madanapalle, Mulakalacheruvu, Palamaner, Pattikonda, Punganur, Valmikipuram, V. Kota; onion: Kurnool, Yerraguntla; banana: Ambajipeta, Ravulapalem, Railway Koduru, Siddavatam, Tiruchanur (Tirupati)), real AGMARKNET data, a Telugu-first farmer app and an FPO / extension dashboard.

### 7.1 Must have

| # | Feature | Status |
| --- | --- | --- |
| M1 | Data pipeline: daily fetch, cleaning, name and unit matching, quality report | Done (twice daily; 36 of 36 runs ok) |
| M2 | Price and trend board with source and date | Done |
| M3 | 7-day range forecast, baseline and ML compared | Done |
| M4 | Market comparison by net price | Done |
| M5 | Top three reasons in plain words | Done (LightGBM forecasts) |
| M6 | Accuracy report on unseen months, shared with the mentor | Done (in the app and in the project report) |

### 7.2 Should have

| # | Feature | Status |
| --- | --- | --- |
| S1 | Telugu voice and chat assistant, tested on about 50 questions | Done: 50 of 50; spoken Telugu on every device |
| S2 | Target-price and unusual-move alerts | Done (warnings after officer approval) |
| S3 | FPO / extension dashboard and weekly Telugu bulletin with approval | Done; approvals need the permanent database to persist |
| S4 | Weather signal, only if it helps | Rainfall is a LightGBM input; its separate effect is not yet measured |
| S5 | Offline-friendly app | Done |

### 7.3 Success criteria and results

| Measure | Target | Result | Status |
| --- | --- | --- | --- |
| Data pipeline reliability | Daily update succeeds on at least 95% of days | 31 of 31 tracked days (100%) | Met |
| Forecast accuracy vs simple baseline | At least 10% lower MAPE on unseen months | 3.9% lower MAPE (17.55% vs 18.27%) | Not met |
| Honest price range | About 80% of actual prices inside the range | 82% | Met |
| Direction of movement (up / down) | Correct at least 6 times in 10 | 63% of 336 up/down calls shown on unseen days (a call was shown on 36% of days; otherwise 'no clear trend') | Met |
| Telugu assistant | At least 85% right, no made-up numbers | 50 / 50 on our set; 37 / 40 on fresh questions | Met |
| Ease of use | At least 8 of 10 farmers / RSK staff understand the price card | Field test not done yet | Pending |

What the numbers mean: the ranges are honest, and the arrows meet the 6-in-10 target because the app refuses to show an arrow where it has not earned one (it shows one on 36% of days; markets with arrows today: Ambajipeta, Kalikiri, Mulakalacheruvu, Palamaner, Valmikipuram). The error target is not met: real prices move a lot, so the chosen model is off by about 9% one day ahead and 25% seven days ahead. LightGBM alone is 5.0% better than "last price"; with the selection rule the result is 3.9%. The rule was changed once after the test window had been seen and is now frozen, so the coming weeks are a clean test. The biggest expected gain is from arrival quantities.

### 7.4 Future scope and out of scope (unchanged)

Future: more crops, markets and states once accuracy is proven; WhatsApp, SMS and IVR; quality-based prices from e-NAM grades; integration with RSK and AMIC; storage and logistics linking. Out of scope: buying, selling or payments; guaranteed price advice; nationwide coverage; transport booking; non-market crop advice; collecting sensitive personal data.

### 7.5 Build plan: planned and actual

| v1.0 plan | What actually happened |
| --- | --- |
| Weeks 1–2: data pipeline, cleaning, quality report | 4 Nov 2026: first complete build of pipeline, models, backend, Telugu app, assistant, dashboard, admin, tests and automatic deployment, on a labelled sample dataset in AGMARKNET format while real data access was arranged |
| Weeks 3–4: price board, trends, market comparison | 9 Nov 2026: leadership check-in deck |
| Weeks 5–6: baselines, SARIMA, LightGBM, ranges, backtest | 27 Nov 2026: real AGMARKNET data since 2022 through the Mumbai relay; markets re-chosen from what reports; independent four-reviewer audit and fixes |
| Weeks 7–8: explanations, Telugu voice and chat, alerts, bulletin | 27 Nov 2026: mentor feedback applied (tile view on phones, audio, favourites); desktop layout; other crops |
| Weeks 9–10: field test with farmers and RSK staff, final demo | 7–8 Dec 2026: Telugu voice on every device and a calmer mic; project report, slides and this v2.0. Field test still to do |

## 8. Risks and what happened

| Risk | v1.0 mitigation | What happened |
| --- | --- | --- |
| Missing or late market data | Second source; show the date; mark gaps | Real: several yards have gaps and one feed froze. The app shows the date, labels old and frozen prices and gives no forecast where data is thin |
| Sudden shocks | Unusual-move detection; wider ranges | Ranges widen with recent volatility; warnings wait for officer approval |
| Forecasts seen as guaranteed | Ranges and a "guide" note | Kept; arrows only where earned; "can't say for sure" otherwise |
| Language model giving wrong numbers | Numbers only from tools | Risk removed: templates write the numbers; any rewording is checked |
| Low adoption | Telugu voice, simple screens, field testing | Tile view after mentor feedback; Telugu audio on all devices; field test pending |
| API limits or terms | Cache daily; respect terms | Official API key, GODL-India licence; one request a day returns all crops. New: data.gov.in blocks foreign servers, solved with the locked Mumbai relay |
| Hosting limits (new) | — | Free tiers limit bundle size and run time; the Telugu voice model is downloaded once per server and its clips are cached |

## 9. Mentor review

### 9.1 Feedback received

27 November 2026: the phone screen had too much on it. We rebuilt the farmer view as small tiles (crop, market, today's price, next 7 days), added audio and favourites, and moved the details behind a tap. Desktop keeps the full layout.

### 9.2 The seven v1.0 questions: our answers and what still needs a decision

| # | Question | What we did / propose | Mentor decision |
| --- | --- | --- | --- |
| 1 | Final crops and market cluster | Tomato, onion, banana at 17 AP markets chosen from what reports (Section 7) | Confirm |
| 2 | Approved data sources and API access | data.gov.in AGMARKNET API with our key; Open-Meteo; OpenStreetMap | Confirm |
| 3 | Forecast horizon: 7 or 14 days | 7 days. Error already grows from 9% (day 1) to 25% (day 7) | Confirm |
| 4 | Focus: farmer, FPO or both | Farmer first (tile view); FPO tools included | Confirm |
| 5 | Minimum accuracy for a pilot | Propose: range coverage about 80% (now 82%) and arrows right at least 6 in 10 (now 63%); re-measure error after arrivals are added | Decide |
| 6 | Partner FPO or RSK for field testing | Needed for the ease-of-use test and the cost survey | Decide |
| 7 | Hosted language model for the PoC | Not needed: templates scored 50 / 50 | Confirm |

Mentor assessment:  ☐ Ready for pilot   ☐ Ready with minor changes   ☐ Needs further work

Mentor name: ______________________   Signature: ______________   Date: __________

## 10. Definition of done and document package

| Criterion | Where it is covered | Status |
| --- | --- | --- |
| What we built | Sections 2 and 7 | Done |
| Who uses it | Section 1.2 | Done |
| Why it is needed | Sections 1.1 and 1.4 | Done |
| How it works | Section 2.3 and Section 6 | Done |
| Where AI is used | Section 3 | Done |
| What data is used | Section 4 | Done |
| Architecture | Section 5, Figure 1 | Done |
| MVP contents and results | Section 7 | Done; ease-of-use test pending |
| Risks | Section 8 | Done |
| Mentor review | Section 9 | Feedback applied; decisions 5 and 6 pending |

| Item | File in the repository (docs/) |
| --- | --- |
| Solution Design Document v2.0 (this document) | MandiMitra_Solution_Design_Document_v2.docx / .pdf, SOLUTION_DESIGN.md |
| Architecture diagram | architecture.svg (scalable), img/architecture.png |
| Project report (full detail) | MandiMitra_Project_Report.docx / .pdf, PROJECT_REPORT.md |
| Presentation and speaker script | MandiMitra_Presentation.pptx / .pdf, PRESENTATION_SCRIPT.md |
| User guide | MandiMitra_User_Guide.docx / .pdf, USER_GUIDE.md |
| Data guide and API contract | DATA.md, API.md |
| Screens | img/ |

## Sources

- C2-17 MandiMitra Solution Design Document v1.0 (13 October 2026) and Problem Statement Deep Dive (27 September 2026).
- Open Government Data Platform India, daily mandi prices (AGMARKNET). https://www.data.gov.in/
- AGMARKNET, Directorate of Marketing & Inspection. https://agmarknet.gov.in/
- Reddy et al. (2026), Agricultural Market Intelligence as an Extension Tool for Improving Farm Income: Evidence from Andhra Pradesh. https://doi.org/10.9734/jsrr/2026/v32i44074
- e-NAM. https://enam.gov.in/ · National Horticulture Board. https://nhb.gov.in/ · Bhashini. https://bhashini.gov.in/
- Open-Meteo. https://open-meteo.com/ · OpenStreetMap. https://www.openstreetmap.org/
- Piper text-to-speech and the te_IN padmavathi voice (AI4Bharat IndicVoices-R, CC-BY-4.0). https://huggingface.co/rhasspy/piper-voices
