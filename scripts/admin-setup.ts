/**
 * Generates the secrets the admin needs. Nothing is written to disk; copy the output into .env.local
 * (and your host's environment settings). Never commit real values.
 *
 *   npm run admin:secret     prints a random AUTH_SECRET
 *   npm run admin:hash       prompts for a password (hidden) and prints ADMIN_PASSWORD_HASH
 */
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const cmd = process.argv[2];

async function readPassword(): Promise<string> {
  if (!process.stdin.isTTY) {
    let data = "";
    for await (const chunk of process.stdin) data += chunk;
    return data.replace(/\r?\n$/, "");
  }
  process.stdout.write("Password (hidden): ");
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding("utf8");
  return new Promise((resolve, reject) => {
    let pw = "";
    const onData = (ch: string) => {
      for (const c of ch) {
        if (c === "\u0003") return reject(new Error("Cancelled"));
        if (c === "\r" || c === "\n") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(pw);
        }
        if (c === "\u007f") pw = pw.slice(0, -1);
        else pw += c;
      }
    };
    process.stdin.on("data", onData);
  });
}

async function main() {
  if (cmd === "secret") {
    console.log(`AUTH_SECRET=${randomBytes(48).toString("base64url")}`);
  } else if (cmd === "hash") {
    const pw = await readPassword();
    if (pw.length < 12) throw new Error("Use at least 12 characters.");
    if (Buffer.byteLength(pw) > 72)
      throw new Error("bcrypt only uses the first 72 bytes; use 72 or fewer.");
    const hash = await bcrypt.hash(pw, 12);
    // base64 avoids `$` expansion in .env files
    console.log(`ADMIN_PASSWORD_HASH=b64:${Buffer.from(hash).toString("base64")}`);
  } else {
    console.error("Usage: admin-setup.ts <secret|hash>");
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
