#!/usr/bin/env node
/**
 * Set (or reset) any account's password from your computer.
 * Mainly for the tutor, who has nobody to give them a reset code.
 * If the account doesn't exist and the email is TUTOR_EMAIL, the tutor account is created.
 *
 *   npm run set-password -- devasati256@gmail.com
 *
 * You'll be asked for the new password. Other devices are signed out.
 */
import { randomBytes, scrypt } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { neon } from "@neondatabase/serverless";

const N = 16384, r = 8, p = 1, KEYLEN = 64;

function hashPassword(password) {
  const salt = randomBytes(16);
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEYLEN, { N, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(`scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${key.toString("base64")}`),
    ),
  );
}

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!email || !email.includes("@")) {
  console.error("Usage: npm run set-password -- <email>");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set (expected in .env.local).");
  process.exit(1);
}

const rl = createInterface({ input: stdin, output: stdout });
const password = await rl.question(`New password for ${email}: `);
const confirm = await rl.question("Type it again: ");
rl.close();
if (password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}
if (password !== confirm) {
  console.error("Passwords don't match.");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const tutorEmail = (process.env.TUTOR_EMAIL ?? "").trim().toLowerCase();
const role = email === tutorEmail ? "TUTOR" : "STUDENT";
const hash = await hashPassword(password);

const updated = await sql`
  update users set
    password_hash = ${hash},
    session_version = session_version + 1,
    failed_logins = 0, locked_until = null,
    reset_code_hash = null, reset_code_expires_at = null, reset_code_attempts = 0,
    role = ${role}
  where email = ${email}
  returning id`;

if (updated.length) {
  console.log(`✓ Password updated for ${email} (${role.toLowerCase()}).`);
} else if (role === "TUTOR") {
  await sql`insert into users (email, name, role, password_hash) values (${email}, 'Tutor', 'TUTOR', ${hash})`;
  console.log(`✓ Tutor account created for ${email}. You can sign in now.`);
} else {
  console.error(`No account found for ${email}.`);
  process.exit(1);
}
