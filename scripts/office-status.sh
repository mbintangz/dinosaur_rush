#!/usr/bin/env bash
# Update status satu agent di virtual office (branch `office-status`, file status.json).
# Pakai: scripts/office-status.sh <role> <kerja|review|nunggu|idle> "<tugas, maks 60 karakter>"
# Opsional: OFFICE_PLAN=docs/.../plan.md untuk mengganti activePlan sekalian.
# Ditulis lewat git push (bukan contents API), aman dipakai bareng: kalau push ditolak
# karena ada agent lain yang barusan nulis, ambil ulang lalu coba lagi (maks 3x).
set -euo pipefail

ROLES="aizen rukia ichigo urahara ulqiorra inoue"
STATES="kerja review nunggu idle"
BRANCH="office-status"

usage() { echo "Pakai: $0 <role> <kerja|review|nunggu|idle> \"<tugas>\"" >&2; echo "role: $ROLES" >&2; exit 1; }

[ $# -ge 2 ] || usage
ROLE="$1"; STATE="$2"; TASK="${3:-}"
case " $ROLES " in *" $ROLE "*) ;; *) echo "Role nggak dikenal: $ROLE" >&2; usage ;; esac
case " $STATES " in *" $STATE "*) ;; *) echo "State nggak dikenal: $STATE" >&2; usage ;; esac
if [ -n "${OFFICE_PLAN:-}" ] && ! [[ "$OFFICE_PLAN" =~ ^[A-Za-z0-9_./-]+\.md$ && "$OFFICE_PLAN" != *..* ]]; then
  echo "OFFICE_PLAN harus path .md di repo" >&2; exit 1
fi
# satu baris, maks 60 karakter (file ini publik: jangan isi rahasia / info pribadi)
TASK="$(printf '%s' "$TASK" | tr '\r\n\t' '   ' | cut -c1-60)"

REMOTE="${OFFICE_REMOTE:-$(git -C "$(dirname "$0")/.." remote get-url origin)}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
cd "$WORK"
git init -q
git config user.name "$(git -C "$OLDPWD" config user.name 2>/dev/null || echo office-bot)"
git config user.email "$(git -C "$OLDPWD" config user.email 2>/dev/null || echo office-bot@users.noreply.github.com)"

for attempt in 1 2 3 4; do
  if git fetch -q --depth=1 "$REMOTE" "$BRANCH" 2>/dev/null; then
    git checkout -q -B "$BRANCH" FETCH_HEAD
  else
    git checkout -q --orphan "$BRANCH" 2>/dev/null || true
    echo '{"updatedAt":"","agents":{}}' > status.json
  fi
  NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  ROLE="$ROLE" STATE="$STATE" TASK="$TASK" NOW="$NOW" PLAN="${OFFICE_PLAN:-}" node -e '
    const fs = require("fs");
    let d;
    try { d = JSON.parse(fs.readFileSync("status.json", "utf8")); } catch { d = {}; }
    if (typeof d !== "object" || d === null || Array.isArray(d)) d = {};
    if (typeof d.agents !== "object" || d.agents === null) d.agents = {};
    const e = process.env;
    d.agents[e.ROLE] = { state: e.STATE, task: e.TASK, since: e.NOW };
    d.updatedAt = e.NOW;
    if (e.PLAN) d.activePlan = e.PLAN;
    fs.writeFileSync("status.json", JSON.stringify(d, null, 2) + "\n");
  '
  git add status.json
  if git diff --cached --quiet; then echo "Nggak ada perubahan."; exit 0; fi
  git commit -q -m "status: $ROLE $STATE${TASK:+ - $TASK}"
  if git push -q "$REMOTE" "HEAD:$BRANCH" 2>/dev/null; then
    echo "OK: $ROLE -> $STATE${TASK:+ ($TASK)}"
    # Jalur cepat opsional ke Firebase (≤ 3 dtk). Gagal = diam aja, relay Action yang nyusul.
    # Secret cuma dari env, nggak pernah dicetak.
    if [ -n "${DR_RT_URL:-}" ] && [ -n "${DR_RT_SECRET:-}" ]; then
      BODY="$(node -e 'const d=JSON.parse(require("fs").readFileSync("status.json","utf8"));process.stdout.write(JSON.stringify(d.agents[process.argv[1]]))' "$ROLE" 2>/dev/null || true)"
      [ -n "$BODY" ] && curl -m 3 -sS -o /dev/null -X PUT --data-binary "$BODY" \
        "${DR_RT_URL%/}/office/status/agents/$ROLE.json?auth=$DR_RT_SECRET" >/dev/null 2>&1 || true
    fi
    exit 0
  fi
  echo "Push ditolak (ada update lain barusan), coba lagi ($attempt)..." >&2
  sleep $((attempt + RANDOM % 3))
done
echo "Gagal update status setelah beberapa kali coba." >&2
exit 1
