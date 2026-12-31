#!/bin/bash
# Starts Stocks Monitor and opens it in the browser. Close the window or press Ctrl+C to stop.
cd "$(dirname "$0")" || exit 1

APP_URL="http://localhost:3000"
DB_PORT=$(sed -n 's/^DB_PORT=\([0-9]*\).*/\1/p' backend/.env 2>/dev/null)
DB_PORT=${DB_PORT:-5432}

fail() { echo; echo "$1"; read -r -p "Press Enter to close."; exit 1; }
port_open() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
open_browser() { if command -v open >/dev/null; then open "$APP_URL"; else xdg-open "$APP_URL" >/dev/null 2>&1; fi; }

# Programs started from a file manager may not see Node installed by nvm or Homebrew
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
command -v node >/dev/null || { [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"; }
command -v node >/dev/null || fail "Node.js is not installed. Get it from https://nodejs.org and try again."

if port_open 3000 && port_open 3001; then
    echo "Stocks Monitor is already running."
    open_browser
    exit 0
fi

# On a Mac, start PostgreSQL if it is installed but not running
if ! port_open "$DB_PORT" && [ "$(uname)" = "Darwin" ]; then
    echo "Starting PostgreSQL..."
    formula=$(brew list --formula 2>/dev/null | grep '^postgresql' | tail -1)
    if [ -n "$formula" ]; then brew services run "$formula"; else open -ga Postgres 2>/dev/null; fi
    for _ in $(seq 20); do port_open "$DB_PORT" && break; sleep 1; done
fi
port_open "$DB_PORT" || fail "PostgreSQL is not running on port $DB_PORT. Start it and try again (see README.md)."

# Install packages the first time, and again after an update changed them
for dir in . backend frontend; do
    if [ ! -f "$dir/node_modules/.installed" ] || [ "$dir/package.json" -nt "$dir/node_modules/.installed" ]; then
        echo "Installing packages, this can take a minute..."
        npm install || fail "Installing packages failed, see the messages above."
        touch node_modules/.installed backend/node_modules/.installed frontend/node_modules/.installed
        break
    fi
done

# Open the browser as soon as the website answers
( for _ in $(seq 120); do port_open 3000 && port_open 3001 && { open_browser; break; }; sleep 1; done ) &

npm start || fail "Stocks Monitor stopped, see the messages above."
