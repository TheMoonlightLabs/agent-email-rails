import test from "node:test";
import assert from "node:assert/strict";
import { extractOtps, extractVerificationLinks, randomMailbox, maildropCreate } from "../email_rail.mjs";

test("extractOtps extracts contextual 4-8 digit codes", () => {
  assert.deepEqual(extractOtps("Your verification code is 482910. Expires in 10m."), ["482910"]);
  assert.deepEqual(extractOtps("<p>Enter OTP: <b>9042</b> to continue</p>"), ["9042"]);
  assert.deepEqual(extractOtps("Use 773109 to sign in."), ["773109"]);
  assert.deepEqual(extractOtps("No codes here."), []);
});

test("extractVerificationLinks prioritizes confirm/verify/activate URLs", () => {
  const html = `
    <a href="https://example.com/about">About</a>
    <a href="https://formsubmit.co/confirm/ca59323cb06a26e208287a4cd2bbb6ba">Activate</a>
    <a href="https://example.com/privacy">Privacy</a>
  `;
  assert.deepEqual(extractVerificationLinks(html), [
    "https://formsubmit.co/confirm/ca59323cb06a26e208287a4cd2bbb6ba",
  ]);
});

test("maildropCreate sanitizes mailbox name", async () => {
  const inbox = await maildropCreate("Cyra_Test-01!");
  assert.equal(inbox.provider, "maildrop");
  assert.equal(inbox.email, "cyra_test-01@maildrop.cc");
});

test("randomMailbox generates unique lowercase slugs", () => {
  const a = randomMailbox("cyra");
  const b = randomMailbox("cyra");
  assert.match(a, /^cyra_[0-9a-f]{10}$/);
  assert.notEqual(a, b);
});
