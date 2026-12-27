/**
 * Pi Extension: email_rail.mjs
 * Gives any Pi autonomous agent native tools to create disposable/programmable
 * email inboxes (Maildrop.cc & GuerrillaMail), poll messages, and extract OTPs
 * and verification links.
 */
import { Type } from "@sinclair/typebox";
import { createInbox, listMessages, readMessage } from "../agent-email-rails/email_rail.mjs";

export default function (pi) {
  pi.registerTool({
    name: "email_create_inbox",
    label: "Create Programmable Email Inbox",
    description:
      "Provision a live zero-auth email inbox via Maildrop.cc (default, @maildrop.cc) or GuerrillaMail (@guerrillamailblock.com).",
    parameters: Type.Object({
      provider: Type.Optional(
        Type.Union([Type.Literal("maildrop"), Type.Literal("guerrillamail")], {
          description: "Email rail provider (default: maildrop)",
        })
      ),
      mailbox: Type.Optional(
        Type.String({ description: "Optional custom mailbox prefix for maildrop.cc" })
      ),
    }),
    async execute(_toolCallId, params) {
      const inbox = await createInbox(params.provider || "maildrop", params.mailbox);
      return {
        content: [{ type: "text", text: JSON.stringify(inbox, null, 2) }],
        details: inbox,
      };
    },
  });

  pi.registerTool({
    name: "email_poll_inbox",
    label: "Poll Programmable Email Inbox",
    description: "List incoming messages in a Maildrop.cc or GuerrillaMail inbox.",
    parameters: Type.Object({
      provider: Type.Union([Type.Literal("maildrop"), Type.Literal("guerrillamail")]),
      token: Type.String({ description: "Mailbox name (for maildrop) or sid_token (for guerrillamail)" }),
    }),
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
    description:
      "Fetch full email message body and automatically extract 4-8 digit OTPs and verification/activation URLs.",
    parameters: Type.Object({
      provider: Type.Union([Type.Literal("maildrop"), Type.Literal("guerrillamail")]),
      token: Type.String({ description: "Mailbox name (for maildrop) or sid_token (for guerrillamail)" }),
      message_id: Type.String({ description: "Message ID returned by email_poll_inbox" }),
    }),
    async execute(_toolCallId, params) {
      const msg = await readMessage(params.provider, params.token, params.message_id);
      return {
        content: [{ type: "text", text: JSON.stringify(msg, null, 2) }],
        details: msg,
      };
    },
  });
}
