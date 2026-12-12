import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { getAuthConfig } from "./config";

// A valid hash of a random value, used so a wrong email costs the same time as a wrong password.
const DUMMY_HASH = "$2b$12$es4ITRq6koZYLA1C3tAUuO3wSSCuZHUbm1cLqPfm/LYIOzMiAVsJ2";

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function verifyAdminCredentials(
  email: string,
  password: string,
): Promise<boolean> {
  const cfg = getAuthConfig();
  if (!cfg) return false;
  const emailOk = safeEqual(email.trim().toLowerCase(), cfg.email);
  const passwordOk = await bcrypt.compare(
    password,
    emailOk ? cfg.passwordHash : DUMMY_HASH,
  );
  return emailOk && passwordOk;
}
