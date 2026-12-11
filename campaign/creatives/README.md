# LSSPM × U.Psy membership campaign: creatives

- `STRATEGY.md`: content strategy (pillars, mix, clusters, positioning).
- `directions/`: the four test directions (D1 Le Sceau, D2 Le Chiffre, D3 Le Fil, D4 Le Profil) as full sets in FR/AR/EN: `directions/<d>/<lang>/carousel-1..5.png` (1080×1350), `story-hook.png` and `story-cta.png` (1080×1920), `reel.mp4` (1080×1920, 14 s). Copy in `directions/content.json`, ad copy in `directions/COPY.md`, layouts in `directions/engine.html`; re-render with `node campaign/creatives/tools/render-directions.mjs [d1 …] [--no-reels]` (same NODE_PATH as below). `directions/directions.html` and `d*-cover/story.png` are the first sketches.
- `TESTING.md`: A/B testing plan (rounds, setup, tracking links, decision rule).
- `CALENDAR.md`, `calendar.csv`: 4-week posting plan from 9 Dec 2026, with tagged links. Regenerate with `python3 campaign/creatives/tools/make-calendar.py YYYY-MM-DD`.
- `carousels/specs.json`: slide text for each carousel and language, in the Campaign desk studio format (`src/lib/campaign/studio.ts`), so the team can reproduce or tweak them in /campaign-desk.
- `carousels/<id>/<fr|ar|en>/slide-N.png`: exports at 1080×1350, ready to post.
- `carousels/CAPTIONS.md`: Instagram/Facebook and LinkedIn captions plus hashtags.
- `carousels/_contact-sheets/`: one overview image per carousel (rows: FR, AR, EN).
- `reels/specs.json`, `reels/<id>/<id>-<lang>.mp4`: reels at 1080×1920, silent H.264.
- `reels/REELS.md`: scenes, optional voice-over (FR/AR/EN) and reel captions.
- `reels/_contact-sheets/reels-scenes.png`: one frame per scene (rows: R1 FR/AR/EN, R2…, R3…).
- `stories/specs.json`, `stories/<id>/<id>-<lang>.png`: 4 static stories at 1080×1920; `stories/STORIES.md` for stickers.
- `linkedin/LINKEDIN.md`: 5 LinkedIn posts (FR/AR/EN); `linkedin/*.pdf`: document carousels A and C.
- `tools/render.mjs`: re-renders the carousels (PNG), stories (PNG) or reels (MP4) from the specs with the studio renderer.

Status: carousels A Manifesto, B Benefits, C The maths, D The journey, E New on U.Psy; reels R1, R2, R3; stories S1–S4; LinkedIn L1–L5. Nothing has been posted; the owner reviews and publishes.

## Re-render

```sh
npm i --prefix /tmp/render esbuild @fontsource/amiri@5 @fontsource/fraunces@5 @fontsource/manrope@5
NODE_PATH=/tmp/render/node_modules:$(npm root -g) node campaign/creatives/tools/render.mjs carousels [A-manifeste ...]
node campaign/creatives/tools/render.mjs stories [S1-lancement ...]
node campaign/creatives/tools/render.mjs reels [R1-adhesion-20s ...]   # real time, needs ffmpeg
```
Playwright with Chromium must be resolvable (it is preinstalled in cloud sessions).

Stories and reels keep a safe margin at the top (200 px) and bottom (260 px) for Instagram's interface; this is built into `src/lib/campaign/studio.ts` for every tall format, so the Campaign desk exports get it too.
