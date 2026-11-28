# Setup, Testing & Deployment Guide (step by step)

Total time: about 60–90 minutes the first time. Do the steps **in order**.

---
## STEP 0 — Install the tools (skip anything you already have)
1. **Node.js (LTS version 20 or 22)** → https://nodejs.org → install → open a terminal and check: `node -v` and `npm -v`.
2. **Git** → https://git-scm.com → install → check: `git --version`.
3. **VS Code** → https://code.visualstudio.com (optional but recommended).
4. **Postman** → https://www.postman.com/downloads (desktop app) and create a free account.
5. A **GitHub** account → https://github.com

---
## STEP 1 — Put the project on your computer
1. Unzip the project folder `campus-lost-found` somewhere easy (e.g. `Documents`).
2. Open the folder in VS Code (File → Open Folder) and open a terminal (Terminal → New Terminal).
3. Install the dependencies:
   ```bash
   npm install
   ```

---
## STEP 2 — Create the free cloud database (MongoDB Atlas)
1. Go to https://www.mongodb.com/cloud/atlas → **Sign up** (Google sign-in is fine).
2. Create a **free cluster** (the "M0 / Free" option). Any region near you (e.g. Mumbai) is fine.
3. **Create a database user** (Security → Database Access → Add New Database User):
   - Username e.g. `lostfound`, password: click *Autogenerate* and **copy it somewhere**. Use only letters/numbers (avoid `@ : / ?`).
   - Role: *Read and write to any database*.
4. **Allow network access** (Security → Network Access → Add IP Address → **Allow access from anywhere** `0.0.0.0/0` → Confirm). *(Needed so the hosted app on Render can connect.)*
5. **Get the connection string**: Database → your cluster → **Connect** → *Drivers* → copy the string. It looks like:
   `mongodb+srv://lostfound:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`
6. Replace `<password>` with your password **and add the database name `lostfound` before the `?`**:
   `mongodb+srv://lostfound:YourPassword@cluster0.abcde.mongodb.net/lostfound?retryWrites=true&w=majority`

---
## STEP 3 — Configure the project
1. In the project folder, copy `.env.example` to a new file named `.env`
   (Mac/Linux: `cp .env.example .env` · Windows PowerShell: `copy .env.example .env`).
2. Open `.env` and set:
   - `MONGODB_URI=` the string from Step 2.6
   - `JWT_SECRET=` a long random value. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` — the admin login you want (keep it somewhere safe).
3. **Never upload `.env` to GitHub** (it is already in `.gitignore`).

---
## STEP 4 — Load sample data and run the app
```bash
npm run seed     # creates admin + 3 students + 13 items + 2 claims
npm start        # server on http://localhost:5000
```
Open http://localhost:5000. Log in as a student (`aarav@sai.edu` / `Student@123`) and as admin (your `.env` values).
Quick check list: browse items · search "laptop" · register a new user · report an item (type "Black Laptop Bag" in *Bags / Main Library* to see the duplicate alert) · claim an item with a second account · approve it from the owner's dashboard · view the admin charts.

If the server says `Startup failed ... ECONNREFUSED / bad auth`: re-check the password, the database name, and Step 2.4.

---
## STEP 5 — Postman API testing (required evidence)
1. Postman → **Import** → select both files in the `postman/` folder:
   - `Campus_LostFound.postman_collection.json`
   - `Campus_LostFound.local.postman_environment.json`
2. Top-right environment dropdown → choose **Campus Lost & Found - Local**. Click the eye icon and make sure `adminEmail` / `adminPassword` match your `.env`.
3. Keep `npm start` running. Right-click the collection → **Run collection** → leave the order as is → **Run**.
4. You should see all 38 tests green. **Take screenshots** of the Runner summary and a few individual requests (response + Tests tab). Export the run results (Runner → *Export Results*) and save the collection JSON → this is your *Postman evidence*.
5. If a test fails: read the failing assertion, fix the cause (usually: forgot `npm run seed`, wrong admin credentials in the environment, or the server is not running), and re-run. Re-running is safe (each run registers fresh users).
6. Repeat the run once with `baseUrl` changed to your deployed URL (Step 7) and take another screenshot.

---
## STEP 6 — Put the code on GitHub
```bash
git init
git add .
git commit -m "Campus Lost and Found Portal - initial version"
```
1. On github.com → **New repository** → name `campus-lost-found` → keep it **Public** (or add your instructor) → do **not** add a README/gitignore → Create.
2. Copy the two commands GitHub shows under "push an existing repository", e.g.:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<your-username>/campus-lost-found.git
   git push -u origin main
   ```
3. Check on GitHub that `.env` is **not** visible. Edit `README.md`: add your name/roll number and links.
4. Make several meaningful commits as you finish small things (e.g. after editing README, after adding screenshots) — the instructor can see your history.

---
## STEP 7 — Deploy on Render (free)
1. https://render.com → sign up with GitHub (no credit card needed for the free web service).
2. **New → Web Service** → connect your `campus-lost-found` repository.
3. Settings: **Runtime/Language:** Node · **Build Command:** `npm install` · **Start Command:** `npm start` · **Instance type:** Free.
4. **Environment variables** (Add): `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (same values as your `.env`), and `NODE_VERSION` = `20`.
5. Click **Create Web Service**. Wait for "Your service is live". Your URL looks like `https://campus-lost-found-xxxx.onrender.com`.
6. The sample data is already in Atlas (you seeded it in Step 4 with the same database), so the live site will show it. (Render's free plan has no shell, so always seed from your own computer.)
7. Open the URL, test login / report / claim. Update the README with the URL and push.
8. **Free-plan behaviour:** the app sleeps after 15 minutes of no traffic and takes about a minute to wake. **Open the site 2–3 minutes before your demo/viva** so it is awake.

---
## STEP 8 — Prepare the final submission (Google Classroom)
- [ ] GitHub repository link (README has name, live URL, features)
- [ ] Deployed application URL (tested, loads data)
- [ ] Project report PDF — open `Campus_LostFound_Project_Report.docx`, fill the highlighted yellow fields (name, roll no., faculty), insert your screenshots (each figure has a placeholder), fill test results from your Postman run, update page numbers in the table of contents (right-click → Update field), export **PDF**
- [ ] Postman evidence (screenshots + exported collection/run results)
- [ ] Be ready for the demo + viva — read `docs/VIVA_NOTES.md`

## Troubleshooting
| Problem | Fix |
|---|---|
| `npm install` fails | Check Node version (`node -v` ≥ 18); delete `node_modules` and retry |
| "MONGODB_URI is not set" | `.env` must be in the project root and named exactly `.env` |
| "bad auth" / "authentication failed" | Wrong Atlas password or special characters in it — create a new DB user with a simple password |
| Connection timeout | Atlas → Network Access must contain `0.0.0.0/0` |
| Render deploy succeeds but site errors | Render → Logs; usually a missing environment variable |
| Postman 401 on admin tests | Environment `adminEmail`/`adminPassword` differ from the seeded admin; re-run `npm run seed:reset` |
| Site slow on first open | Render free plan waking up (~1 min) |
