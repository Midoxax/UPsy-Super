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

Each round reuses the winner of the one before. All four directions are ready as full sets in `directions/`.

## 2. Two scenarios: with a budget, and without

The four directions are built as full sets (5-slide carousel, 2 stories, reel, in FR/AR/EN): `directions/<d>/<lang>/`. Ad copy per direction: `directions/COPY.md`.

### Scenario A · No budget (organic only)

Organic posts can't be split fairly (they don't reach the same people), so this scenario uses the channels where a fair comparison is still possible. Its results are indications, not proof.

| Week | Test | How | Read |
|---|---|---|---|
| 1 | **Email split** (the most reliable free test) | Split the psychologists' email list in two at random. Half get a D1 hero image and subject line (prestige), half get D2 (gain). Same day, same time, same link with a different `utm_content` per half. | Clicks and files started per half |
| 1–2 | **Stories with link stickers** | One story per direction (the `story-hook` image), each on a weekday at 19:30 over 4 days, each with its own link-sticker tag. Your followers are the same people every day, so this is a fair-ish comparison. | Link taps and files started per direction |
| 2–3 | **Instagram trial reels** | Post the four reels as *trial reels*: Instagram shows them only to non-followers first, so each one gets a comparable test audience. Keep the best one or two as regular reels. | Views, 3-second hold rate, shares, profile visits |
| 3–4 | **LinkedIn documents** | The winning direction's carousel as a PDF document, then the runner-up a week later, both on the same weekday and time. | Clicks and files started |

Decision: keep the direction that wins on files started in at least two of these tests. If they disagree, keep the email result: it's the only randomised one.

### Scenario B · Small budget: one duel at a time

Use Meta's **A/B test** tool (Experiments), with two cells only, so each cell gathers enough data faster.

1. **Duel 1:** D1 Le Sceau (prestige) vs D2 Le Chiffre (gain). These are the two opposite motivations.
2. **Duel 2:** the winner vs D4 Le Profil (visibility).
3. **Duel 3:** the winner vs D3 Le Fil (belonging).
4. Then test hooks, then formats, on the overall winner.

### Scenario C · Full budget: all four at once, then optimise

1. **Round 1:** the four directions in one Meta A/B test (4 cells, single image, FR).
2. **Round 2:** the winner × 4 hooks.
3. **Round 3:** the winner × formats (image, carousel, reel).
4. **Round 4:** FR vs AR.
5. **Alongside:** a small always-on *retargeting* ad set. It shows the winning carousel to people who visited `/campaigns/lsspm` without leaving their details.

### How much to spend

I can't give you a reliable cost per lead in advance. It depends on the audience and the creative, and I don't have your past ad data. So size the budget from your own first numbers:

> budget for a round ≈ number of cells × 30 leads × your cost per lead (measured in the first 3–4 days)

For example, if a lead costs you X MAD, a duel (scenario B) needs about 60 × X, and the four-cell round (scenario C) about 120 × X. Start with a short, small test to measure X, then decide.

**Audience on Meta for every scenario:** Morocco, ages 23+, interests in psychology, psychotherapy and mental health professions. Cap frequency at about 2 a week, because the audience is small. Target by professional interest only, never by health condition.

## 3. Where Muse fits

[muse.ai](https://muse.ai) is **Meta's AI agent ("Muse")**. It is not a testing tool itself.
- **What it can do:** connect to a Meta ad account and Instagram, summarise ad performance, draft caption variants and plan content. It asks for approval before acting.
- **What it doesn't do:** its site doesn't mention A/B testing.
- **Where it works:** its site lists availability in the US, Canada, the UK, Singapore, Japan and Mexico only, not Morocco.

So the tests run in Meta Ads Manager either way. If Muse becomes available to you, use it to:
- get a daily summary per variant ("compare cost per lead of the four ads in this A/B test");
- draft new hook variants for round 2 (check every figure against the guardrails in section 6 before using it).

Until then, export the A/B test results from Ads Manager (CSV) and I can analyse them and write up the decision.

## 4. Tracking: every variant gets its own link

```
https://upsy.ma/campaigns/lsspm?utm_source=meta&utm_medium=paid&utm_campaign=adhesion-lsspm&utm_content=<round>-<variant>-<format>-<lang>
e.g.  utm_content=r1-d2chiffre-image-fr
```

- The page already stores these tags with each lead (in the CRM's `first_touch`).
- This branch also adds them to the `campaign_lead` event sent to Google Tag Manager (GTM), so GA4, PostHog and the Meta pixel can split leads by creative.
- Use `utm_medium=organic` for unpaid posts.

## 5. When to call a winner

- Read nothing in the first 3 days (delivery is still settling).
- Call a winner when one variant has at least about **30 leads** and its cost per lead is clearly lower than the others (Meta's A/B test reports a confidence level; aim for 80% or more). Below 30 leads per variant, the differences are mostly noise.
- If no variant reaches that within 14 days, decide on CTR and landing conversion rate together, and say so in the round's notes as a weak result.
- Write each result down (round, dates, spend, leads, cost per lead, CTR, decision) in a row of `results.csv`, so later rounds build on facts.

## 6. Guardrails for every variant

- Membership is voluntary; never imply it's required to practise or to be on U.Psy.
- Only the published figures: dues of 300–900 MAD, 3 months without commission, then 15% less (20→17%, 12→10.2%, 8→6.8%), 0% for 3 months for new U.Psy psychologists.
- No clinical claims, no patient data, no testimonials, no invented results. In D4, the profile is labelled as a sample.
- Meta's rules for health-related ads: target by professional interest, never by health condition; don't name a condition in the ad copy itself.
