"""Build the 4-week posting calendar (CALENDAR.md + calendar.csv).

    python3 campaign/creatives/tools/make-calendar.py [YYYY-MM-DD]

The date is day 1 (default 2026-12-09). Each slot is an offset in days from
day 1, so moving the start date shifts the whole plan. Times are Morocco time.
"""

import csv
import datetime as dt
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
START = dt.date.fromisoformat(sys.argv[1] if len(sys.argv) > 1 else "2026-12-09")
LSSPM = "https://upsy.ma/campaigns/lsspm"
JOIN = "https://upsy.ma/campaigns/join-specialist"

WEEKS = {
    1: "The standard (launch)",
    2: "Benefits and numbers",
    3: "The journey",
    4: "Questions and reminder",
}

# (day offset, time, network, format, piece, files, text, link)
# network "IG+FB": FR version at the time shown, AR version 2 hours later.
# network "LinkedIn": FR; the EN version is optional.
# network "IG story": FR and AR stories the same day (separate frames).
SLOTS = [
    # Week 1
    (0, "09:00", "LinkedIn", "Document", "L1 · Manifeste (doc A)",
     "linkedin/A-manifeste-fr.pdf", "carousels/CAPTIONS.md › A › LinkedIn", LSSPM),
    (0, "19:00", "IG+FB", "Carousel", "A · Manifeste",
     "carousels/A-manifeste/", "carousels/CAPTIONS.md › A", LSSPM),
    (0, "19:30", "IG story", "Story", "S1 · Lancement",
     "stories/S1-lancement/", "Link sticker", LSSPM),
    (2, "09:00", "LinkedIn", "Text", "L2 · Founder's voice (rewrite first)",
     "", "linkedin/LINKEDIN.md › L2", LSSPM),
    (2, "19:30", "IG story", "Story", "S3 · Badge",
     "stories/S3-badge/", "Link sticker", LSSPM),
    (3, "19:00", "IG+FB", "Reel", "R1 · L'adhésion en 20 secondes",
     "reels/R1-adhesion-20s/", "reels/REELS.md › Captions › R1", LSSPM),
    (5, "09:00", "LinkedIn", "Text", "L3 · Un dossier, deux validations",
     "", "linkedin/LINKEDIN.md › L3", LSSPM),
    (5, "19:30", "IG story", "Story", "S4 · Question box (open all week)",
     "stories/S4-question/", "Question sticker", ""),
    # Week 2
    (7, "09:00", "LinkedIn", "Text", "B · Avantages (text post)",
     "", "carousels/CAPTIONS.md › B › LinkedIn", LSSPM),
    (7, "19:00", "IG+FB", "Carousel", "B · Avantages",
     "carousels/B-avantages/", "carousels/CAPTIONS.md › B", LSSPM),
    (7, "19:30", "IG story", "Story", "S2 · Cotisation",
     "stories/S2-cotisation/", "Link sticker", LSSPM),
    (8, "09:00", "LinkedIn", "Document", "L4 · Le calcul (doc C)",
     "linkedin/C-le-calcul-fr.pdf", "carousels/CAPTIONS.md › C › LinkedIn", LSSPM),
    (8, "19:30", "IG story", "Story", "S5 · Validité 2027",
     "stories/S5-validite-2027/", "Link sticker", LSSPM),
    (10, "19:00", "IG+FB", "Reel", "R2 · 17 % au lieu de 20 %",
     "reels/R2-le-calcul/", "reels/REELS.md › Captions › R2", LSSPM),
    (12, "09:00", "LinkedIn", "Text", "E · Nouveau sur U.Psy (text post)",
     "", "carousels/CAPTIONS.md › E › LinkedIn", JOIN),
    (12, "19:00", "IG+FB", "Carousel", "C · Le calcul",
     "carousels/C-le-calcul/", "carousels/CAPTIONS.md › C", LSSPM),
    (12, "19:30", "IG story", "Story", "S5 · Validité 2027 (last push before year end)",
     "stories/S5-validite-2027/", "Link sticker", LSSPM),
    (13, "19:30", "IG story", "Story", "Answers to S4 questions (make in-app)",
     "", "No personal or clinical details", LSSPM),
    # Week 3 (year-end week: lighter)
    (14, "09:00", "LinkedIn", "Text", "D · Le parcours (text post)",
     "", "carousels/CAPTIONS.md › D › LinkedIn", LSSPM),
    (14, "19:00", "IG+FB", "Carousel", "D · Le parcours",
     "carousels/D-parcours/", "carousels/CAPTIONS.md › D", LSSPM),
    (17, "19:00", "IG+FB", "Reel", "R3 · Votre dossier, étape par étape",
     "reels/R3-parcours/", "reels/REELS.md › Captions › R3", LSSPM),
    (17, "19:30", "IG story", "Story", "S3 · Badge (repeat)",
     "stories/S3-badge/", "Link sticker", LSSPM),
    (19, "19:00", "IG+FB", "Carousel", "E · Nouveau sur U.Psy",
     "carousels/E-nouveau-upsy/", "carousels/CAPTIONS.md › E", JOIN),
    # Week 4 (1 January is a public holiday: nothing on 31 Dec / 1 Jan)
    (21, "19:30", "IG story", "Story", "S4 · Question box (second round)",
     "stories/S4-question/", "Question sticker", ""),
    (26, "09:00", "LinkedIn", "Text + poll", "L5 · Questions fréquentes + sondage",
     "", "linkedin/LINKEDIN.md › L5", LSSPM),
    (26, "19:00", "IG+FB", "Text post (FB) / story answers (IG)", "FAQ: adapt L5",
     "", "linkedin/LINKEDIN.md › L5", LSSPM),
    (27, "19:30", "IG story", "Story", "S1 + S2 · Reminder",
     "stories/S1-lancement/ + stories/S2-cotisation/", "Link sticker", LSSPM),
]

SOURCE = {"LinkedIn": "linkedin", "IG+FB": "instagram", "IG story": "instagram"}


def utm(link, network, piece):
    if not link:
        return ""
    content = piece.split(" ")[0].lower()
    return (
        f"{link}?utm_source={SOURCE[network]}&utm_medium=social"
        f"&utm_campaign=adhesion-lsspm&utm_content={content}"
    )


rows = []
for off, time, net, fmt, piece, files, text, link in sorted(SLOTS, key=lambda s: (s[0], s[1])):
    day = START + dt.timedelta(days=off)
    rows.append(
        {
            "week": off // 7 + 1,
            "date": day.isoformat(),
            "day": day.strftime("%a"),
            "time": time,
            "network": net,
            "format": fmt,
            "piece": piece,
            "files": files,
            "text": text,
            "link": utm(link, net, piece),
        }
    )

with open(ROOT / "calendar.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]))
    w.writeheader()
    w.writerows(rows)

end = START + dt.timedelta(days=27)
md = [
    "# Posting calendar: LSSPM × U.Psy membership campaign",
    "",
    f"**{START:%A %d %B %Y} → {end:%A %d %B %Y}** · Morocco time · generated by "
    "`tools/make-calendar.py` (re-run it with another start date to shift everything).",
    "",
    "**How to read it**",
    "- **IG+FB**: post the FR version at the time shown, the AR version of the same piece "
    "2 hours later (separate post). Cross-post Instagram to Facebook.",
    "- **LinkedIn**: FR. Use the EN version instead if your LinkedIn audience is mostly "
    "international.",
    "- **IG story**: FR and AR frames the same day.",
    "- The times are starting points, not data: adjust once you see your own insights.",
    "- `calendar.csv` has the same plan with a tagged link (UTM) per slot. Instagram "
    "captions can't hold links: put the link in bio and on story link stickers.",
    "",
    "| Week | Date | Time | Network | Format | Piece | Text | Link |",
    "|---|---|---|---|---|---|---|---|",
]
for r in rows:
    link = "join-specialist" if "join-specialist" in r["link"] else ("lsspm" if r["link"] else "—")
    md.append(
        f"| {r['week']} · {WEEKS[r['week']]} | {r['day']} {r['date'][5:]} | {r['time']} | "
        f"{r['network']} | {r['format']} | {r['piece']} | {r['text']} | {link} |"
    )
md += [
    "",
    "**Volume:** "
    + ", ".join(
        f"{sum(r['network'] == n for r in rows)} {label}"
        for n, label in [
            ("IG+FB", "Instagram/Facebook posts"),
            ("IG story", "story days"),
            ("LinkedIn", "LinkedIn posts"),
        ]
    )
    + ".",
    "",
    "**Before each post:** re-read the caption in its language, check that the link "
    "works, and keep the \"membership is voluntary\" line wherever it appears.",
    "",
]
(ROOT / "CALENDAR.md").write_text("\n".join(md), encoding="utf-8")
print(f"{len(rows)} slots, {START} → {end}")
