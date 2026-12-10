#!/usr/bin/env bash
# Starts ResearchMate on macOS / Linux.
#   ./run.sh              Development: API on :8000 + Vite dev server on :5173 (hot reload)
#   ./run.sh --production Builds the React app, then serves everything from :8000
set -euo pipefail
cd "$(dirname "$0")"

PYTHON="${PYTHON:-.venv/bin/python}"
[ -x "$PYTHON" ] || PYTHON="$(command -v python3)"
"$PYTHON" -c "import google.genai, dotenv, httpx, openpyxl" 2>/dev/null || {
  echo "Backend dependencies are missing. Run: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt" >&2
  exit 1
}
[ -d frontend/node_modules/vite ] || { echo "Frontend dependencies are missing. Run: (cd frontend && npm install)" >&2; exit 1; }

if [ "${1:-}" = "--production" ]; then
  (cd frontend && npm run build)
fi

"$PYTHON" backend/server.py &
BACKEND_PID=$!
trap 'kill $BACKEND_PID 2>/dev/null || true' EXIT INT TERM

for _ in $(seq 1 40); do
  curl -fs http://127.0.0.1:8000/api/health >/dev/null 2>&1 && break
  kill -0 $BACKEND_PID 2>/dev/null || { echo "Backend exited during startup." >&2; exit 1; }
  sleep 0.5
done
echo "ResearchMate backend is ready at http://127.0.0.1:8000"

if [ "${1:-}" = "--production" ]; then
  echo "Open http://127.0.0.1:8000 in your browser. Press Ctrl+C to stop."
  wait $BACKEND_PID
else
  echo "Starting the frontend at http://localhost:5173 (press Ctrl+C to stop both)."
  (cd frontend && npm run dev)
fi
