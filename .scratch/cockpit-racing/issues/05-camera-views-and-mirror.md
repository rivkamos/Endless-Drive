# מבטים, הסתכלות צד ומראה אחורית

Status: resolved
Blocked by: 04
User stories: 7, 8, 9

C מחליף בין קוקפיט / מכסה מנוע / מאחור. Q/E מסובבים את המבט בתוך הקוקפיט. מראה אחורית אמיתית כ-render target נוסף בעמדה כמו בתמונה (למעלה מימין).

## Visual style
ראו "Visual Style" ב-`../spec.md` (סגנון תמונת ההשראה: קוקפיט כהה עם הדגשות כתומות, שקיעה, שלג ואורנים).

## Acceptance criteria
- [x] שלושה מבטים
- [x] Q/E מסובבים ראש וחוזרים בשחרור
- [x] המראה מציגה את מה שמאחור בזמן אמת, בלי ירידה משמעותית ב-FPS

## Comments

Implemented: pure view logic (`src/lib/camera/views.ts`, unit-tested): C cycles cockpit / hood / chase, Q/E turn the head (smoothed, returns on release). Cockpit now lives in a car-following rig so the interior stays fixed while the camera turns. The mirror is a second rear-facing camera rendered to a small 384x96 target (every other frame, only in cockpit view) on the mirror glass at top right (`src/game/cockpit.ts`, `src/game/useDrive.ts`). Hood and chase views show a simple procedural car body (`src/game/carBody.ts`). Playwright tests added for C and Q/E (`data-view` and `data-look` on the game host).
