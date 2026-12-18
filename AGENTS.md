---
description: Project-wide workflow rules for SlipSeal (git commit & push after every completed task)
---

# SlipSeal Project Rules

## Git Commit & Push After Every Completed Task

- **Always commit and push to `origin` after completing any code, UI, config, or docs task** (unless the user explicitly asks not to commit/push).
- Before staging and committing:
  1. Verify checks pass for modified areas (e.g. `npm run typecheck` and `npm run lint` in `frontend/`, or `forge test` in `contracts/`).
  2. Check `git status` to ensure no secrets or untracked `.env*` / private key files are staged.
- Use clear [Conventional Commits](https://www.conventionalcommits.org/) messages (e.g. `feat(ui): ...`, `fix(contracts): ...`, `chore(rules): ...`), then push directly to the tracked remote branch (`git push origin main`).
- Never leave completed work uncommitted in the working tree at the end of a turn.
