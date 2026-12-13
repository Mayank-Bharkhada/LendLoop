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

Commits use the accepted GitHub account identity:
`Mayank-Bharkhada <94800249+Mayank-Bharkhada@users.noreply.github.com>`.
Where a sandbox overrides local git config, pass the accepted identity for the commit instead of changing global config:

```bash
git -c user.name="Mayank-Bharkhada" \
    -c user.email="94800249+Mayank-Bharkhada@users.noreply.github.com" \
    commit -m "feat: ..."
```

Verify with `git log -1 --format='%an <%ae>'`. Never rewrite or force-push published history to change an author; apply the accepted identity to new commits only.
