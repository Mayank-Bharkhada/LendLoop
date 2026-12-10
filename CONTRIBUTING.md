# Contributing / repository standards

This repository is the LendLoop take-home exercise. Keep every change reviewable and reproducible.

## Branches

- `main` is the stable branch. Never commit directly to it for feature work.
- Create a short-lived branch from `main` named `part/<n>-<slug>` (for example `part/2-public-list`).
- Merge through a reviewed pull request. Delete the branch after merge.
- Keep the working tree clean: no unrelated files, generated artefacts, or secrets in a commit.

## Worktrees

Use one worktree per active part so branches stay isolated:

```bash
git worktree add ../LendLoop-part-<n> part/<n>-<slug>
# ...work, commit, open PR, merge...
git worktree remove ../LendLoop-part-<n>
```

List active worktrees with `git worktree list` before creating a new one.

## Commits

- Use Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, `ci:`.
- One logical change per commit. No WIP commits, no "misc" commits.
- Explain *why* in the commit body when the reason is not obvious from the diff.
- Never commit `.env`, credentials, API keys, tokens, or exported n8n credentials. Only `.env.example` with placeholder values belongs in the repository.

## Verification before pushing

```bash
npm run lint
npm run typecheck
npm test
git status --short          # must be empty
git log -1 --format='%an <%ae>'
```

## Author identity

This sandbox forces the connected-account identity (`Paperclip <noreply@paperclip.ing>`) and discards local git config overrides. For the interview-grade identity, set it on the machine used for the final submission:

```bash
git config user.name "Mayank Bharkhada"
git config user.email "mayankbharkhada14101@gmail.com"
git config init.defaultBranch main
```

Verify with `git log -1 --format='%an <%ae>'` after the first local commit. If the commits created here are kept, they will carry the sandbox identity; rebase or recommit locally before submission if the requested identity is required.
