---
name: open-pr
description: Use when asked to commit, push, or open/update a pull request in matiasdb2.github.io. Encodes the repo's branch, staging and no-attribution conventions.
---

# Commit and PR conventions

1. **Branch**: trunk-based. Start from an up-to-date `main` (`git switch main && git pull`) and create a short-lived branch named for the one feature it ships (for example `story/canvas-store`, `fix/legend-overlap`). If the current branch already holds this feature, keep using it: check `gh pr list --head <branch> --state open` and update an existing PR rather than opening a duplicate. Never use `feature/redesign`.
2. **Stage explicitly**: add files by path. Never stage `tsconfig.tsbuildinfo`, `.claude/`, `dist/`, `test-results/` or `playwright-report/`.
3. **Commit message**: a short imperative subject (≤72 chars), then a blank line, then a bullet body describing what changed and why. **No `Co-Authored-By` trailer and no Claude attribution of any kind.**
4. **Push**: `git push -u origin <branch>`.
5. **PR**: `gh pr create --base main --head <branch>` with a body that has:
   - `## Summary`: grouped bullets (Copy / Studio / Engine …).
   - `## Test plan`: checkboxes. Tick only what actually ran (see the `verify` skill).
   - **No "🤖 Generated with Claude Code" line and no other attribution.**
6. Never merge the PR yourself. Report the PR URL. Merging to `main` deploys to production. After the user merges, delete the branch locally and on the remote (`git branch -d <branch>`, `git push origin --delete <branch>`) only when asked.
