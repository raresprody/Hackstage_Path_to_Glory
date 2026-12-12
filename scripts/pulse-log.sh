#!/usr/bin/env bash
# Jurnalul comun al echipei, ținut ca comentarii în issue-ul #1 de pe GitHub.
# Merge din orice branch, fără commit-uri și fără conflicte de merge.
#
#   scripts/pulse-log.sh intent  T05 "fac tab-ul Acasă pe date mock"
#   scripts/pulse-log.sh done    T05 "tab-ul Acasă merge, PR #4"
#   scripts/pulse-log.sh blocked T05 "aștept formatul ofertei din CONTRACTS.md"
#   scripts/pulse-log.sh info    -   "am schimbat portul API-ului pe 8000"
#   scripts/pulse-log.sh show [N]    ultimele N intrări (implicit 25)
#   scripts/pulse-log.sh active      cine lucrează la ce acum
#
# Rolul se setează o dată pe fiecare laptop:  git config pulse.role FE   (FE / AI / OPS)

set -euo pipefail

REPO="raresprody/Hackstage_Path_to_Glory"
ISSUE=1
API="repos/$REPO/issues/$ISSUE/comments"

role="$(git config --get pulse.role 2>/dev/null || echo "?")"
branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "-")"
now="$(TZ=Europe/Bucharest date +%H:%M)"

fetch() {
  gh api --paginate "$API?per_page=100" \
    --jq '.[] | select(.body | test("^(INTENT|DONE|BLOCKED|INFO) \\| ")) | .user.login + " | " + (.body | split("\n")[0])'
}

post() {
  local status="$1" task="${2:--}" msg="${3:-}"
  if [ -z "$msg" ]; then echo "Lipsește mesajul. Exemplu: $0 intent T05 \"ce fac\"" >&2; exit 1; fi
  case "$task" in T[0-9]*|-) ;; *) msg="$task $msg"; task="-" ;; esac
  msg="${msg// | / / }"
  local line="$status | $role | $task | $branch | $now | $msg"
  gh api "$API" -f body="$line" --jq '.html_url' >/dev/null
  echo "Scris în jurnal: $line"
}

cmd="${1:-show}"; shift || true
case "$cmd" in
  intent)  post INTENT  "$@" ;;
  done)    post DONE    "$@" ;;
  blocked) post BLOCKED "$@" ;;
  info)    post INFO    "$@" ;;
  show)
    # format: login | STATUS | rol | task | branch | ora | mesaj
    fetch | tail -n "${1:-25}" | awk -F' \\| ' '{ printf "%s %-7s %-3s %-4s %-12s %s  (%s)\n", $6, $2, $3, $4, $5, $7, $1 }'
    ;;
  active)
    # ultima intrare pe fiecare task; rămân cele care sunt încă INTENT sau BLOCKED
    fetch | awk -F' \\| ' '$4 != "-" { last[$4] = $0 } END { for (t in last) print last[t] }' \
      | awk -F' \\| ' '$2 == "INTENT" || $2 == "BLOCKED" { printf "%-4s %-7s %-3s %s  (%s, %s)\n", $4, $2, $3, $7, $1, $6 }' \
      | sort
    ;;
  *) sed -n '2,13p' "$0"; exit 1 ;;
esac
