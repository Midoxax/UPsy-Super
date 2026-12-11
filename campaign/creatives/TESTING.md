# Creative testing plan: LSSPM × U.Psy membership

**Business goal:** more psychologists submitting a file (League membership and U.Psy accreditation share it).
**Decision metric:** cost per **file started** on `/campaigns/lsspm`. That's the `campaign_lead` event: the form at the bottom of the page.
**Read alongside it:** link click-through rate (CTR), the landing page's conversion rate (`campaign_view` → `campaign_lead`), and files actually submitted on U.Psy within 14 days.

Likes, reach and follower counts don't decide anything here.

---

## 1. What we test, in order

Change one thing at a time; otherwise a winner teaches us nothing.

| Round | Question | Variants | Held constant |
|---|---|---|---|
| **1 · Concept** | Which visual world and promise stops a psychologist? | D1 Le Sceau · D2 Le Chiffre · D3 Le Fil · D4 Le Profil | Format (single image 1080×1350), FR, audience, budget per variant, link |
| **2 · Hook** | Which first line converts best on the winning concept? | Prestige « Votre exigence mérite d'être vue » · Gain « 17 % au lieu de 20 % » · Visibility « Ce que vos patients voient » · Ease « Un dossier, 12 minutes » | Winning visual |
| **3 · Format** | Does motion or depth beat a single image? | Single image · Carousel (5–8 slides) · Reel (19–26 s) | Winning visual + hook |
| **4 · Language** | Who responds to what? | FR vs AR, same creative, split by audience language | Everything else |

Each round reuses the winner of the one before. Round 1 is ready now: the four directions are in `directions/`.

## 2. How to run it

**Paid (Meta Ads Manager), recommended for real answers**
- Use Meta's **A/B test** tool (Experiments), not four ads in one ad set: Meta's delivery would otherwise favour one ad early, before the others get a fair look.
- Audience: Morocco, people whose job or interests point to psychology, psychotherapy and mental health. The audience is small, so cap how often one person sees the ad (frequency) at about 2 a week, and expect rounds to take 7–14 days.
- Optimise for the lead event if the Meta pixel receives `campaign_lead` (check in Events Manager). If not, optimise for landing page views, and judge winners on leads in our own data.
- Budget: equal per variant. I haven't proposed an amount: the budget is your call.

**Organic (no budget)**
- Instagram's **trial reels** show a reel to non-followers first. That gives a fair, low-risk read on reel variants (round 3).
- Carousels and stories can't be split-tested organically. Post the variants on comparable days and times, and compare only clicks to the link (bio link and stickers, each with its own `utm_content`).

## 3. Tracking: every variant gets its own link

```
https://upsy.ma/campaigns/lsspm?utm_source=meta&utm_medium=paid&utm_campaign=adhesion-lsspm&utm_content=<round>-<variant>-<format>-<lang>
e.g.  utm_content=r1-d2chiffre-image-fr
```

- The page already stores these tags with each lead (in the CRM's `first_touch`).
- This branch also adds them to the `campaign_lead` event sent to Google Tag Manager (GTM), so GA4, PostHog and the Meta pixel can split leads by creative.
- Use `utm_medium=organic` for unpaid posts.

## 4. When to call a winner

- Read nothing in the first 3 days (delivery is still settling).
- Call a winner when one variant has at least about **30 leads** and its cost per lead is clearly lower than the others (Meta's A/B test reports a confidence level; aim for 80% or more). Below 30 leads per variant, the differences are mostly noise.
- If no variant reaches that within 14 days, decide on CTR and landing conversion rate together, and say so in the round's notes as a weak result.
- Write each result down (round, dates, spend, leads, cost per lead, CTR, decision) in a row of `results.csv`, so later rounds build on facts.

## 5. Guardrails for every variant

- Membership is voluntary; never imply it's required to practise or to be on U.Psy.
- Only the published figures: dues of 300–900 MAD, 3 months without commission, then 15% less (20→17%, 12→10.2%, 8→6.8%), 0% for 3 months for new U.Psy psychologists.
- No clinical claims, no patient data, no testimonials, no invented results. In D4, the profile is labelled as a sample.
- Meta's rules for health-related ads: target by professional interest, never by health condition; don't name a condition in the ad copy itself.
