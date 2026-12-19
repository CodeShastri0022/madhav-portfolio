# Pan-India reach plan, payments and Instagram

Live site: https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/
Dashboard (sample mode until Supabase is connected): https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/admin/
Payment page (shows "setup pending" until a gateway is connected): https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/pay/

The same plan, with live contact counts per zone and copyable team messages, is in the dashboard under **Reach plan**. Edit stages, amounts and messages in `config.js` under `growth`.

> **Everything with a rupee sign here is a planning estimate, not a quote.** Ranges come from public price pages and published 2026 India benchmarks, checked on 19 December 2026. Check the provider's own page on the day you spend. Start each stage small and move on only when its "move on when" line is met.

## Focus regions

| Zone in the dashboard | States / belts | Why first |
|---|---|---|
| North India | Punjab, Haryana, western Uttar Pradesh, Rajasthan, Delhi NCR | Head office is in Delhi; Hindi and Punjabi material ready |
| Gujarat & Saurashtra / West | Saurashtra (Rajkot, Junagadh, Amreli, Bhavnagar), wider Gujarat | Gujarati site ready; strong dealer networks |
| South (Bengaluru belt) | Kolar, Chikkaballapur, Bengaluru Rural, Ramanagara | Vegetable belt near a large market; Kannada site ready |
| North East | Assam, Meghalaya and neighbouring states | Trial region: test suitability before any promotion |

Every contact is tagged with a zone, so the Reach plan page shows how many verified contacts each zone has.

## Stages and estimated cost

| Stage | When | Estimated budget | Move on when |
|---|---|---|---|
| 0. Foundation | Now – Jan 2027 | ₹0 – ₹5,000 one-time | Dashboard connected, owner MFA on, sandbox payment passes |
| 1. North India pilot | Months 1 – 3 | ₹20,000 – ₹40,000 per month | 20+ verified dealers or large growers, 5+ quotations, known cost per verified lead |
| 2. Saurashtra + Bengaluru belt | Months 3 – 6 | ₹30,000 – ₹60,000 per month | Cost per verified lead at or below the pilot; repeat orders from 3+ dealers |
| 3. North East trial clusters | Months 6 – 9 | ₹10,000 – ₹25,000 per month + trial seed | Trial results reviewed by the product team and the owner |
| 4. Large-farmer network + sponsored reach | Months 6 – 12 | ₹50,000 – ₹1,50,000 per month | Each channel kept only while its cost per confirmed order is acceptable |

### Stage 0. Foundation
1. Create the Supabase project (free plan, Mumbai region) and run, in order: `supabase/schema.sql`, `supabase/commerce.sql`, `supabase/select.sql`, `supabase/directory.sql`. See `docs/SUPABASE-SETUP.md`.
2. Add staff logins and roles; the owner turns on two-step verification.
3. Open a Razorpay account and complete KYC. Keep the gateway in **sandbox** (see Payments below).
4. Keep the central WhatsApp Business number as the one contact point. Save the team messages below as quick replies.
5. Set up the company Instagram profile; bio link: `https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/?src=instagram`.
6. When the domain is bought, follow `docs/CUSTOM-DOMAIN.md`.

### Stage 1. North India pilot
- Click-to-WhatsApp ads built from the 3 – 4 best reels, in Hindi and Punjabi, shown to growers in chosen districts. Chats that start from these ads open a free WhatsApp window.
- Plan for roughly **₹150 – ₹500 per lead**; measure the real **cost per verified lead** in the dashboard.
- Call every lead within 24 hours, add them to **Contacts** with consent, and let a second person verify.
- Dealer visits in two mandi towns; quotations from the dashboard.

### Stage 2. Saurashtra and the Bengaluru belt
- Gujarati and Kannada creatives and captions.
- The no-cost "Dealer assortment support" offer through Takoyama Select, once the owner approves it.
- Add each verified regional office to `config.js` so enquiries route to it.

### Stage 3. North East trial clusters
- Partner with FPOs, Krishi Vigyan Kendras and state horticulture programmes for demonstration plots.
- Record results with dates and photos. **Publish nothing about suitability for the region until results are in.**
- Assamese and Bengali material; small paid budget until trials report.

### Stage 4. Large-farmer reach network (sponsored)
This is the "reach big farmers easily" layer. It is paid, so it starts only after stages 1 – 2 show what a verified lead costs.
- **Lookalike audiences** on Meta built from verified large-grower contacts who agreed to it. Update the privacy notice first (the DPDP Act 2023 needs clear purpose and consent).
- **Agri creators and media**: sponsored posts with farming YouTubers and Instagram creators, marked as paid partnerships; stalls at Kisan melas. Rates are on quote, so get two quotes per channel.
- **Dealer referral**: a referral benefit through Takoyama Select, inside the company liability cap set by the owner.
- **Monthly review** in the dashboard: spend, verified leads, quotations and confirmed orders, by zone. Drop any channel whose cost per confirmed order is too high.

## Cost references

| Item | Rate | Checked |
|---|---|---|
| Facebook / Instagram ads (Meta), India | About ₹50 – ₹300 per 1,000 views; about ₹150 – ₹950 per lead, depending on audience | Published 2026 India benchmarks, 19 Dec 2026 |
| Instagram Reels placement | Median about ₹51 per 1,000 views | Digital Scholar India report, Dec 2026 |
| WhatsApp Business app | Free | Meta |
| WhatsApp Business Platform (API) | ₹0.8631 per marketing message, ₹0.115 per utility message, + 18% GST; 1,000 free service replies per number per month; provider fee extra (typically about ₹2,400 – ₹17,000 a month) | Meta India rate card from 1 Oct 2026 |
| Razorpay | 2% per successful payment + 18% GST on the fee (2.36% in all); ₹0 setup, ₹0 yearly fee | razorpay.com/pricing, 19 Dec 2026 |
| Bank transfer (NEFT / RTGS / IMPS) | No gateway fee; bank's own charges | Bank |
| GitHub Pages hosting and HTTPS | Free; domain at the registrar's yearly price | GitHub |
| Supabase | Free plan to start; keep a daily backup | Supabase |

Example: 2,000 WhatsApp marketing messages in a month cost about ₹1,726 + GST (about ₹2,037). A ₹50,000 advance paid through Razorpay costs about ₹1,180 in fees and GST; the same amount by bank transfer has no gateway fee.

## Payments (kept in setup-pending mode)

The payment system is built and waits for the company's own accounts. Nothing takes money until the owner switches it on.

1. Customer sends a requirement list → reference `TPS-…`.
2. Team prepares a quotation in the dashboard; management approves it.
3. If an advance is needed, the team recommends it; the owner approves it with two-step verification.
4. Only then a secure link `…/tps-ltd/pay/?t=<token>` is created. The customer pays on Razorpay's (or Cashfree's) hosted page, or by bank transfer.
5. A signed webhook marks the payment received; accounts verifies; the order is confirmed.

To switch Razorpay on (owner, when ready): follow `docs/PAYMENTS.md`. In short: KYC → test keys → `supabase secrets set` → deploy the functions → paste the webhook URL in Razorpay → **Test connection** in the dashboard → test every case in sandbox → owner authorises production.

## Instagram: edit style and growth

The site already gives Instagram a job: every reel points to one action, "make a requirement list" or "message us on WhatsApp", and the bio link carries `?src=instagram`, so the dashboard counts enquiries that came from Instagram.

**Content pillars (3 – 4 reels a week)**
1. **Variety spotlight**: one variety per reel; the facts on screen come from the approved specification sheet only.
2. **In the field**: sowing, germination, harvest, packing. Real plots, real dates. No yield or income promises.
3. **How ordering works**: a 20-second screen recording of the requirement list → quotation → secure payment, using the live site.
4. **Dealer and grower voices**: only with the person's written consent; no made-up testimonials.
5. **Seasonal calendar**: what to sow this month, by region, in Hindi, Punjabi, Gujarati and Kannada.
6. **Behind the brand**: the Delhi head office, packing and quality checks.

**Edit style**
- First 1.5 seconds: the crop or the result, not the logo. Bold on-screen text in the viewer's language.
- 15 – 30 seconds, vertical 9:16, captions always on (many viewers watch muted).
- Brand colours from the site (forest green, gold); the leaf emblem small in a corner.
- One call to action at the end: "Requirement list ↓ link in bio" or "WhatsApp us".
- Keep raw clips and the edit project in the company Drive and add finished reels to **Resources** for review before posting.

**Growth loop and tie-up**
- Turn the 2 – 3 best reels each month into Click-to-WhatsApp ads (stage 1 budget).
- Reply to comments and DMs within a day with the "Instagram reply" message; never quote prices in comments.
- Cross-post reels to Facebook and YouTube Shorts.
- Collaborations: agri creators in each focus zone (stage 4), always marked as paid partnerships.
- Editing tie-up: Madhav Sharma edits the reels; portfolio: https://codeshastri0022.github.io/madhav-portfolio/
- When the handle exists, put it in `config.js` (`instagram: "handle"`). Messages then mention it automatically.

## Messages for the team

These are also in the dashboard (Reach plan → Messages for the team) with the company's number and live link filled in. Send only to people who agreed to hear from Takoyama.

**Dealer / distributor**
> Namaste! This is the team at Takoyama Plant Science. We supply vegetable seed varieties to dealers and distributors across India. You can see the full range, specifications and pack options here: https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/ If you would like to stock our varieties, reply with your shop name, town and the crops your customers grow. Our team will share a dealer assortment and a quotation.

**Large grower**
> Namaste! Thank you for your interest in Takoyama Plant Science. You can make a requirement list of the varieties you need (quantity and pack) on our website: https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/ Our team checks availability, sends a quotation and helps you plan the order. Reply here with your crop, area and sowing month and we will call you.

**How payment works**
> 1. You share your requirement list. 2. Our team checks availability and sends a written quotation. 3. Management approves the quotation. 4. If an advance is needed, you receive a secure payment link from our official number. You can pay by UPI, card or net banking on the payment provider's page, or by bank transfer. 5. You get an order confirmation and tracking. We never ask for your UPI PIN, OTP or card details on WhatsApp or by phone.

**Payment link (after approval only)**
> Your quotation from Takoyama Plant Science is approved. Please use this secure link to pay the approved advance: [paste the link from the dashboard]. The page shows the amount, reference and due date. If anything looks different from your quotation, do not pay and call us.

Rule for the team: a payment link is copied from the dashboard after the owner approves it. Never type an amount or a bank account into a message by hand.
