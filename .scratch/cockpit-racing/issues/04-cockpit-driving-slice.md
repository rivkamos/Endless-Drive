# נהיגה סולו בקוקפיט (פרוסה ראשונה)

Status: resolved
Blocked by: 02, 03
User stories: 4, 5, 6, 10, 11, 12, 13

מודל קוקפיט פרוצדורלי: הגה, ידיים בכפפות, לוח מחוונים עם מד מהירות ומד סיבובים חיים (ספרות דיגיטליות), מסך מרכזי, פתחי אוויר, עמודי A ושמשה. הגה וידיים מסתובבים לפי ההיגוי. מקשים: חיצים/WASD, רווח, R (החזרה לכביש), Esc (הפסקה/יציאה).

## Visual style
ראו "Visual Style" ב-`../spec.md` (סגנון תמונת ההשראה: קוקפיט כהה עם הדגשות כתומות, שקיעה, שלג ואורנים).

## Acceptance criteria
- [x] הקוקפיט נראה כמו בתמונה: הגה שחור, כפפות, מחוונים בתאורה כתומה, מסך מרכזי
- [x] ההגה והידיים מגיבים להיגוי
- [x] R מחזיר לכביש, Esc פותח תפריט הפסקה
- [x] בדיקת Playwright: מקש מזיז את הרכב

## Comments

Implemented: procedural cockpit (`src/game/cockpit.ts`: wheel, gloved hands, live canvas gauges, centre screen, vents, pillars), driving loop (`src/game/useDrive.ts`, route `/drive`, reached from "נגד המחשב"), pure key mapping and steering smoothing (`src/lib/vehicle/controls.ts`, unit-tested). R resets onto the centerline, Esc opens a pause menu (resume / exit). Playwright tests in `e2e/drive.spec.ts` (key accelerates the car, R and Esc). Note: the game exposes `data-speed` on the canvas host for tests.
