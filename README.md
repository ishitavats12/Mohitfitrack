# MOHITFITRACK

Fitness coaching web app for trainer Mohit. Manual-payment model (no online payment gateway) — clients request a plan, the trainer confirms payment manually (UPI/cash/WhatsApp), then activates their account.

## Run locally
```
npm start
```
Visit http://localhost:10000

On first run, if `TRAINER_PASSWORD` isn't set, a random password is printed once in the terminal — save it. Trainer login mobile is `9915883984`.

## Environment variables
See `.env.example`. On Render, set these under your service's **Environment** tab (not as a file).

## Deploying on Render
1. Push this repo to GitHub (this `public/` folder must stay intact — it holds the actual website files).
2. Render → New → Web Service → connect this repo.
3. Runtime: Node. Build command: `npm install`. Start command: `node server.js`.
4. Add a **Disk** mounted at `/data` (requires a paid instance type) so your database persists across restarts.
5. Environment variables: `DATA_DIR=/data`, `TRAINER_PASSWORD=<your choice>`, `COOKIE_SECURE=1`.
6. Deploy. Your app is live at the `.onrender.com` URL Render gives you.

## Notes / current scope
This build covers: landing page, plans, subscription requests with WhatsApp notify (manual link, or automatic if `WA_TOKEN`/`WA_PHONE_ID` are set), trainer request/status/activation flow, client + trainer login, BMI calculator (public + client), workout/diet template assignment, today's workout/diet view, weight logging with BMI history, and a basic installable PWA shell.

Not yet included (can be added incrementally): full exercise/food library editors, progress photos, weekly check-ins, in-app chat, push notifications, appointment scheduling. The database schema and route structure are built to extend into these without a rewrite.
