#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
BACKEND_PYTHON="$BACKEND_DIR/.venv/Scripts/python.exe"
PIP_LAUNCHER="py"

backend_pid=""
frontend_pid=""

cleanup() {
  if [[ -n "$backend_pid" ]] && kill -0 "$backend_pid" 2>/dev/null; then
    kill "$backend_pid" 2>/dev/null || true
  fi

  if [[ -n "$frontend_pid" ]] && kill -0 "$frontend_pid" 2>/dev/null; then
    kill "$frontend_pid" 2>/dev/null || true
  fi
}

trap cleanup EXIT INT TERM

require_command() {
  local name="$1"

  if ! command -v "$name" >/dev/null 2>&1; then
    echo "Missing required command: $name"
    exit 1
  fi
}

bootstrap_backend() {
  if [[ ! -x "$BACKEND_PYTHON" ]]; then
    require_command "$PIP_LAUNCHER"
    echo "Creating backend virtual environment..."
    (cd "$BACKEND_DIR" && "$PIP_LAUNCHER" -m venv .venv)
  fi

  echo "Installing backend dependencies..."
  (cd "$BACKEND_DIR" && "$BACKEND_PYTHON" -m pip install -r requirements.txt >/dev/null)
}

bootstrap_frontend() {
  require_command npm

  if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
    echo "Installing frontend dependencies..."
    (cd "$FRONTEND_DIR" && npm install)
  fi
}

start_backend() {
  echo "Starting backend on http://127.0.0.1:8000"
  (
    cd "$BACKEND_DIR"
    exec "$BACKEND_PYTHON" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
  ) &
  backend_pid=$!
}

start_frontend() {
  echo "Starting frontend on http://127.0.0.1:5173"
  (
    cd "$FRONTEND_DIR"
    exec npm run dev -- --host 127.0.0.1
  ) &
  frontend_pid=$!
}

bootstrap_backend
bootstrap_frontend
start_backend
start_frontend

echo "Both services are starting. Press Ctrl+C to stop them."
wait "$backend_pid" "$frontend_pid"
