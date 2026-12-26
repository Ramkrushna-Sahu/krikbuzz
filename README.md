# Krikbuzz Live

Real-time cricket match companion built with Next.js (App Router), Tailwind CSS, PWA support, a WebSocket/API backend, and Gemini-powered match Q&A.

- **Live App:** `https://krikbuzz-gamma-virid.vercel.app`
- **Backend / WS:** `https://krikbuzz-ws.onrender.com`

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Add environment vriables in .env

3. Run the development server:
   ```bash
   npm run dev
   ```
4. Build and verify production output:
   ```bash
   npm run build
   npm run start
   ```

## `.env.example`

```env
# Database
DATABASE_URL=replace-with-supabase-direct-url
DIRECT_URL=replace-with-supabase-direct-url

# Auth & Admin
JWT_SECRET=replace-with-a-strong-random-secret
ADMIN_GMAIL=replace-with-admin-email

# AI
GEMINI_API_KEY=replace-with-your-gemini-api-key

# Runtime & Realtime
NODE_ENV=development
NEXT_PUBLIC_WS_URL=wss://krikbuzz-ws.onrender.com
```

## Test Logins & Credential Handoff

- **Demo / Fan access:** Sign up or log in via the app's auth flow for standard fan access to `/chat` and `/predictions`.
- **Admin access:** Do not commit admin credentials to the repository or history. Share the admin email/username and a one-time password (or invite/reset link) out-of-band, and rotate it after first verification.

## Feature Status

| Area | Status | Notes |
| :--- | :--- | :--- |
| Live Scorecard & WS Feed | Working | Streams ball/match updates with `localStorage` offline snapshot fallback |
| PWA Manifest & Service Worker | Working | `/icons/icon.svg`, `<PwaRegistrar />`, standalone installability |
| Ask AI (`/ask`) | Working | Grounded in recent deliveries; session history stored in `sessionStorage` |
| Stadium Fan Chat (`/chat`) | Working (with caveats) | Mobile overflow fixed; optimistic/WS reconciliation in place; persistence depends on backend cycle/storage |
| Route Guards (`RequireAuth`) | Working | Uses `hydrated` and `isAuthenticated` from `AuthContext` to redirect on logout |
| Predictions (`/predictions`) | Working | Protected by client auth guard |

## Required Endpoints & Tools

Keep these names and routes intact for compatibility:

- `GET /api/matches/demo/chat?limit=50`
- `POST /api/matches/demo/chat`
- `POST /api/matches/demo/ask`
- `GET /ws?matchId=demo`
- `RequireAuth` (client route guard)
- `PwaRegistrar` (client service worker registrar)

## AI Usage Log

- **UI & Layout Polish:** Audited mobile overflow (`min-w-0`, `shrink-0`, `overflow-x-hidden`, `100dvh`) on `/chat`, `/ask`, and `app/layout.tsx`.
- **Realtime & Auth Wiring:** Drafted optimistic chat reconciliation, `RequireAuth` checks against `hydrated` and `isAuthenticated`, and PWA verification steps.
- **Verification:** Manually verified incognito loading, mobile screenshots, and build/lint checks before submission; no API keys or secrets were pasted into prompts or committed to git history.