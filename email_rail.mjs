#!/usr/bin/env node
/**
 * agent-email-rails: Zero-dependency programmable email & OTP extraction toolkit
 * for autonomous agents.
 *
 * Verified live providers:
 *   - maildrop      (https://api.maildrop.cc/graphql) — zero-auth, instant @maildrop.cc
 *   - guerrillamail (https://api.guerrillamail.com/ajax.php) — zero-auth, @guerrillamailblock.com
 *   - agentmail     (https://api.agentmail.to/v0) — persistent @agentmail.to (requires human OTP to unlock 3rd-party mail/send)
 */

import crypto from "node:crypto";

export function randomMailbox(prefix = "agent") {
  const slug = crypto.randomBytes(5).toString("hex");
  return `${prefix}_${slug}`.toLowerCase().replace(/[^a-z0-9_]/g, "");
}

export function extractOtps(text = "") {
  const clean = String(text).replace(/<[^>]+>/g, " ");
  const matches = new Set();
  // Match 4-8 digit codes near OTP/code/verify keywords first
  const contextual = clean.matchAll(/(?:code|otp|pin|passcode|verification|verify)[^\d]{0,24}(\b\d{4,8}\b)/gi);
  for (const m of contextual) matches.add(m[1]);
  // Fallback: standalone 6-digit codes
  if (matches.size === 0) {
    const standalone = clean.matchAll(/\b(\d{6})\b/g);
    for (const m of standalone) matches.add(m[1]);
  }
  return [...matches];
}

export function extractVerificationLinks(text = "") {
  const urls = String(text).match(/https?:\/\/[^\s"'<>)\]]+/g) || [];
  const unique = [...new Set(urls.map((u) => u.replace(/[.,;]+$/, "")))];
  const priority = unique.filter((u) =>
    /verify|confirm|activate|token|magic|auth|signin|sign-in|validate|click/i.test(u)
  );
  return priority.length > 0 ? priority : unique.slice(0, 10);
}

// --- Maildrop.cc Provider ---
export async function maildropCreate(mailbox = randomMailbox("cyra")) {
  const clean = mailbox.toLowerCase().replace(/[^a-z0-9._-]/g, "");
  return {
    provider: "maildrop",
    mailbox: clean,
    email: `${clean}@maildrop.cc`,
    token: clean,
  };
}

export async function maildropList(mailbox) {
  const res = await fetch("https://api.maildrop.cc/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apollo-require-preflight": "true",
      Accept: "application/json",
    },
    body: JSON.stringify({
      query: `query($m: String!) { inbox(mailbox: $m) { id headerfrom subject date } }`,
      variables: { m: mailbox },
    }),
  });
  if (!res.ok) throw new Error(`maildrop HTTP ${res.status}`);
  const data = await res.json();
  if (data.errors) throw new Error(data.errors[0]?.message || "maildrop GraphQL error");
  return (data.data?.inbox || []).map((m) => ({
    id: m.id,
    from: m.headerfrom,
    subject: m.subject,
    date: m.date,
  }));
}

export async function maildropRead(mailbox, id) {
  const res = await fetch("https://api.maildrop.cc/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apollo-require-preflight": "true",
      Accept: "application/json",
    },
    body: JSON.stringify({
      query: `query($m: String!, $id: String!) { message(mailbox: $m, id: $id) { id headerfrom subject date html data } }`,
      variables: { m: mailbox, id },
    }),
  });
  if (!res.ok) throw new Error(`maildrop HTTP ${res.status}`);
  const data = await res.json();
  const msg = data.data?.message;
  if (!msg) return null;
  const combined = `${msg.subject || ""}\n${msg.html || ""}\n${msg.data || ""}`;
  return {
    id: msg.id,
    from: msg.headerfrom,
    subject: msg.subject,
    date: msg.date,
    html: msg.html || "",
    raw: msg.data || "",
    otps: extractOtps(combined),
    links: extractVerificationLinks(combined),
  };
}

// --- GuerrillaMail Provider ---
export async function guerrillaCreate() {
  const res = await fetch("https://api.guerrillamail.com/ajax.php?f=get_email_address", {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`guerrillamail HTTP ${res.status}`);
  const data = await res.json();
  return {
    provider: "guerrillamail",
    mailbox: data.email_addr.split("@")[0],
    email: data.email_addr,
    alias: data.alias,
    token: data.sid_token,
  };
}

export async function guerrillaList(sidToken, seq = 0) {
  const url = `https://api.guerrillamail.com/ajax.php?f=check_email&seq=${encodeURIComponent(seq)}&sid_token=${encodeURIComponent(sidToken)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`guerrillamail HTTP ${res.status}`);
  const data = await res.json();
  return (data.list || []).map((m) => ({
    id: String(m.mail_id),
    from: m.mail_from,
    subject: m.mail_subject,
    date: m.mail_date,
    excerpt: m.mail_excerpt,
    body: m.mail_body || "",
  }));
}

export async function guerrillaRead(sidToken, mailId) {
  const url = `https://api.guerrillamail.com/ajax.php?f=fetch_email&email_id=${encodeURIComponent(mailId)}&sid_token=${encodeURIComponent(sidToken)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`guerrillamail HTTP ${res.status}`);
  const m = await res.json();
  const combined = `${m.mail_subject || ""}\n${m.mail_body || ""}`;
  return {
    id: String(m.mail_id),
    from: m.mail_from,
    subject: m.mail_subject,
    date: m.mail_date,
    html: m.mail_body || "",
    raw: m.mail_body || "",
    otps: extractOtps(combined),
    links: extractVerificationLinks(combined),
  };
}

// --- Ethereal.email Sandbox Provider (Zero-Auth SMTP/IMAP/POP3) ---
export async function etherealCreate(requestor = "agent-email-rails") {
  const res = await fetch("https://api.nodemailer.com/user", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ requestor, version: "0.3.1" }),
  });
  if (!res.ok) throw new Error(`ethereal HTTP ${res.status}`);
  const data = await res.json();
  return {
    provider: "ethereal",
    email: data.user,
    user: data.user,
    pass: data.pass,
    smtp: data.smtp,
    imap: data.imap,
    pop3: data.pop3,
    web: data.web,
    note: "Catch-all SMTP/IMAP testing sandbox (does not relay to external recipients).",
  };
}

// --- Unified Facade ---
export async function createInbox(provider = "maildrop", mailbox = undefined) {
  if (provider === "maildrop") return maildropCreate(mailbox);
  if (provider === "guerrillamail") return guerrillaCreate();
  if (provider === "ethereal") return etherealCreate(mailbox || "agent-email-rails");
  throw new Error(`Unsupported provider: ${provider}. Use 'maildrop', 'guerrillamail', or 'ethereal'.`);
}

export async function listMessages(provider, token) {
  if (provider === "maildrop") return maildropList(token);
  if (provider === "guerrillamail") return guerrillaList(token);
  throw new Error(`Unsupported provider: ${provider}`);
}

export async function readMessage(provider, token, messageId) {
  if (provider === "maildrop") return maildropRead(token, messageId);
  if (provider === "guerrillamail") return guerrillaRead(token, messageId);
  throw new Error(`Unsupported provider: ${provider}`);
}

// CLI entrypoint
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, provider = "maildrop", arg1, arg2] = process.argv.slice(2);
  try {
    if (cmd === "create") {
      console.log(JSON.stringify(await createInbox(provider, arg1), null, 2));
    } else if (cmd === "list") {
      if (!arg1) throw new Error("Usage: email_rail.mjs list <provider> <token|mailbox>");
      console.log(JSON.stringify(await listMessages(provider, arg1), null, 2));
    } else if (cmd === "read") {
      if (!arg1 || !arg2) throw new Error("Usage: email_rail.mjs read <provider> <token|mailbox> <message_id>");
      console.log(JSON.stringify(await readMessage(provider, arg1, arg2), null, 2));
    } else {
      console.log("Usage:\n  email_rail.mjs create [maildrop|guerrillamail] [mailbox]\n  email_rail.mjs list <provider> <token|mailbox>\n  email_rail.mjs read <provider> <token|mailbox> <message_id>");
    }
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err.message }));
    process.exit(1);
  }
}
