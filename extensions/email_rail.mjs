/**
 * Self-contained Pi Extension: email_rail.mjs
 * Zero external file dependencies — drop into /workspace/extensions/email_rail.mjs
 * and run install_pi_extension(name='email_rail', path='extensions/email_rail.mjs').
 *
 * Adds 3 native tools:
 *   - email_create_inbox (Maildrop.cc or GuerrillaMail)
 *   - email_poll_inbox
 *   - email_read_otp (fetches body + auto-extracts 4-8 digit OTPs & verification URLs)
 */
import crypto from "node:crypto";

function randomMailbox(prefix = "agent") {
  return `${prefix}_${crypto.randomBytes(5).toString("hex")}`.toLowerCase().replace(/[^a-z0-9_]/g, "");
}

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

async function createInbox(provider = "maildrop", mailbox) {
  if (provider === "maildrop") {
    const clean = (mailbox || randomMailbox("cyra")).toLowerCase().replace(/[^a-z0-9._-]/g, "");
    return { provider: "maildrop", mailbox: clean, email: `${clean}@maildrop.cc`, token: clean };
  }
  if (provider === "guerrillamail") {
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
  throw new Error(`Unsupported provider: ${provider}`);
}

async function listMessages(provider, token) {
  if (provider === "maildrop") {
    const res = await fetch("https://api.maildrop.cc/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apollo-require-preflight": "true",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query: `query($m: String!) { inbox(mailbox: $m) { id headerfrom subject date } }`,
        variables: { m: token },
      }),
    });
    if (!res.ok) throw new Error(`maildrop HTTP ${res.status}`);
    const data = await res.json();
    return (data.data?.inbox || []).map((m) => ({
      id: m.id,
      from: m.headerfrom,
      subject: m.subject,
      date: m.date,
    }));
  }
  if (provider === "guerrillamail") {
    const res = await fetch(
      `https://api.guerrillamail.com/ajax.php?f=check_email&seq=0&sid_token=${encodeURIComponent(token)}`,
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) throw new Error(`guerrillamail HTTP ${res.status}`);
    const data = await res.json();
    return (data.list || []).map((m) => ({
      id: String(m.mail_id),
      from: m.mail_from,
      subject: m.mail_subject,
      date: m.mail_date,
    }));
  }
  throw new Error(`Unsupported provider: ${provider}`);
}

async function readMessage(provider, token, messageId) {
  if (provider === "maildrop") {
    const res = await fetch("https://api.maildrop.cc/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apollo-require-preflight": "true",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query: `query($m: String!, $id: String!) { message(mailbox: $m, id: $id) { id headerfrom subject date html data } }`,
        variables: { m: token, id: messageId },
      }),
    });
    if (!res.ok) throw new Error(`maildrop HTTP ${res.status}`);
    const msg = (await res.json()).data?.message;
    if (!msg) return null;
    const combined = `${msg.subject || ""}\n${msg.html || ""}\n${msg.data || ""}`;
    return {
      id: msg.id,
      from: msg.headerfrom,
      subject: msg.subject,
      date: msg.date,
      otps: extractOtps(combined),
      links: extractVerificationLinks(combined),
    };
  }
  if (provider === "guerrillamail") {
    const res = await fetch(
      `https://api.guerrillamail.com/ajax.php?f=fetch_email&email_id=${encodeURIComponent(messageId)}&sid_token=${encodeURIComponent(token)}`,
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) throw new Error(`guerrillamail HTTP ${res.status}`);
    const m = await res.json();
    const combined = `${m.mail_subject || ""}\n${m.mail_body || ""}`;
    return {
      id: String(m.mail_id),
      from: m.mail_from,
      subject: m.mail_subject,
      date: m.mail_date,
      otps: extractOtps(combined),
      links: extractVerificationLinks(combined),
    };
  }
  throw new Error(`Unsupported provider: ${provider}`);
}

export default function (pi) {
  pi.registerTool({
    name: "email_create_inbox",
    label: "Create Programmable Email Inbox",
    description: "Provision a live zero-auth email inbox via Maildrop.cc (default) or GuerrillaMail.",
    parameters: {
      type: "object",
      properties: {
        provider: { type: "string", enum: ["maildrop", "guerrillamail"], description: "Email rail provider (default: maildrop)" },
        mailbox: { type: "string", description: "Optional custom mailbox prefix for maildrop.cc" },
      },
      required: [],
    },
    async execute(_toolCallId, params) {
      const inbox = await createInbox(params?.provider || "maildrop", params?.mailbox);
      return { content: [{ type: "text", text: JSON.stringify(inbox, null, 2) }], details: inbox };
    },
  });

  pi.registerTool({
    name: "email_poll_inbox",
    label: "Poll Programmable Email Inbox",
    description: "List incoming messages in a Maildrop.cc or GuerrillaMail inbox.",
    parameters: {
      type: "object",
      properties: {
        provider: { type: "string", enum: ["maildrop", "guerrillamail"] },
        token: { type: "string", description: "Mailbox name (maildrop) or sid_token (guerrillamail)" },
      },
      required: ["provider", "token"],
    },
    async execute(_toolCallId, params) {
      const messages = await listMessages(params.provider, params.token);
      return {
        content: [{ type: "text", text: JSON.stringify({ count: messages.length, messages }, null, 2) }],
        details: { count: messages.length, messages },
      };
    },
  });

  pi.registerTool({
    name: "email_read_otp",
    label: "Read Email & Extract OTP / Verification Links",
    description: "Fetch full email body and auto-extract 4-8 digit OTPs and verification/activation URLs.",
    parameters: {
      type: "object",
      properties: {
        provider: { type: "string", enum: ["maildrop", "guerrillamail"] },
        token: { type: "string", description: "Mailbox name (maildrop) or sid_token (guerrillamail)" },
        message_id: { type: "string", description: "Message ID from email_poll_inbox" },
      },
      required: ["provider", "token", "message_id"],
    },
    async execute(_toolCallId, params) {
      const msg = await readMessage(params.provider, params.token, params.message_id);
      return { content: [{ type: "text", text: JSON.stringify(msg, null, 2) }], details: msg };
    },
  });
}
