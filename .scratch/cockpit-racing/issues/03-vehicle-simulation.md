# סימולציית רכב (פונקציות טהורות)

Status: resolved
Blocked by: 01
User stories: 11, 14, 15, 16, 17

מודל קינמטי: קלט (מצב+מקשים) ← מצב חדש. החלקה בשלג בכניסה מהירה, בלם יד, האטה בשלג עמוק מחוץ לכביש, הדיפה רכה מגדרות, תיבת הילוכים אוטומטית עם RPM, מהירות מרבית ~220 קמ"ש. 3 פרופילי רכב (מהיר/מאוזן/יציב).

## Visual style
ראו "Visual Style" ב-`../spec.md` (סגנון תמונת ההשראה: קוקפיט כהה עם הדגשות כתומות, שקיעה, שלג ואורנים).

## Acceptance criteria
- [x] בדיקות יחידה דטרמיניסטיות לכל התנהגות
- [x] RPM עולה ונופל בהחלפת הילוך
- [x] ערכי כוונון מרוכזים בקובץ אחד

## Comments

Implemented pure simulation in `src/lib/vehicle/sim.ts` (`stepVehicle`, surface derived from the track via `surfaceFromTrack`), all tuning and the three profiles (fast/balanced/stable) in `src/lib/vehicle/config.ts`. 16 deterministic unit tests in `tests/vehicle.test.ts` cover slide, handbrake, deep snow, soft fence, gearbox and RPM drop on shift.
