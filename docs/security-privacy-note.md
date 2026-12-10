> **DRAFT — not sent to anyone.** Prepared for the LendLoop take-home application only. Review and approve the exact wording before any external use.

## Short security and privacy note

LendLoop separates public and private data at the server boundary. Anonymous visitors can read a catalogue projected to tool name and category only; owner details are never returned on that path. Listing, borrowing and moderation actions require a Clerk session, and admin/user rules are enforced inside Convex functions rather than in the interface.

Secrets are kept in environment variables, with only a placeholder template committed to the repository. Notifications to n8n use an HMAC-SHA256 signature over a canonical payload, verified with a constant-time comparison; invalid signatures receive a 401. The n8n endpoints require a bearer key, and daily reminder write-backs use a per-request, per-day key so a retry cannot create duplicate records.

Webhook payloads are limited to an event type, request id, status, recipient id and timestamp — no names, emails or free-text notes. This exercise has not processed real user data, and no external service has been contacted as part of the build.
