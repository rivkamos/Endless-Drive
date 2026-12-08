# אווירה ותחושת מהירות

Status: resolved
Blocked by: 05
User stories: 43, 44, 45

מגבים זזים על השמשה, חלקיקי שלג בהתאם למהירות, טשטוש תנועה בקצוות, רעידות קלות במהירות גבוהה, שיקוף שקיעה וערפל כמו בתמונה.

## Visual style
ראו "Visual Style" ב-`../spec.md` (סגנון תמונת ההשראה: קוקפיט כהה עם הדגשות כתומות, שקיעה, שלג ואורנים).

## Acceptance criteria
- [ ] מגבים נראים על השמשה
- [ ] עוצמת האפקטים עולה עם המהירות
- [ ] ההשוואה לתמונת ההשראה מראה סגנון דומה

## Comments
Implemented in `src/game/effects.ts` (wipers on the windshield, speed-stretched snow streaks, masked radial edge blur and warm sunset sheen overlay, light camera shake) with pure helpers in `src/lib/effects/speedFx.ts` (unit-tested in `tests/speedfx.test.ts`). All speed-driven effects scale via `speedIntensity`. Sunset reflection and fog already existed in the scenery. E2E checks the intensity rises with speed. `next build` was not run because a dev server was using the same `.next` directory.
