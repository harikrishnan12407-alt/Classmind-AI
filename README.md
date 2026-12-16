# ClassMind AI

**One Lecture. Complete Learning.**

A responsive React + TypeScript learning workspace with a liquid-glass inspired interface.

## Features included

- Responsive dashboard and navigation
- Tamil + English language preference
- Browser microphone recording (start/stop, preview)
- Lecture library and editable transcript workspace
- AI Notes, Question Studio, Smart Revision and AI Tutor interfaces
- Supabase email authentication integration
- Supabase Storage upload integration for recorded audio
- Server-side AI function client
- Light/dark appearance toggle
- Download generated text as a local text file

## Important integration status

The frontend is a working project scaffold. AI generation requires a deployed Supabase Edge Function named `classmind-ai` and a configured speech/LLM provider. Transcription workflow, PDF generation, durable lecture metadata synchronization, OAuth provider setup and revision/quiz persistence must be completed/configured before production use. The UI does not fabricate AI results: it displays a configuration or request error when the backend is unavailable.

## Requirements

- Node.js 20+
- npm
- Supabase project (for authentication, storage and AI features)

## Run locally

```bash
npm install
cp .env.example .env
```

Fill `.env` with your Supabase project URL, publishable/anon key and Edge Functions URL.

```bash
npm run dev
```

Open the local URL printed by Vite.

## Build

```bash
npm run build
npm run preview
```

## Supabase setup

1. Create a Supabase project.
2. Enable Email authentication. Configure Google OAuth separately if required.
3. Create a **private** storage bucket named `lecture-audio`.
4. Create a `lectures` table with at least:
   - `id uuid primary key`
   - `user_id uuid references auth.users not null default auth.uid()`
   - `title text not null`
   - `subject text`
   - `audio_path text`
   - `duration_seconds integer`
   - `status text`
   - `created_at timestamptz default now()`
5. Enable RLS and add owner-only SELECT/INSERT/UPDATE/DELETE policies using `auth.uid() = user_id`.
6. Add matching storage policies restricting objects to the authenticated user's folder. The app currently uploads to `{lecture-uuid}/...`; adapt the policy or upload path so the first path segment is the authenticated user ID, for example `{user-id}/{lecture-uuid}/...`, before production.
7. Deploy an Edge Function named `classmind-ai`. It must validate the user's JWT, validate the requested action, enforce quotas, call your chosen AI provider using a server-side secret, and return JSON such as `{ "output": "..." }`.
8. Configure the AI provider key as a Supabase secret. Never put service-role keys or AI provider keys in Vite variables.

## Deploy to GitHub and Vercel

1. Create a GitHub repository.
2. Upload this project (do not upload `.env`).
3. In Vercel, import the repository.
4. Set build command `npm run build` and output directory `dist`.
5. Add the three `VITE_` environment variables from `.env.example`.
6. Deploy and test sign-in, microphone permission, uploads and Edge Function responses on the production domain.

## Browser recording notes

Microphone access requires HTTPS (or localhost). Keep the tab open while recording. Browser support and maximum recording duration vary. Get permission from the lecturer and participants before recording classroom audio.

## Security checklist before launch

- [ ] Enable RLS for every user-owned table.
- [ ] Restrict storage access to each user's own folder.
- [ ] Verify Edge Function JWT validation.
- [ ] Keep AI provider secrets server-side.
- [ ] Add upload size/type limits and usage quotas.
- [ ] Add deletion/export controls for user data.
- [ ] Test on mobile Safari/Chrome and desktop browsers.
- [ ] Configure privacy policy and terms before public release.
