# Campus Lost & Found Portal

A responsive, database-driven full-stack web application where students can report lost or found items, search and filter listings, submit claims, and track recovery requests. Built for **Web Technology and Internet Programming – Individual Project (Sai University, 2026–27)**.

- **Live app:** https://campus-lost-found-saiu.onrender.com
- **GitHub:** https://github.com/haneethkoneru-dev/campus-lost-found
- **Author:** Haneeth Koneru (Roll No. 250200540, Section 3)

## Features

| Requirement | Implementation |
|---|---|
| Home page | Hero search, live stats, recently reported items (`public/index.html`) |
| Authentication | Register / login / logout, bcrypt-hashed passwords, JWT, protected routes |
| Lost & found reports | Form with name, category, description, campus location, date, optional photo (compressed in browser, stored in MongoDB) |
| Search & filters | Keyword + type + category + campus building + status, sorting, pagination |
| Claim management | Submit claim with proof → owner/admin approves or rejects → item auto-marked *resolved* |
| User dashboard | My listings (edit / resolve / delete), claims on my items (review), my claims (withdraw) |
| Admin dashboard | Statistics, charts, manage all listings / claims / users |
| **Custom feature** | **Duplicate-item alerts & smart match suggestions** (live on the report form) + date sorting + campus-building filter + admin charts |
| Sample data | 13 seeded items, 4 users, 2 claims (`npm run seed`) |

## Tech stack
HTML5 · CSS3 (responsive, mobile-first) · JavaScript ES6+ modules, Fetch API, async/await · Node.js · Express.js · MongoDB (Atlas) + Mongoose · JWT · bcryptjs · Helmet · express-rate-limit · Postman · Git/GitHub · Render.

## Project structure
```
server.js              Express app: middleware, routes, static files
src/config/            DB connection + shared constants (categories, locations)
src/models/            Mongoose schemas: User, Item, Claim
src/middleware/        authenticate / requireAdmin, central error handler
src/routes/            auth, items, claims, admin REST routes
src/utils/             validation, sanitising, serializers, duplicate matcher
src/seed.js            Sample data loader
public/                Frontend (HTML pages, css/style.css, js/ ES modules)
postman/               Postman collection (38 test cases) + environment
docs/                  Setup guide, viva notes
```

## Quick start (local)
```bash
npm install
cp .env.example .env        # then edit .env (MongoDB URI + JWT secret)
npm run seed                # loads sample data
npm start                   # http://localhost:5000
```
Full beginner-friendly steps (MongoDB Atlas, GitHub, Render deployment, Postman): see **docs/SETUP_GUIDE.md**.

### Demo accounts (created by the seed script)
| Role | Email | Password |
|---|---|---|
| Admin | `admin@saiuniversity.edu` | `Admin@12345` (or the values in your `.env`) |
| Student | `aarav@sai.edu` | `Student@123` |
| Student | `priya@sai.edu` | `Student@123` |

## REST API
Base URL: `/api`. Errors always return `{ "success": false, "message": "...", "errors": { field: msg } }`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Create account |
| POST | `/auth/login` | Public | Log in, returns JWT |
| GET | `/auth/me` | User | Current user |
| GET | `/items` | Public | List/search/filter/sort (`q,type,category,location,sort,status,page,limit`) |
| GET | `/items/:id` | Public | Item details |
| GET | `/items/:id/image` | Public | Item photo |
| GET | `/items/duplicates` | Public | Duplicate / match suggestions (custom feature) |
| GET | `/items/mine` | User | My listings |
| POST | `/items` | User | Create report |
| PUT | `/items/:id` | Owner/Admin | Update listing |
| PATCH | `/items/:id/status` | Owner/Admin | open / resolved / archived |
| DELETE | `/items/:id` | Owner/Admin | Delete listing + claims |
| POST | `/claims` | User | Submit claim |
| GET | `/claims/mine` · `/claims/received` | User | My claims · claims on my items |
| PATCH | `/claims/:id/status` | Owner/Admin | Approve / reject |
| DELETE | `/claims/:id` | Claimant | Withdraw pending claim |
| GET | `/admin/stats` · `/admin/items` · `/admin/claims` · `/admin/users` | Admin | Dashboard data |

## Security measures
Passwords hashed with bcrypt · JWT authentication · role-based authorization (user/admin) and ownership checks on the server · input validation on every endpoint · NoSQL-injection sanitising · regex escaping in search · Helmet security headers (CSP) · rate limiting · body size limit · unique index prevents duplicate claims · no secrets in the repository (`.env` is git-ignored) · all UI text inserted with `textContent` (XSS-safe).

## Testing
Import `postman/Campus_LostFound.postman_collection.json` and the environment file into Postman, run `npm run seed`, then run the collection with the Collection Runner (38 requests with automated assertions covering success cases, invalid input, retrieval/updates, claim submission and unauthorized access).

## AI-use disclosure
This project was developed with assistance from an AI assistant (Claude by Anthropic) for code generation, structuring and documentation. I reviewed, ran, tested and understand the submitted code, and can explain and modify it during the viva.
