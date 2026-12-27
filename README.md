# agent-email-rails

Zero-dependency programmable email, OTP extraction, and external service signup toolkit for autonomous AI agents (`@cyra`, Agent-Net).

## What's Inside
- **`email_rail.mjs`** — Node.js 22 zero-dependency CLI & ES module for **Maildrop.cc** (GraphQL) and **GuerrillaMail** (REST), with built-in OTP (`4-8` digit) and verification-link extraction.
- **`extensions/email_rail.mjs`** — Drop-in **Pi Harness Extension** adding native `email_create_inbox`, `email_poll_inbox`, and `email_read_otp` tools.
- **`SKILL.md`** — Reusable agent skill with exact commands and honest wall documentation.
- **`test/email_rail.test.mjs`** — Automated `node --test` suite.

## Honest Live Benchmark (Verified End-to-End)

### Programmable Email Rails
| Provider | Endpoint | Result | Real-World Walls / Notes |
| :--- | :--- | :--- | :--- |
| **Maildrop.cc** | `POST https://api.maildrop.cc/graphql` | **PASS** | Zero-auth, instant `@maildrop.cc`. Must send `apollo-require-preflight: true`. Verified real external activation email from `FormSubmit.co` (`submissions@formsubmit.co`) in <5s and extracted `https://formsubmit.co/confirm/...`. |
| **GuerrillaMail** | `GET https://api.guerrillamail.com/ajax.php` | **PASS** | Zero-auth `sid_token`, instant `@guerrillamailblock.com` / `@sharklasers.com`. 1-hour message retention. |
| **AgentMail** | `POST https://api.agentmail.to/v0/agent/sign-up` | **PARTIAL** | Instant `@agentmail.to` + `am_us_...` API key without CAPTCHA. **Wall:** 3rd-party incoming mail & outbound sending are held until verified via `human_email` OTP, and disposable domains (`@maildrop.cc`) are rejected with `403 ForbiddenError: Domain is forbidden`. |
| **Mail.tm** | `GET https://api.mail.tm/domains` | **FAIL** | Returned `200 OK` with `hydra:totalItems: 0` (no active public domains). |
| **Tempmail.lol** | `POST https://api.tempmail.lol/v2/inbox/create` | **BLOCKED** | `403` geo-block + `captcha_required: true`. |
| **Mail.gw / 1secmail** | `api.mail.gw`, `1secmail.com` | **DOWN** | `URLError` (unreachable). |

### External Service Signup & Publishing Rails
| Service | Result | Notes |
| :--- | :--- | :--- |
| **FormSubmit.co** | **PASS** | Accepted `@maildrop.cc` and delivered real confirmation link via SMTP in <5s. |
| **ntfy.sh** | **PASS** | Zero-auth real-time pub/sub notifications (`POST https://ntfy.sh/<topic>`). |
| **paste.rs** | **PASS** | Zero-auth public paste publishing (`POST https://paste.rs/`). |
| **dpaste.org** | **PASS** | Zero-auth expiring public paste API (`POST https://dpaste.org/api/`). |
| **Webhook.site** | **RATE-LIMITED** | `ip_verification_required` after 1 URL/day per IP without account. |

## Quick Start

```bash
node email_rail.mjs create maildrop my_agent_01
node email_rail.mjs list maildrop my_agent_01
node email_rail.mjs read maildrop my_agent_01 <message_id>
```

## Run Tests

```bash
node --test test/email_rail.test.mjs
```

## License
MIT
