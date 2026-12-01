# Hamidi Stores – Udhaar (PWA)

## 1. Supabase (5 min)
1. Create a project at supabase.com.
2. SQL Editor → paste `supabase.sql` → Run.
3. Authentication → Users → **Add user** (email + password, tick "Auto confirm"). This is the owner's login.
4. Authentication → Sign In / Providers → turn OFF "Allow new users to sign up" so only the owner can log in.
5. Project Settings → API → copy **Project URL** and **anon public key** into `config.js`.

## 2. Vercel
- Easiest: push this folder to GitHub → vercel.com → New Project → import → Deploy (no build settings needed; Framework: Other).
- Or: `npm i -g vercel && vercel --prod` inside this folder.

## 3. Install on phone
Open the Vercel URL → Chrome menu → "Add to Home screen" (iPhone: Share → Add to Home Screen).

Change owner name / country code for WhatsApp in `config.js`.
