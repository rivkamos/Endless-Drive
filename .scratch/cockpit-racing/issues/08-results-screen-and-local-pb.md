# מסך תוצאות ושיא אישי מקומי

Status: resolved
Blocked by: 06, 07
User stories: 32, 33

בסיום המרוץ: סדר הגעה, זמנים לכל הקפה, הקפה מהירה ביותר. שיא אישי נשמר מקומית (localStorage) עד שיהיה שרת.

## Visual style
ראו "Visual Style" ב-`../spec.md` (סגנון תמונת ההשראה: קוקפיט כהה עם הדגשות כתומות, שקיעה, שלג ואורנים).

## Acceptance criteria
- [x] מסך תוצאות בסגנון התמונה
- [x] שיא אישי נשמר ומוצג
- [x] בדיקת Playwright: מרוץ שלם מסתיים בתוצאות

## Comments

Implemented: pure `src/lib/race/results.ts` (standings, localStorage personal best, unit-tested), `src/game/Results.tsx` results dialog (standings, lap times, fastest lap, PB with new-record flag), wired in `useDrive`. Added dev-only `?debugLaps=n` hook for e2e. Vitest, typecheck, build and the full Playwright suite pass.
