#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"
WS_URL="${WS_URL:-ws://localhost:3000}"
MATCH_ID="${MATCH_ID:-demo}"
ADMIN_EMAIL="${ADMIN_EMAIL:-}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"

RUN_ID="$(date +%s)"
FAN_EMAIL="fan_${RUN_ID}@example.com"
FAN_PASS="FanPass123!"
FAN_NAME="Fan ${RUN_ID}"

pass() { printf "PASS  %s\n" "$1"; }
fail() { printf "FAIL  %s\n" "$1"; exit 1; }

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || fail "Missing required command: $1"
}

require_cmd curl
require_cmd node

request() {
  local method="$1"
  local path="$2"
  local body="${3:-}"
  local token="${4:-}"

  local tmp
  tmp="$(mktemp)"
  local args=(-sS -o "$tmp" -w "%{http_code}" -X "$method" "${BASE_URL}${path}")

  if [[ -n "$token" ]]; then
    args+=(-H "Authorization: Bearer ${token}")
  fi
  if [[ -n "$body" ]]; then
    args+=(-H "Content-Type: application/json" -d "$body")
  fi

  local code
  code="$(curl "${args[@]}")"
  RESP_BODY="$(cat "$tmp")"
  rm -f "$tmp"
  RESP_CODE="$code"
}

assert_status() {
  local label="$1"
  local expected="$2"
  if [[ "$RESP_CODE" != "$expected" ]]; then
    fail "$label (expected HTTP $expected, got $RESP_CODE): $RESP_BODY"
  fi
  pass "$label (HTTP $RESP_CODE)"
}

json_get() {
  local expr="$1"
  printf '%s' "$RESP_BODY" | node -e "
    const fs = require('fs');
    const data = JSON.parse(fs.readFileSync(0, 'utf8'));
    const val = (${expr});
    if (val === undefined || val === null) process.exit(1);
    console.log(typeof val === 'string' ? val : JSON.stringify(val));
  "
}

echo "Testing against ${BASE_URL} (matchId=${MATCH_ID})"

# 1. Health
request "GET" "/api/health"
assert_status "GET /api/health" "200"
HEALTH_STATUS="$(json_get 'data.status')"
[[ "$HEALTH_STATUS" == "ok" ]] || fail "Health status was '$HEALTH_STATUS'"

# 2. Signup + Login (Fan)
request "POST" "/api/auth/signup" "{\"email\":\"${FAN_EMAIL}\",\"password\":\"${FAN_PASS}\",\"name\":\"${FAN_NAME}\"}"
[[ "$RESP_CODE" == "200" || "$RESP_CODE" == "201" ]] || fail "Signup failed ($RESP_CODE): $RESP_BODY"
FAN_TOKEN="$(json_get 'data.token')"
pass "POST /api/auth/signup"

request "POST" "/api/auth/login" "{\"email\":\"${FAN_EMAIL}\",\"password\":\"${FAN_PASS}\"}"
assert_status "POST /api/auth/login" "200"
FAN_TOKEN="$(json_get 'data.token')"

# 3. Matches & Balls since=0
request "GET" "/api/matches"
assert_status "GET /api/matches" "200"

request "GET" "/api/matches/${MATCH_ID}/balls?since=0"
assert_status "GET /api/matches/${MATCH_ID}/balls?since=0" "200"
LAST_SEQ="$(printf '%s' "$RESP_BODY" | node -e "
  const fs = require('fs');
  const d = JSON.parse(fs.readFileSync(0, 'utf8'));
  const balls = Array.isArray(d.balls) ? d.balls : [];
  let prev = 0;
  for (const b of balls) {
    if (typeof b.seq !== 'number' || b.seq <= prev) process.exit(2);
    prev = b.seq;
  }
  console.log(prev);
")" || fail "Invalid balls array or non-increasing seq: $RESP_BODY"
pass "Balls seq monotonic (lastSeq=${LAST_SEQ})"

# 4. Admin-only simulate check (guest -> 401/403, fan -> 403)
request "POST" "/api/matches/${MATCH_ID}/simulate"
[[ "$RESP_CODE" == "401" || "$RESP_CODE" == "403" ]] || fail "Guest simulate should be 401/403, got $RESP_CODE"
pass "Guest simulate blocked (HTTP $RESP_CODE)"

request "POST" "/api/matches/${MATCH_ID}/simulate" "" "$FAN_TOKEN"
[[ "$RESP_CODE" == "401" || "$RESP_CODE" == "403" ]] || fail "Fan simulate should be 401/403, got $RESP_CODE"
pass "Fan simulate blocked (HTTP $RESP_CODE)"

# Optional admin login + simulate
ADMIN_TOKEN=""
if [[ -n "$ADMIN_EMAIL" && -n "$ADMIN_PASSWORD" ]]; then
  request "POST" "/api/auth/login" "{\"email\":\"${ADMIN_EMAIL}\",\"password\":\"${ADMIN_PASSWORD}\"}"
  assert_status "POST /api/auth/login (admin)" "200"
  ADMIN_TOKEN="$(json_get 'data.token')"

  request "POST" "/api/matches/${MATCH_ID}/simulate" "" "$ADMIN_TOKEN"
  [[ "$RESP_CODE" == "200" || "$RESP_CODE" == "201" ]] || fail "Admin simulate failed ($RESP_CODE): $RESP_BODY"
  pass "Admin simulate allowed (HTTP $RESP_CODE)"
else
  echo "SKIP  Admin simulate (set ADMIN_EMAIL and ADMIN_PASSWORD to test)"
fi

# 5. Predictions (0-5, 6-10, 11+)
for bucket in "0-5" "6-10" "11+"; do
  over=$(( (RANDOM % 20) + 1 ))
  request "POST" "/api/matches/${MATCH_ID}/predictions" "{\"innings\":1,\"over\":${over},\"bucket\":\"${bucket}\"}" "$FAN_TOKEN"
  if [[ "$RESP_CODE" == "200" || "$RESP_CODE" == "201" || "$RESP_CODE" == "409" ]]; then
    pass "Prediction bucket '${bucket}' over ${over} (HTTP $RESP_CODE)"
  else
    fail "Prediction failed for '${bucket}' ($RESP_CODE): $RESP_BODY"
  fi
done

# 6. Leaderboard
request "GET" "/api/matches/${MATCH_ID}/leaderboard"
assert_status "GET /api/matches/${MATCH_ID}/leaderboard" "200"

# 7. Chat
request "POST" "/api/matches/${MATCH_ID}/chat" "{\"text\":\"Great over from the stands!\"}" "$FAN_TOKEN"
[[ "$RESP_CODE" == "200" || "$RESP_CODE" == "201" ]] || fail "Chat failed ($RESP_CODE): $RESP_BODY"
pass "POST /api/matches/${MATCH_ID}/chat (HTTP $RESP_CODE)"

# 8. Ask AI
request "POST" "/api/matches/${MATCH_ID}/ask" "{\"question\":\"What happened in the last over?\"}" "$FAN_TOKEN"
assert_status "POST /api/matches/${MATCH_ID}/ask" "200"
ANSWER="$(json_get 'data.answer')"
[[ -n "$ANSWER" ]] || fail "Empty answer from /ask"
pass "/ask returned answer"

# 9. WebSocket check (Node 22+ built-in WebSocket)
node -e "
  const url = '${WS_URL}/ws?matchId=${MATCH_ID}&since=${LAST_SEQ}';
  if (typeof WebSocket === 'undefined') {
    console.log('SKIP  WS check (Node WebSocket global unavailable)');
    process.exit(0);
  }
  const ws = new WebSocket(url);
  const timer = setTimeout(() => {
    ws.close();
    console.log('PASS  WS connected (no new ball emitted within 4s window)');
    process.exit(0);
  }, 4000);

  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(String(ev.data));
      if (msg.type === 'ball') {
        if (typeof msg.seq !== 'number' || !Number.isInteger(msg.seq)) {
          clearTimeout(timer);
          ws.close();
          console.error('FAIL  WS ball missing integer seq:', msg);
          process.exit(1);
        }
        clearTimeout(timer);
        ws.close();
        console.log('PASS  WS received ball seq=' + msg.seq);
        process.exit(0);
      }
    } catch {}
  };

  ws.onerror = (err) => {
    clearTimeout(timer);
    console.error('FAIL  WS error:', err?.message || err);
    process.exit(1);
  };
"

echo "ALL CONTRACT CHECKS FINISHED"