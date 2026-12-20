#!/usr/bin/env bash
# One heavy job at a time on this machine (16 GB RAM; commit limit ~17.9 GB because only a small C: pagefile is active).
# Usage:  HEAVY_GB=<expected peak GB> bash d:/fotmob/studio/heavy.sh <label> -- <command> [args...]
# Waits for the machine-wide lock, refuses to start if C: has < 3 GB free, waits (max 15 min) until free commit
# covers HEAVY_GB + 1.5 GB, runs the command with TEMP on D:, and releases the lock however the command ends.
# Wrap EVERY Blender run, expo export, and headless-browser screenshot run in it. tsc and small node scripts do not need it.
# HEAVY_GB defaults to 3. A job must stay under the HEAVY_GB it declares, and never above 5. c_guard.ps1 stops our
# Blender/Edge/export when free commit drops under 1 GB, and logs each Blender run's peak to D:/Temp/heavy_mem.log.
LOCK=/d/Temp/heavy.lock
label=${1:-job}; shift
[ "$1" = "--" ] && shift
need_gb=${HEAVY_GB:-3}
mkdir -p /d/Temp
waited=0
while ! mkdir "$LOCK" 2>/dev/null; do
  owner=$(cat "$LOCK/owner" 2>/dev/null)
  pid=$(echo "$owner" | awk '{print $2}')
  # a lock whose owner is gone (crash, restart) is stale
  if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then rm -rf "$LOCK"; continue; fi
  [ $((waited % 120)) -eq 0 ] && echo "heavy.sh: waiting for lock held by: $owner"
  sleep 10; waited=$((waited + 10))
done
echo "$label $$ $(date +%H:%M:%S) need=${need_gb}GB" > "$LOCK/owner"
trap 'rm -rf "$LOCK"' EXIT
free=$(powershell -NoProfile -Command "[int]((Get-PSDrive C).Free/1MB)" | tr -d '\r')
if [ "${free:-0}" -lt 3072 ]; then echo "heavy.sh: C: has ${free} MB free (< 3 GB); not starting '$label'"; exit 75; fi
commit() { powershell -NoProfile -Command "[int]((Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory/1KB)" | tr -d '\r'; }
need_mb=$(awk -v g="$need_gb" 'BEGIN{printf "%d", (g + 1.5) * 1024}')
cw=0; cf=$(commit)
while [ "${cf:-0}" -lt "$need_mb" ]; do
  [ $cw -ge 900 ] && { echo "heavy.sh: only ${cf} MB commit free after 15 min (need ${need_mb}); not starting '$label'"; exit 75; }
  [ $((cw % 120)) -eq 0 ] && echo "heavy.sh: ${cf} MB commit free, need ${need_mb} MB for '$label' (HEAVY_GB=${need_gb}); waiting"
  sleep 15; cw=$((cw + 15)); cf=$(commit)
done
export TEMP=D:/Temp TMP=D:/Temp
"$@"
