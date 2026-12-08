# יריבי AI

Status: resolved
Blocked by: 06, 03
User stories: 24, 25, 26, 27

3–5 מכוניות AI עוקבות אחרי קו המסלול עם סטייה אקראית, שלוש רמות קושי, אורות בלימה אדומים זוהרים, דחיפה קלה בינן לבין השחקן.

## Visual style
ראו "Visual Style" ב-`../spec.md` (סגנון תמונת ההשראה: קוקפיט כהה עם הדגשות כתומות, שקיעה, שלג ואורנים).

## Acceptance criteria
- [x] בדיקות יחידה ל-AI (קו, קצב לפי קושי)
- [x] אורות בלימה אדומים כמו בתמונה
- [x] מגע גורם לדחיפה קלה בלבד

## Comments
- Added `src/lib/ai/driver.ts` (pure AI: centerline following, seeded random lateral wander, per-difficulty pace and corner speed) and `src/lib/vehicle/contact.ts` (light two-circle contact shove with capped nudge), plus `src/game/aiCar.ts` (dark car, glowing red brake lights that brighten when braking).
- `useDrive` runs 4 AI cars (medium difficulty for now; the difficulty picker belongs to a later ticket), extends `cars` and the ranking (place x/5), and shows AI on the minimap.
- Tests: `tests/ai.test.ts` (line following, pace per difficulty, wander, braking, contact) and an e2e check that AI drive after GO.
