# Campus Lost & Found Portal

A responsive, database-driven full-stack web application where students can report lost or found items, search and filter listings, submit claims, and track recovery requests. Built for **Web Technology and Internet Programming – Individual Project (Sai University, 2026–27)**.

- **Live Website (Netlify):** https://campus-lost-found-saiu.netlify.app
- **Backend API (Render):** https://campus-lost-found-saiu.onrender.com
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

## Architecture & Deployment

- **Frontend:** Static HTML5, CSS3, and ES6+ modules hosted on Netlify (`https://campus-lost-found-saiu.netlify.app`), with `/api/*` requests proxied to Render via `netlify.toml`.
- **Backend & Database:** Node.js, Express.js, and Mongoose connected to MongoDB Atlas, hosted on Render (`https://campus-lost-found-saiu.onrender.com`).
- **API Testing:** 38 automated Postman/Newman requests with 63 assertions passing with 0 failures.
