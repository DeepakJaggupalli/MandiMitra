# MandiMitra — presentation script

Speaker script for [MandiMitra_Presentation.pptx](MandiMitra_Presentation.pptx) (also in the slides' speaker notes). 16 slides, about 9 minutes. Numbers are from the data of 8 December 2026, the same as the slides; both are rebuilt together.

## Slide 1: Title

Good morning. We are Deepak Jaggupalli and Alasapuri Likhith Srikar, problem statement C2-17. Our project is MandiMitra, your personal market assistant; the name means "friend at the market". It helps horticulture farmers in Andhra Pradesh with three things: today's price, whether the price may rise or fall in the next 7 days, and which market gives them more money. It works in Telugu or English, by voice or text, and it is live today on real government price data.

## Slide 2: The problem

Tomato, onion and banana can't wait in storage. When and where a farmer sells decides their income, but most farmers still depend on a phone call to a trader. Public price data exists, but it is scattered, it only shows the past, and it isn't in Telugu. Look at the right side: on 8 December 2026, tomato was ₹1,100 a quintal in Pattikonda and ₹1,900 in Madanapalle, on the same day. On a 20-quintal lot, that gap is worth up to ₹16,000 before transport. That's the gap we want to close.

## Slide 3: What MandiMitra does

It does four things. One: today's official price and the likely range for the next 7 days. Two: where to sell, which ranks nearby markets by the money left after transport, commission and handling. Three: farmers can ask questions in Telugu by typing or speaking, and hear the answer. Four: price alerts, plus warnings and a weekly bulletin that an officer approves first. Most importantly, it only advises. The farmer always decides, and every number shows its date and source.

## Slide 4: The journey

We submitted our design document on 13 October. The first complete version was ready on 4 November, and we shared progress at the leadership check-in on 9 November. On 27 November we switched to real AGMARKNET prices, rebuilt the phone screen after our mentor's feedback, had the whole system independently audited, and added a desktop layout and 45 extra crops. This week the Telugu voice started working on every phone and computer, the mic began waiting for the whole question, and we updated the design document to version 2.

## Slide 5: Phone view

Our mentor told us the first phone screen was too crowded. So now the tiles are grouped by crop, with one small tile per market: today's price, and the next 7 days as "may rise", "may fall" or "can't say for sure". A star keeps favourite markets on top. The speaker button reads the price aloud in Telugu on any phone or laptop; if the device has no Telugu voice, our server speaks it. The mic waits for the whole question and shows the words before sending. Everything else is one tap away.

## Slide 6: Desktop view

On a computer, extension staff and FPOs see everything at once. All markets are on the left, and the chosen market is in full on the right: a price chart up to one year, the 7-day range, the reasons behind the forecast, and the same crop in every market. Staff also get a dashboard with the accuracy report, a planner for selling together as a group, and an approval queue for officers.

## Slide 7: Real data

All prices are real AGMARKNET data from the Government of India's open data platform. We pulled every Andhra Pradesh record for our three crops since 1 January 2022. That's 20,665 records, cleaned into 12,009 daily prices across 17 markets, refreshed automatically twice a day. We chose markets based on which ones actually report: some markets from our design, like Anantapur and Vijayawada, don't report these crops. Also, data.gov.in blocks servers outside India, so our daily update goes through a small, locked relay in Mumbai.

## Slide 8: Making the data trustworthy

Most of the work is making the data trustworthy. We match official market names exactly, fix units, remove duplicate submissions, and keep one consistent price per market per day. We also catch broken feeds. Kuppam has shown exactly ₹1,212 for every report since 18 August 2026, so the app clearly marks it as "not changing at the source" and doesn't forecast it. Odd values wait for an admin, and missing days are never filled with made-up numbers.

## Slide 9: How it fits together

Twice a day, an automatic job on GitHub fetches the prices, cleans them, makes forecasts, drafts alerts and saves the new data. The website then updates itself. The server runs in Mumbai; it answers the app, and it also speaks Telugu when a phone has no Telugu voice. The app keeps working offline on phones. Everything runs on free plans, and all secret keys stay in secure settings, never in the code. The full architecture diagram is in our design document.

## Slide 10: Four agents

We have four agents, and each has a human check. The Data Agent cleans the data, and an admin reviews anything flagged. The Forecast Agent makes forecasts, and an expert reviews the accuracy report. The Market Advisor answers farmers, and the farmer decides. The Alert Agent drafts warnings and the weekly bulletin, and an officer approves them first. One key rule: the AI model never makes up numbers. Every number comes from the data.

## Slide 11: Honest forecasting

We test the honest way. We choose the model and set the ranges on one period, then measure on the latest 120 days, which no model has seen. We compare five methods, from simply using the last price up to LightGBM, a machine-learning model. Every forecast is a range, not a promise. An up or down arrow appears only where past calls were right at least 6 times in 10; otherwise the app honestly says "can't say for sure".

## Slide 12: Results

Here are the results on those unseen days. 82% of real prices fell inside our range, so the ranges are honest. 63% of arrows were right, which meets the target, because the app stays quiet when it isn't sure. The assistant got all 50 test questions right, and 36 of 36 automatic updates succeeded. One target we did not meet: our error is only 3.9% lower than using the last price, against a 10% goal. Tomato prices swing a lot within a week; across the tomato markets the chosen model is off by 19–24% on average. The missing signal is arrival quantities, meaning how much produce reaches the market, and that is our next step.

## Slide 13: Independent audit

Before showing real data to farmers, four independent reviewers tried to break the system. They confirmed every price matches the official records and that no model uses future data. They also found real problems: Kuppam's frozen feed, Gurramkonda copying another market's prices, a banana price taken from one variety at random, and some Telugu wording. We fixed every one.

## Slide 14: Other crops

Farmers wanted to follow their own crops too. So besides tomato, onion and banana, they can add any of 45 crops, including vegetables, fruits, spices, paddy, maize, groundnut and cotton. They see the latest official price in every Andhra Pradesh market, with a 30-day chart, clearly marked "price only". Forecasts stay with the three crops we have actually tested.

## Slide 15: Limits and next steps

What's still missing: this data source has no arrival quantities, newer markets have short history, and transport costs are estimates. Next, we will add arrivals data from our teammate's scraper, run a field test with farmers and RSK staff, connect a permanent database for officer approvals, and keep measuring accuracy on new weeks.

## Slide 16: Thank you

Thank you. The app is live at mandimitra-alpha.vercel.app, and the code, the design document and the full report are on our GitHub. We'd be happy to show a quick live demo and take your questions.

## Live demo (2 minutes)

Home in Telugu → tap 🔊 on a tile → open the tile → Markets → Compare markets → Ask with the mic → Dashboard accuracy report. Full steps are in [USER_GUIDE.md](USER_GUIDE.md).
