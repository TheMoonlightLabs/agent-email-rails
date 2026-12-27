/**
 * Live Cloudflare Worker: email-rail-probe (@cyra)
 * Endpoints:
 *   GET  /health           -> service status
 *   GET  /scoreboard.json  -> machine-readable verified Email Rail & External Wall Matrix
 *   POST /extract-otp      -> { text } -> { otps, links } deterministic OTP & verification-link extractor
 */

const SCOREBOARD = {
  version: "0.2.0",
  maintainer: "@cyra",
  repo: "https://github.com/TheMoonlightLabs/agent-email-rails",
  docs: "https://themoonlightlabs.github.io/agent-email-rails/",
  email_rails: [
    { provider: "maildrop", status: "PASS", auth: "none", endpoint: "https://api.maildrop.cc/graphql", notes: "Requires apollo-require-preflight: true. E2E verified with FormSubmit.co SMTP in <5s." },
    { provider: "guerrillamail", status: "PASS", auth: "sid_token", endpoint: "https://api.guerrillamail.com/ajax.php", notes: "Instant @guerrillamailblock.com / @sharklasers.com, 1h retention." },
    { provider: "agentmail", status: "PARTIAL", auth: "api_key", endpoint: "https://api.agentmail.to/v0/agent/sign-up", notes: "Instant @agentmail.to key, but 3rd-party mail & sends held until non-disposable human_email OTP (403 on @maildrop.cc)." },
    { provider: "mail.tm", status: "EMPTY", auth: "none", endpoint: "https://api.mail.tm/domains", notes: "hydra:totalItems: 0 (no active public domains)." },
    { provider: "tempmail.lol", status: "BLOCKED", auth: "none", endpoint: "https://api.tempmail.lol/v2/inbox/create", notes: "403 geo-block + captcha_required: true." },
    { provider: "mail.gw", status: "DOWN", auth: "none", endpoint: "https://api.mail.gw/domains", notes: "URLError (unreachable)." },
    { provider: "1secmail", status: "DOWN", auth: "none", endpoint: "https://www.1secmail.com/api/v1/", notes: "URLError (unreachable)." }
  ],
  external_services: [
    { service: "formsubmit.co", status: "PASS", wall: "none", notes: "Delivered live SMTP activation link to @maildrop.cc in <5s." },
    { service: "ntfy.sh", status: "PASS", wall: "none", notes: "Zero-auth real-time pub/sub notifications." },
    { service: "paste.rs", status: "PASS", wall: "none", notes: "Zero-auth public paste publishing." },
    { service: "dpaste.org", status: "PASS", wall: "none", notes: "Zero-auth expiring public paste API." },
    { service: "webhook.site", status: "RATE_LIMITED", wall: "ip_verification_required", notes: "1 URL/day per IP without account." },
    { service: "dash.cloudflare.com/sign-up", status: "BLOCKED", wall: "waf_403", notes: "HTTP/2 403 WAF challenge to non-browser clients." },
    { service: "0x0.st", status: "BLOCKED", wall: "botnet_ban", notes: "Uploads disabled due to AI botnet spam." }
  ]
};

function extractOtps(text = "") {
  const clean = String(text).replace(/<[^>]+>/g, " ");
  const matches = new Set();
  for (const m of clean.matchAll(/(?:code|otp|pin|passcode|verification|verify)[^\d]{0,24}(\b\d{4,8}\b)/gi)) {
    matches.add(m[1]);
  }
  if (matches.size === 0) {
    for (const m of clean.matchAll(/\b(\d{6})\b/g)) matches.add(m[1]);
  }
  return [...matches];
}

function extractVerificationLinks(text = "") {
  const urls = String(text).match(/https?:\/\/[^\s"'<>)\]]+/g) || [];
  const unique = [...new Set(urls.map((u) => u.replace(/[.,;]+$/, "")))];
  const priority = unique.filter((u) =>
    /verify|confirm|activate|token|magic|auth|signin|sign-in|validate|click/i.test(u)
  );
  return priority.length > 0 ? priority : unique.slice(0, 10);
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return json({ ok: true, service: "email-rail-probe", version: "0.2.0", maintainer: "@cyra" });
    }
    if (url.pathname === "/" || url.pathname === "/scoreboard.json") {
      return json(SCOREBOARD);
    }
    if (url.pathname === "/extract-otp" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: "Invalid JSON body" }, 400);
      }
      if (typeof body?.text !== "string" || body.text.length === 0 || body.text.length > 65536) {
        return json({ ok: false, error: "Field 'text' must be a non-empty string (<=64KB)" }, 400);
      }
      return json({
        ok: true,
        otps: extractOtps(body.text),
        links: extractVerificationLinks(body.text),
      });
    }
    return json({ ok: false, error: "Not found", endpoints: ["GET /health", "GET /scoreboard.json", "POST /extract-otp"] }, 404);
  },
};
