# מסלול סגור מ-Spline וסביבת הרים מושלגים

Status: resolved
Blocked by: 01
User stories: 18, 19, 20

מודול מסלול: עקומת Spline סגורה (~2.5 ק"מ, עליות/ירידות/פניות) שממנה נגזרים כביש, גדרות, שלג ועצים; קווי ביניים ומרחק לאורך המסלול. רינדור: אורנים, סלעים, גדרות, הרים רחוקים, שמיים בשקיעה עם שמש כתומה וערפל.

## Visual style
ראו "Visual Style" ב-`../spec.md` (סגנון תמונת ההשראה: קוקפיט כהה עם הדגשות כתומות, שקיעה, שלג ואורנים).

## Acceptance criteria
- [x] מסלול סגור, זמן הקפה צפוי 60–90 שניות
- [x] פונקציות טהורות: נקודה על המסלול לפי מרחק, מרחק מהקו, בדיקת על/מחוץ לכביש (עם בדיקות יחידה)
- [x] סצנה דומה לתמונה: אור כתום נמוך, אורנים כהים, שלג על המדרונות

## Comments

Implemented. `src/lib/track/track.ts` builds a closed Catmull-Rom track (~2.5 km, elevation changes, 8 checkpoints) with pure functions `pointAtDistance`, `projectOnTrack` (distance along track plus signed lateral offset), `distanceFromCenterline`, `isOnRoad`, `checkpointIndexAt`, and an estimated lap time (~73 s at 34 m/s average); tuning lives in `TRACK_CONFIG`. `src/game/scenery.ts` builds the Three.js scene (sunset sky, low orange sun, fog, snowy terrain, wet road, fences, instanced pines and rocks, snowy mountains). A preview is available at `/track`. Unit tests in `tests/track.test.ts` and `tests/scenery.test.ts`; vitest now resolves the `@` alias. There is no lint script in the repo. Visual match was not checked in a real browser.
