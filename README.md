# LendLoop

A take-home exercise: a community tool-lending app built with Next.js App Router, TypeScript, Clerk, Convex and n8n. This is a demonstration build, not production software and not client work.

## What is implemented

- Public, read-only catalogue showing **only** tool name and category. The query projection cannot return owner details.
- Authenticated listing creation and borrowing with inclusive date ranges, availability search, owner approve/decline, and return marking.
- `My listings`, `My requests` and `Incoming requests` views.
- Admin/user roles enforced inside Convex functions, not just in the UI.
- Two exported n8n workflows: HMAC-signed request notifications and daily overdue reminders with idempotent write-backs, retries and an error workflow.

## Quick start

```bash
npm install
cp .env.example .env.local      # fill in your own values
npx convex dev                  # creates a deployment, regenerates convex/_generated, deploys schema/functions
npm run dev
```

Then:

1. Create a Clerk application and put its publishable/secret keys in `.env.local`.
2. Set `LENDLOOP_INITIAL_ADMIN_CLERK_ID` to your Clerk user id if you want an admin account.
3. In the Convex deployment settings, set `LENDLOOP_WEBHOOK_SIGNING_SECRET`, `LENDLOOP_WEBHOOK_URL` and `N8N_CONVEX_API_KEY`.
4. Import `n8n/workflows/01-signed-request-notifications.json`, `02-daily-overdue-reminders.json` and `99-error-handler.json` into n8n. Link the error workflow in workflow 2's settings.
5. In the n8n environment, set `LENDLOOP_WEBHOOK_SIGNING_SECRET`, `NEXT_PUBLIC_CONVEX_URL` and `N8N_CONVEX_API_KEY` to the same values.
6. Sign in once so `users.ensure` creates your local user record.

## Environment variables

| Variable | Used by | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Clerk client key |
| `CLERK_SECRET_KEY` | Next.js | Clerk server key |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js, n8n | Convex deployment URL |
| `CONVEX_DEPLOYMENT` | Convex CLI | Deployment identifier |
| `LENDLOOP_INITIAL_ADMIN_CLERK_ID` | Convex | Clerk id granted the first admin role |
| `LENDLOOP_WEBHOOK_URL` | Convex | n8n webhook endpoint |
| `LENDLOOP_WEBHOOK_SIGNING_SECRET` | Convex, n8n | Shared HMAC secret |
| `N8N_CONVEX_API_KEY` | Convex, n8n | Bearer key for n8n → Convex HTTP calls |

Never commit real values. Only `.env.example` is tracked.

## Architecture

- `convex/schema.ts` — users, tools, listings, borrow requests and an event-delivery ledger.
- `convex/lib/auth.ts` — server-side identity and role checks used by every privileged function.
- `convex/lib/public-tool.ts` — the single projection anonymous clients can receive.
- `convex/notifications.ts` — signed webhook delivery with an event-key claim before any external call.
- `convex/http.ts` — authenticated HTTP endpoints for n8n.
- `n8n/workflows/` — exported workflow JSON.

The webhook signature covers the canonical string `eventType.requestId.status.occurredAt`, not raw bytes. This stays valid when a proxy re-serialises JSON. n8n verifies with a constant-time comparison and returns 401 on failure.

The reminder ledger keys on `overdue:<requestId>:<UTC date>`, so a rerun cannot create duplicate side effects. Both HTTP nodes in workflow 2 retry three times with a 5-second gap.

## Security and data minimisation

- The public catalogue and availability search return only tool name and category. No owner id, name, email or note is exposed anonymously.
- Authorisation is checked in Convex functions; hiding a button in the UI is not a security control.
- HTTP endpoints used by n8n require a bearer key compared in constant time.
- Webhooks carry a Clerk id, request id, event type, status and timestamp. They do not carry names, emails or free text.
- Secrets live only in environment variables and are never returned to the browser.
- The event ledger is a demo-grade audit trail, not a full logging or alerting system.

See [docs/security-privacy-note.md](docs/security-privacy-note.md) for the short draft prepared for the application. **It remains a draft and has not been sent.**

## Verification

Verified 2026-12-13 with no live services connected:

- `npm run typecheck` — pass, no errors.
- `npm run lint` — pass, no warnings.
- `npm test` — pass: 12 tests, 0 failures (public projection, RBAC, date ranges, webhook signature, reminder idempotency and workflow settings).
- `npm run build` — pass with placeholder Clerk/Convex values; 5 routes generated. Next.js emitted a non-fatal Turbopack warning about resolving `package-lock.json` from the sandbox path.

Not yet verified because no live service is connected:

- schema deployment, Clerk sign-in, direct unauthorised Convex calls from a second account,
- actual n8n import and end-to-end webhook/reminder execution.

See [CONTRIBUTING.md](CONTRIBUTING.md) for branch, commit and worktree standards.
