#!/bin/bash
cd /host/opt/dev-projects/videobrain || exit 1
echo "== branch =="
git branch --show-current 2>&1
echo "== log =="
git log --oneline -5 2>&1
echo "== status =="
git status --short --untracked-files=normal 2>&1