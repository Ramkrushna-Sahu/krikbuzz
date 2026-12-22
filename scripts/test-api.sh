#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"
MATCH_ID="${MATCH_ID:-demo}"
TS="$(date +%s)"
TEST_EMAIL="fan_${TS}@krikbuzz.local"
TEST_PASS="FanPass@123"

PASS=0
FAIL=0

assert_status() {
  local name="$1"
  local expected="$2"
  local actual="$3"
  local body_file="$4"

  if [ "$actual" -eq "$expected" ]; then
    echo "[PASS] $name (HTTP $actual)"
    PASS=$((PASS + 1))
  else
    echo "[FAIL] $name (expected HTTP $expected, got $actual)"
    cat "$body_file" || true
    echo ""
    FAIL=$((FAIL + 1))
  fi
}

TMP_BODY="$(mktemp)"
cleanup() { rm -f "$TMP_BODY"; }
trap cleanup EXIT

echo "Testing Krikbuzz Live API at $BASE_URL (matchId=$MATCH_ID)..."

# 1. GET /api/health
CODE=$(curl -s -o "$TMP_BODY" -w "%{http_code}" "$BASE_URL/api/health")
assert_status "GET /api/health" 200 "$CODE" "$TMP_BODY"
grep -q '"status":"ok"' "$TMP_BODY" || { echo "  -> unexpected health body"; cat "$TMP_BODY"; }

# 2. POST /api/auth/signup
CODE=$(curl -s -o "$TMP_BODY" -w "%{http_code}" \
  -X POST -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASS\",\"name\":\"Test Fan\"}" \
  "$BASE_URL/api/auth/signup")
assert_status "POST /api/auth/signup" 201 "$CODE" "$TMP_BODY"

# 3. Duplicate signup -> 409
CODE=$(curl -s -o "$TMP_BODY" -w "%{http_code}" \
  -X POST -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASS\",\"name\":\"Test Fan\"}" \
  "$BASE_URL/api/auth/signup")
assert_status "POST /api/auth/signup (duplicate)" 409 "$CODE" "$TMP_BODY"

# 4. POST /api/auth/login (valid)
CODE=$(curl -s -o "$TMP_BODY" -w "%{http_code}" \
  -X POST -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASS\"}" \
  "$BASE_URL/api/auth/login")
assert_status "POST /api/auth/login (valid)" 200 "$CODE" "$TMP_BODY"

TOKEN=$(node -e "const fs = require('fs'); const d = JSON.parse(fs.readFileSync(process.argv[1],'utf8')); console.log(d.token || '');" "$TMP_BODY")
if [ -z "$TOKEN" ]; then
  echo "[FAIL] Login did not return Bearer token"
  FAIL=$((FAIL + 1))
else
  echo "[PASS] Bearer token received"
  PASS=$((PASS + 1))
fi

# 5. POST /api/auth/login (invalid password -> 401)
CODE=$(curl -s -o "$TMP_BODY" -w "%{http_code}" \
  -X POST -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"WrongPass\"}" \
  "$BASE_URL/api/auth/login")
assert_status "POST /api/auth/login (invalid)" 401 "$CODE" "$TMP_BODY"

# 6. GET /api/matches
CODE=$(curl -s -o "$TMP_BODY" -w "%{http_code}" \
  -H "Authorization: Bearer $TOKEN" \
  "$BASE_URL/api/matches")
assert_status "GET /api/matches" 200 "$CODE" "$TMP_BODY"
grep -q '"matches"' "$TMP_BODY" || { echo "  -> missing matches key"; cat "$TMP_BODY"; }

# 7. GET /api/matches/:id/balls?since=0
CODE=$(curl -s -o "$TMP_BODY" -w "%{http_code}" \
  -H "Authorization: Bearer $TOKEN" \
  "$BASE_URL/api/matches/$MATCH_ID/balls?since=0")
assert_status "GET /api/matches/$MATCH_ID/balls?since=0" 200 "$CODE" "$TMP_BODY"
grep -q '"balls"' "$TMP_BODY" || { echo "  -> missing balls key"; cat "$TMP_BODY"; }

# 8. Invalid since param -> 400
CODE=$(curl -s -o "$TMP_BODY" -w "%{http_code}" \
  "$BASE_URL/api/matches/$MATCH_ID/balls?since=abc")
assert_status "GET /api/matches/$MATCH_ID/balls?since=abc" 400 "$CODE" "$TMP_BODY"

echo ""
echo "Summary: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]