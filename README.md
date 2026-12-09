# Ventiy

**Vent, release, heal.** Ventiy is an anonymous emotional wellbeing platform: people vent in moderated topic circles under a pseudonym, get gentle AI reflections, track their mood through colour, keep a private guided journal, and reach affordable therapy.

## What's in the app

| Page | Path | What it does |
| --- | --- | --- |
| Home | `/` | Landing page, mood preview, features, team |
| Venting | `/vent` | Shared feed of anonymous vents in 8 topic circles, AI reflection on each post, reactions and replies, search and filters, crisis resources on risky posts |
| Colour journey | `/colours` | Daily aura card, colour points, 7 palettes that unlock and re-theme the app |
| AI insights | `/insights` | Names the emotion and intensity, spots thinking traps with kinder reframes, suggests a body reset and next step |
| Therapy and heal | `/heal` | Group sessions and one-on-one specialists (KES, USD, ZAR), booking requests, 4-7-8 breathing |
| Mood journal | `/journal` | Six guided templates, streak, private timeline, copy to clipboard |
| Your sanctuary | `/sanctuary` | Pseudonym, progress, your vents, sign up or sign in |

Also everywhere: crisis helplines (Kenya), "Release a thought" (never stored), and generated ambient soundscapes.

Therapist listings other than Joy Mwende are placeholders in `src/lib/constants.ts` until real therapists are onboarded.

## Stack

- **Frontend:** React 19, Vite, TypeScript, React Router
- **Accounts and data:** Firebase Authentication (email and Google, then a chosen Ventiy name) and Cloud Firestore
- **AI:** a Vercel serverless function (`api/insight.ts`) that calls Claude (`claude-opus-5-5`) with structured outputs. The API key stays on the server.
- **Hosting:** Vercel (static site plus `/api`)

Without Firebase settings the app runs in **demo mode**, keeping everything in the browser, so you can try it with no accounts. Without an Anthropic key, AI insights fall back to a simple on-device estimate.

## Run locally

```bash
npm install
npm run dev          # demo mode at http://localhost:5173
```

To use Firebase locally, copy `.env.example` to `.env.local` and fill in the `VITE_FIREBASE_*` values. To try the AI locally, use `npx vercel dev` with `ANTHROPIC_API_KEY` set.

## Go live

1. **Firebase** (free Spark plan is enough to start)
   - Create a project at console.firebase.google.com and add a Web app. Copy its config into the `VITE_FIREBASE_*` variables.
   - Authentication: enable **Email/Password** and **Google** (everyone signs in, then chooses a Ventiy name; only the name is shown). Add your domain (for example `ventiysolutions.org`) under Authorized domains.
   - Firestore: create a database, then deploy the rules: `npx firebase-tools deploy --only firestore:rules`.
   - Project settings > Service accounts > Generate new private key. Keep the JSON safe and never commit it.
2. **Anthropic:** create an API key at console.anthropic.com.
3. **Vercel:** import this repository. Framework preset: Vite. Add environment variables: the four `VITE_FIREBASE_*` values, `ANTHROPIC_API_KEY`, and `FIREBASE_SERVICE_ACCOUNT` (the service account JSON on one line, which makes the AI endpoint accept only signed-in Ventiy users). Deploy.
4. **Domain:** in Vercel > Domains add `ventiysolutions.org` and `www.ventiysolutions.org`, then set the DNS records Vercel shows at your registrar.
5. **Starter content and moderators** (optional):
   ```bash
   FIREBASE_SERVICE_ACCOUNT="$(cat service-account.json)" node scripts/seed.mjs                 # 4 example vents
   FIREBASE_SERVICE_ACCOUNT="$(cat service-account.json)" node scripts/seed.mjs --admin you@example.com   # moderator rights
   ```
   Moderators can remove any vent and read booking requests.

## Data model

- `vents/{id}`: pseudonymous post with circle, emotion, AI reflection, reaction counts and reply count. Public to read.
- `vents/{id}/replies/{id}`: pseudonymous replies.
- `users/{uid}`: private profile (pseudonym, points, theme, auras, reactions). `users/{uid}/journal/{id}`: private entries.
- `bookings/{id}`: session requests, visible to the requester and moderators.

Security rules are in `firestore.rules`.

## Before a public launch

- Add a privacy policy, terms and community guidelines, and link them in the footer.
- Connect payments (for example M-Pesa) for therapy bookings; today they are requests the team confirms by hand.
- Review crisis numbers with your clinical lead and add other countries as you expand.
