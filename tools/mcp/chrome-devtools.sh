#!/bin/sh
# Starts the Chrome DevTools MCP server for agent sessions (.mcp.json).
# Headless, at the app's 390px design width, a fresh profile every run, and
# nothing sent to Google: no usage statistics, no trace URLs to CrUX.
# In the cloud container it uses the Playwright Chromium already installed
# there; anywhere else it finds Chrome the usual way.
set -e
chrome=$(ls /opt/pw-browsers/chromium-*/chrome-linux64/chrome 2>/dev/null | tail -n 1 || true)
set -- --headless --isolated --viewport 390x844 --no-usage-statistics --no-performance-crux
[ -n "$chrome" ] && set -- "$@" --executablePath "$chrome"
# Chrome refuses its sandbox as root, which is how the cloud container runs.
[ "$(id -u)" = 0 ] && set -- "$@" --chrome-arg=--no-sandbox
exec npx -y chrome-devtools-mcp@1.15.0 "$@"
