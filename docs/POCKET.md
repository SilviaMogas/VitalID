# Pocket private memory — beta integration

This is an independent member-only integration for personal Pocket Pro accounts,
not an official partnership, medical device integration or verified clinical record.
The previous synthetic lab is retained separately.

## What is implemented

- Connectors and Vital ID display the bilingual (English/Arabic) private memory
  panel only to signed-in members. Demo visitors see an invitation to sign in.
- The server requires current general health-data consent and separate versioned
  Pocket consent, including acknowledgement of the personal key's broad reach.
  A user must have at least one recording they own. The API's recording-owner ID
  establishes the account binding; a user-supplied ID/email is not trusted.
- The personal Bearer key is submitted once over HTTPS. API keys and signing
  secrets are separate. The app stores an encrypted per-member envelope with
  AES-256-GCM, independent random nonce and member/connection associated data,
  and a keyed unique Pocket subject fingerprint. No plaintext secret is returned
  by the app. No browser storage or analytics of Pocket content is introduced.
- Recording picker returns only title/date/ID for records matching the bound
  Pocket owner. The detail call requests summaries and disables transcripts.
  Exact preview approval binds the chosen note content to the connection
  revision and records the member's participant-consent confirmation and time.
  A maximum of 10 notes can be saved in this beta.
- The isolated private notes are not included in sharing, emergency credentials,
  Coach, family/insurer access, community, analytics or public proofs.
  Summary text is rendered as escaped plain text, not executable Markdown/HTML.
- Personal webhook destinations are configured manually in Pocket. Only the
  exact webhook route is exempted from same-origin middleware; the member API
  remains authenticated and strict same-origin. A timestamp + raw-body
  HMAC-SHA256 signature is required, with a five-minute clock window, a body
  limit, and matching Pocket owner (except a signed test notification). Organization
  events are not accepted.
- Summary completed/updated/regenerated events invalidate affected saved notes,
  not auto-import new content. Review and approve the new version. Recording
  deletion removes the corresponding notes and records a minimal encrypted
  recording-ID tombstone until disconnect. No webhook transcript, email,
  action item, speaker data or unapproved text is persisted.
- The panel reconciles approved notes with Pocket on open, explicit refresh and
  every minute while open (a short 30-second server cache avoids duplicate
  checks; exact previews are not interrupted). Missing or changed notes are
  removed locally. API 401/403 clears credentials and imported notes and
  requires reconnect. Provider 429/network/5xx is not treated as deletion;
  the client hides cached notes when validation fails.
- Disconnect/withdrawal physically deletes the member's connection row and
  all encrypted notes even if health consent or encryption configuration is
  unavailable. The user should also revoke the personal key and remove the
  webhook in Pocket. A database compare-and-swap revision prevents in-flight
  responses from recreating a disconnected connection or approving stale notes.

## Provider contract and limitations

Official documentation reviewed 2026-12-21:

- https://docs.heypocketai.com/docs/api — Bearer personal keys and API base.
- https://docs.heypocketai.com/docs/api/recordings/list-recordings — paginated
  metadata; the provider response may include additional content transiently.
- https://docs.heypocketai.com/docs/api/recordings/get-recording-details — detail
  supports excluding transcript data and including summaries.
- https://docs.heypocketai.com/docs/api/webhooks — raw-body signature with
  timestamp, events, payload shape. **Current documentation says delivery is
  at-most-once with no retries**, unlike the October support email. Hence
  periodic/on-demand reconciliation is essential.

The REST example has a null summarizations field; the parser accepts the
documented webhook map's completed v2 markdown summary shape (camel/snake status
and summary ID). It fails closed on incompatible data. A real Pocket response
must be checked before general rollout. No consumer OAuth or provider key
revocation API is assumed. Personal keys may read broader data than selected
notes and may access shared recordings; only the bound owner is allowed by the
adapter. Confirm identity and personal-account scope with Pocket before adding
enterprise/family workflows.

A removed webhook or revoked API key does not necessarily send a push event.
While the panel is closed, lost webhook deliveries are reconciled only at the
next panel open; no always-on background synchronization is included. Users
must not rely on this tool as the sole store of important health information.
No family delegation, medical conclusions, clinical validation, AI Coach
processing or Enterprise feature is enabled. Backups/retention and local legal
requirements need review before onboarding real vulnerable adults.

## Configure in a test environment first

1. Apply `supabase/migrations/20261221_vital_id_pocket.sql` using the project's
   migration process. RLS enabled, no client grants/policies; service role only,
   member foreign key cascades on account deletion. Use staging: do not modify
   a live project to test.
2. Generate 32 random bytes in the deployment's secret manager, encode as
   Base64 and set the server secret `POCKET_ENCRYPTION_KEY` (never NEXT_PUBLIC,
   never commit, never paste into chat). The existing server Supabase credentials
   are required. Configuration is fail-closed; no in-memory fallback.
   Back up the encryption key securely; changing it without re-encrypting rows
   makes existing envelopes unreadable. Plan managed key rotation before scale.
3. Deploy the branch to a private preview using the established OpenNext /
   Cloudflare deployment process. Check CI lint/type/build and migration/RLS
   in a staging database (the focused local tests do not replace those checks).
4. Sign in as a test member with health-data consent. Open Connectors, connect
   an own Pocket Pro personal API key from Settings → Developer → API Keys.
   Test with a nonsensitive self-owned recording only.
5. Copy the unique callback URL shown in Vital ID to a personal Pocket webhook.
   Subscribe to summary.completed, summary.updated, summary.regenerated and
   recording.deleted. Disable transcript fields where Pocket permits. Store
   the generated signing secret in the Vital ID panel, not source control.
6. Verify a signed test/delivery. Browse, preview, approve one summary; check
   that the other user, demo account, share recipients, Coach and community
   cannot access it. Change the summary in Pocket; it must disappear until
   reapproved. Delete the recording; verify signed deletion and refresh.
   Revoke the key; verify the next check clears it and the local notes.
   Disconnect and verify the encrypted row is gone and stale webhook deliveries
   are rejected. Test a missed delivery, 429, malformed signature, browser
   account switch, Arabic RTL, and concurrent disconnect/import.
7. Confirm the actual REST summary shape, webhook deletion payload, and personal
   key binding with Pocket engineering if needed. Complete the privacy and
   deployment review. Only then enable production with its own secret.

## Verification

Run `npm run test:pocket` using Node 22.15+ (CI uses Node 22) or Node 24. This
runs focused domain tests and real route-handler tests with synthetic mocked
Pocket/Supabase/auth interfaces; it does not send any live recordings, manage
production infrastructure or verify RLS against a deployed database. The tests
also run as part of the existing isolation CI command.
