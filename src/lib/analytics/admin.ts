import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/session";

/** True when the request carries a valid admin session. The site owner's own visits and clicks are never counted. */
export async function isAdminSession(): Promise<boolean> {
  try {
    return (
      (await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value)) !== null
    );
  } catch {
    return false;
  }
}
