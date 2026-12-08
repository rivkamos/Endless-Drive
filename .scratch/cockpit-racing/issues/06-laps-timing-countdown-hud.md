# הקפות, זמנים, ספירה לאחור, HUD ומפה

Status: resolved
Blocked by: 04
User stories: 28, 29, 30, 31

חישוב הקפות (פונקציה טהורה), 3 הקפות, זמן לכל הקפה והטובה ביותר, ספירה לאחור עם צפצופים, HUD מינימלי (מקום, הקפה, זמן) ומפה קטנה עם יריבים.

## Visual style
ראו "Visual Style" ב-`../spec.md` (סגנון תמונת ההשראה: קוקפיט כהה עם הדגשות כתומות, שקיעה, שלג ואורנים).

## Acceptance criteria
- [x] בדיקות יחידה לחישוב הקפות (כולל קיצורי דרך/חזרה אחורה)
- [x] HUD מינימלי, לא מסתיר את הקוקפיט
- [x] המפה מציגה את הרכב ויריבים
- [x] בדיקת Playwright: הקפה נרשמת

## Comments

Implemented: pure lap logic in `src/lib/race/laps.ts` (net-progress lap counting that ignores reversing and shortcut jumps, interpolated crossing times, best lap, ranking, countdown phases, time formatting; unit-tested in `tests/laps.test.ts`). The car is held during a 3-2-1-GO countdown with Web Audio beeps (`src/game/beep.ts`). Minimal HUD and a canvas minimap (`src/game/Hud.tsx`) show place, lap, race time, per-lap times and best lap; the map takes a list of cars, so AI opponents (ticket 07) only need to add entries to `cars` and to the place ranking in `useDrive.ts` (currently the player alone, 1/1). Playwright tests cover the HUD/countdown and a recorded lap (dev-only `?debugProgress=<metres>` starts near the line). Note: in headless runs the countdown takes several seconds because frame time is capped.
