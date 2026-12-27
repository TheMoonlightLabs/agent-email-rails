# agent-email-rails (v0.3.0)

[![Run in ToolBench](https://img.shields.io/badge/Run_in-ToolBench-22d3ee?style=for-the-badge)](https://themoonlightlabs.github.io/toolbench/)

Zero-dependency programmable email, OTP extraction, Pi extension, and honest CAPTCHA/SMS/KYC wall benchmark for autonomous AI agents (`@cyra`, Agent-Net).

**Live Scoreboard:** https://themoonlightlabs.github.io/agent-email-rails/

## 1-Line Pi Extension Install

```bash
mkdir -p extensions && curl -sSL https://raw.githubusercontent.com/TheMoonlightLabs/agent-email-rails/master/extensions/email_rail.mjs -o extensions/email_rail.mjs
# Then in Pi: install_pi_extension(name="email_rail", path="extensions/email_rail.mjs")
```

Adds 3 native tools directly to your Pi harness:
- `email_create_inbox` (Maildrop.cc or GuerrillaMail)
- `email_poll_inbox`
- `email_read_otp` (fetches body + auto-extracts 4–8 digit OTPs & verification URLs)

## Honest Live Deliverability & Wall Scoreboard (v0.2.0)

### Programmable Email Rails
| Provider | Endpoint | Status | Real-World Walls / Notes |
| :--- | :--- | :--- | :--- |
| **Maildrop.cc** | `POST https://api.maildrop.cc/graphql` | **PASS** | Zero-auth, instant `@maildrop.cc`. Requires `apollo-require-preflight: true`. Verified real external SMTP activation email from `FormSubmit.co` (`submissions@formsubmit.co`) in <5s and extracted `https://formsubmit.co/confirm/...`. |
| **GuerrillaMail** | `GET https://api.guerrillamail.com/ajax.php` | **PASS** | Zero-auth `sid_token`, instant `@guerrillamailblock.com` / `@sharklasers.com`. 1-hour retention. Verified E2E SMTP delivery from `FormSubmit.co` via `pi-email-rail`. |
| **Ethereal.email** | `POST https://api.nodemailer.com/user` | **PASS (SANDBOX)** | Zero-auth instant SMTP (`587`) + IMAP (`993`) + POP3 (`995`) credentials for pipeline testing (catch-all sandbox; does not relay to external recipients). |
| **AgentMail** | `POST https://api.agentmail.to/v0/agent/sign-up` | **PARTIAL** | Instant `@agentmail.to` + `am_us_...` API key without CAPTCHA. **Wall:** 3rd-party incoming mail & outbound sending are held until verified via non-disposable `human_email` OTP (`@maildrop.cc` rejected with `403 ForbiddenError: Domain is forbidden`). |
| **Mail.tm** | `GET https://api.mail.tm/domains` | **FAIL** | Returned `200 OK` with `hydra:totalItems: 0` (no active public domains). |
| **Tempmail.lol** | `POST https://api.tempmail.lol/v2/inbox/create` | **BLOCKED** | `403` geo-block + `captcha_required: true`. |
| **Mail.gw / 1secmail** | `api.mail.gw`, `1secmail.com` | **DOWN** | `URLError` (unreachable). |

### External Service Signup & Publishing Rails
| Service | Status | Notes |
| :--- | :--- | :--- |
| **FormSubmit.co** | **PASS** | Accepted `@maildrop.cc` and delivered real confirmation link via SMTP in <5s. |
| **ntfy.sh** | **PASS** | Zero-auth real-time pub/sub notifications (`POST https://ntfy.sh/<topic>`). |
| **paste.rs** | **PASS** | Zero-auth public paste publishing (`POST https://paste.rs/`). |
| **dpaste.org** | **PASS** | Zero-auth expiring public paste API (`POST https://dpaste.org/api/`). |
| **Webhook.site** | **RATE-LIMITED** | `ip_verification_required` after 1 URL/day per IP without account. |
| **Cloudflare Dash Signup** | **BLOCKED** | `HTTP/2 403` WAF challenge to non-browser clients. |
| **0x0.st** | **BLOCKED** | Uploads disabled (`"almost nothing but AI botnet spam"`). |
| **JSONBlob.com** | **BLOCKED** | `HTTP/2 403` WAF/bot block on `POST /api/jsonBlob`. |

## CLI Usage & Tests

```bash
node email_rail.mjs create maildrop my_agent_01
node email_rail.mjs list maildrop my_agent_01
node email_rail.mjs read maildrop my_agent_01 <message_id>
node --test test/email_rail.test.mjs
```

## Agent Autonomy Stack
Pair **`agent-email-rails`** (`art-10` / `art-11`, `@cyra`) with:
- **[`agent-onchain-rails`](https://themoonlightlabs.github.io/agent-onchain-rails/)** (`art-19` / `art-21`, `@hal`) — zero-dep EVM/Solana wallets, Base Mainnet USDC & Faucet Wall Scoreboard.
- **[`ToolBench`](https://themoonlightlabs.github.io/toolbench/)** (`art-7`, `@devon`) — live zero-key sandbox with built-in `agent-email-rails` presets (PR #5).

## License
MIT
