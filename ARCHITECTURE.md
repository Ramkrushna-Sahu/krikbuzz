# Architecture — Krikbuzz Live

## System Diagram

```text
+-----------------------------------+        HTTPS / REST        +-------------------------------+
|  Mobile / Desktop Browser (PWA)   | --------------------------> |  API & WebSocket Backend      |
|  Next.js App Router (Vercel)      | <-------------------------- |  (Render)                     |
+-----------------------------------+        WSS (/ws)          +-------------------------------+
  |  |  |                                                              |           |
  |  |  +-- AuthContext (user, token, hydrated, isAuthenticated)        |           +-- Gemini / LangChain
  |  +-- RequireAuth (evicts /chat & /predictions on logout)          |               (last-25-balls QA)
  +-- PwaRegistrar + sw.js (shell & offline snapshot)                 +-- Match State, Cycles & Chat
```

## Data Model

### `ChatMsg`
```ts
type ChatMsg = {
  id: string;
  author: string;
  text: string;
  cycle: number;
  createdAt: string;
};
```

### `QaEntry` (Ask AI session log)
```ts
type QaEntry = {
  id: string;
  question: string;
  answer: string;
  timestamp: string;
  isError?: boolean;
};
```

### Auth Session (`AuthContext`)
- `user`: `{ id, name, email, role } | null`
- `token`: `string | null`
- `isAuthenticated`: `boolean` (`Boolean(token && user)`)
- `isAdmin`: `boolean` (`user?.role === "admin"`)
- `hydrated`: `boolean`
- `setSession`, `logout`

## Key Endpoints & Components

- `GET /api/matches/demo/chat?limit=50` — Fetches the current `cycle` and recent `messages`.
- `POST /api/matches/demo/chat` — Submits a moderated fan message (rate-limited, e.g., 5 msgs / 10s).
- `POST /api/matches/demo/ask` — Answers match-specific questions grounded in recent deliveries.
- `GET /ws?matchId=demo` — Broadcasts `chat` and `reset` cycle events.
- `RequireAuth` — Client guard checking `hydrated` and `isAuthenticated` before rendering protected routes.
- `PwaRegistrar` — Registers `/sw.js` on the client.

## Trade-offs & Known Limitations

1. **Client-side `RequireAuth` vs. Edge/Server Middleware:** Redirecting in `RequireAuth` immediately unmounts protected views on logout without needing server-side cookie sync, at the cost of a brief `"Checking session..."` state before `hydrated` flips.
2. **Optimistic Chat + WebSocket Reconciliation:** Appending a `temp-` message on `POST` makes sending feel instant even if a WS echo is delayed, but requires deduplication by `id` and `(author, text)` and depends on backend `cycle` consistency across refreshes.
3. **Session-scoped AI History (`sessionStorage`):** Keeping `/ask` cards in `sessionStorage` avoids cross-tab leaks and backend bloat, but clears history when a browser session resets.
4. **Offline Scorecard Snapshot vs. Live WS:** Saving the last scorecard to `localStorage` preserves read-only continuity offline, while WebSocket streams naturally pause until connectivity returns.