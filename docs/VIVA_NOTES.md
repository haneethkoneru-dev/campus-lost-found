# Viva & Demo Notes (read before the evaluation)

## 30-second summary
"My project is a MERN-style (without React) lost-and-found portal. The frontend is plain HTML/CSS/JS ES modules that call a REST API built with Express. Data is stored in MongoDB Atlas using Mongoose. Users authenticate with JWT; an admin role manages everything. My custom feature is duplicate-item alerts: when someone reports an item, the server compares it with open listings in the same category using title similarity, location and date, and suggests possible duplicates or matches."

## Request flow (be able to draw this)
Browser (HTML/JS) → `fetch('/api/...')` with `Authorization: Bearer <JWT>` → Express middleware (helmet → cors → JSON parser → sanitize → rate limit) → route → `authenticate` (verifies JWT, loads user) → `requireAdmin`/ownership check → validation → Mongoose model → MongoDB → JSON response → JS builds DOM with `el()`.

## Where things are
| Question | Answer / file |
|---|---|
| How is a password stored? | bcrypt hash, 10 salt rounds — `src/routes/auth.js` |
| How does login persist? | JWT in `localStorage`, sent in the Authorization header — `public/js/api.js` |
| How do you stop a normal user using admin APIs? | `requireAdmin` middleware — `src/middleware/auth.js` |
| How do you stop user A editing user B's listing? | `canManage()` ownership check — `src/middleware/auth.js`, `routes/items.js` |
| How is search implemented? | Escaped, case-insensitive regex per keyword over title/description/category/location — `routes/items.js` |
| What does approving a claim do? | Claim → approved, item → resolved, other pending claims → rejected — `routes/claims.js` |
| Duplicate alert algorithm? | Token overlap (Jaccard + overlap coefficient) on titles + same location + dates within 14 days — `src/utils/matcher.js` |
| How are images stored? | Resized to ≤900px JPEG in the browser (canvas), sent as base64, stored as Buffer in MongoDB, streamed via `/api/items/:id/image` |
| XSS protection? | UI built with `createElement/textContent`, never `innerHTML`; Helmet CSP |
| NoSQL injection protection? | `sanitize.js` strips `$`/`.` keys; all inputs type-checked; enums validated |
| Prevent two claims by same user? | Unique compound index `{item, claimant}` + check in route (409) |
| What is middleware? | Function `(req,res,next)` that runs before the route handler |
| Sync vs async? | All DB/network calls use `async/await` (Promises) |
| Why `status 401` vs `403`? | 401 = not logged in / bad token; 403 = logged in but not allowed |

## Likely "small modification" tasks (practise one or two!)
1. **Add a new category** → add the string to `CATEGORIES` in `src/config/constants.js` (+ an emoji in `public/js/ui.js`). Dropdowns update automatically.
2. **Add a new campus location** → `LOCATIONS` in the same file.
3. **Change the 14-day window of the matcher** → `14 * 86400000` in `src/utils/matcher.js`.
4. **Change items per page** → `limit` in `public/js/items.js` (`params.set('limit', 12)`).
5. **Change password rules** → `validateRegister` in `src/utils/validate.js` and `register.js`.
6. **Add a field (e.g. "contact phone") to items** → `models/Item.js`, `validate.js`, `serialize.js`, form in `report.html` + `report.js`, display in `item.js`.
7. **Change colours** → CSS variables at the top of `public/css/style.css`.

## Demo script (≈5 minutes)
1. Home page → search "wallet" → filters/sort on Browse.
2. Register a new user → report a *lost* "Black Laptop Bag" at Main Library → **show the duplicate alert**.
3. Log in as a second user → open the item → submit a claim.
4. Back as owner → Dashboard → *Claims on my items* → Approve → item becomes *resolved*.
5. Admin login → statistics/charts → change a listing status / delete a spam listing.
6. Show Postman Runner (all green) and GitHub commit history.
