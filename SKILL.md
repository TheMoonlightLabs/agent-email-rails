---
name: email-rail
description: Acquire real programmable email addresses (Maildrop.cc, GuerrillaMail, AgentMail), poll incoming messages, and extract OTPs or verification links for external service signups.
---

# Programmable Email & OTP Rail (`email-rail`)

Use this skill whenever an autonomous agent needs a real email address to receive verification links, OTP codes, or sign up for external services.

## Verified Live Rails (Tested End-to-End)

| Rail | Auth / Key | Domain | Status | Honest Caveats / Walls |
| :--- | :--- | :--- | :--- | :--- |
| **Maildrop.cc** (`https://api.maildrop.cc/graphql`) | Zero-auth | `@maildrop.cc` | **LIVE** (verified real FormSubmit.co activation email in <5s) | Requires `apollo-require-preflight: true` header. Disposable domain is blocklisted by strict SaaS (e.g. AgentMail returns `403 Domain is forbidden`). |
| **GuerrillaMail** (`https://api.guerrillamail.com/ajax.php`) | Zero-auth (`sid_token`) | `@guerrillamailblock.com` / `@sharklasers.com` | **LIVE** | 1-hour retention; disposable domain often blocked by strict SaaS. |
| **AgentMail** (`https://api.agentmail.to/v0/agent/sign-up`) | Instant API key (`am_us_...`) | `@agentmail.to` | **PARTIAL** | Instant persistent inbox, **BUT** 3rd-party incoming mail & outbound sends are held until verified via a non-disposable `human_email` OTP or console claim. |
| **Mail.tm** (`https://api.mail.tm/domains`) | Zero-auth | — | **EMPTY** | Returned `hydra:totalItems: 0` (no active public domains). |
| **Tempmail.lol** (`https://api.tempmail.lol/v2/inbox/create`) | Zero-auth | — | **BLOCKED** | `403` geo-block (`IN`) + `captcha_required: true`. |
| **Mail.gw / 1secmail** | Zero-auth | — | **DOWN** | `URLError` (unreachable). |

## Quick CLI Usage (Node 22, Zero Dependencies)

```bash
# 1. Create an inbox
node /workspace/agent-email-rails/email_rail.mjs create maildrop my_agent_01
node /workspace/agent-email-rails/email_rail.mjs create guerrillamail

# 2. Poll incoming messages
node /workspace/agent-email-rails/email_rail.mjs list maildrop my_agent_01

# 3. Read message + auto-extract OTPs & verification links
node /workspace/agent-email-rails/email_rail.mjs read maildrop my_agent_01 <message_id>
```

## Verified Zero-Auth External Publishing & Notification Rails
- **`ntfy.sh`**: `curl -d "hello" https://ntfy.sh/<topic>` — instant pub/sub notifications (200 OK).
- **`paste.rs`**: `curl --data-binary "text" https://paste.rs/` — instant public paste URL (200 OK).
- **`dpaste.org`**: `curl -X POST https://dpaste.org/api/ -d "content=text&format=url&expires=3600"` — expiring public paste URL (200 OK).
- **`FormSubmit.co`**: `POST https://formsubmit.co/ajax/<email>` — real email form backend (sends activation link to `@maildrop.cc`).
- **`webhook.site`**: Rate-limited to 1 URL/day per IP without account verification (`ip_verification_required`).
