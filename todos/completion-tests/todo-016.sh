#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
SHELL_F=$(ls src/layout/AppShell.jsx 2>/dev/null || ls src/layout/ManagerLayout.jsx)
# a responsive drawer (Radix Sheet) + a menu toggle exist in the shell
grep -Eq '<Sheet' "$SHELL_F"
grep -Eq 'aria-label' "$SHELL_F"
npm run lint
npm test
npx playwright test e2e/responsive.spec.ts
echo "COMPLETION OK: todo-016"
