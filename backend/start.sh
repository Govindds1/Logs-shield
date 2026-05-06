#!/usr/bin/env bash
# Run the API from any cwd:  ./backend/start.sh   or   bash backend/start.sh
cd "$(dirname "$0")" || exit 1
exec ./venv/bin/uvicorn main:app --reload --host 127.0.0.1 --port 8000
