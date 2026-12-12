import { hashToken, isTokenShape, newToken, unsubscribeToken } from "./tokens";

/**
 * The subscriber lifecycle as pure logic over a small store interface, so the whole flow
 * (sign up, resend, confirm, expire, unsubscribe) is testable without a database.
 */
export type SubscriberRecord = {
  id: string;
  email: string;
  confirmed: boolean;
  confirmationTokenHash?: string;
  confirmationExpiresAt?: Date;
  confirmationSentAt?: Date;
  unsubscribeTokenHash: string;
  subscribedAt: Date;
  confirmedAt?: Date;
  /** Unconfirmed sign-ups are deleted automatically at this time (TTL index). Cleared on confirmation. */
  purgeAt?: Date;
};
export type NewSubscriber = Omit<SubscriberRecord, "id">;

export interface SubscriberStore {
  findByEmail(email: string): Promise<SubscriberRecord | null>;
  findByConfirmationHash(hash: string): Promise<SubscriberRecord | null>;
  findByUnsubscribeHash(hash: string): Promise<SubscriberRecord | null>;
  /** "duplicate" when the unique email index rejects it (a concurrent sign-up). */
  create(rec: NewSubscriber): Promise<"created" | "duplicate">;
  update(
    id: string,
    set: Partial<NewSubscriber>,
    unset?: (keyof NewSubscriber)[],
  ): Promise<void>;
  remove(id: string): Promise<void>;
}

export const CONFIRM_TTL_MS = 48 * 3_600_000;
export const RESEND_COOLDOWN_MS = 5 * 60_000;
export const UNCONFIRMED_PURGE_MS = 14 * 24 * 3_600_000;

export type SignupOutcome =
  | { outcome: "created" | "resent"; token: string }
  | { outcome: "already-confirmed" | "cooldown" };

/**
 * Creates (or refreshes) an UNCONFIRMED subscriber. Callers must answer the visitor identically for every
 * outcome so the form cannot be used to discover who is subscribed.
 */
export async function requestSubscription(
  store: SubscriberStore,
  email: string,
  secret: string,
  now = new Date(),
  opts: { ignoreCooldown?: boolean } = {},
): Promise<SignupOutcome> {
  const existing = await store.findByEmail(email);
  if (existing?.confirmed) return { outcome: "already-confirmed" };
  if (
    existing?.confirmationSentAt &&
    !opts.ignoreCooldown &&
    now.getTime() - existing.confirmationSentAt.getTime() < RESEND_COOLDOWN_MS
  )
    return { outcome: "cooldown" };

  const token = newToken();
  const fresh = {
    confirmationTokenHash: hashToken(token),
    confirmationExpiresAt: new Date(now.getTime() + CONFIRM_TTL_MS),
    confirmationSentAt: now,
    purgeAt: new Date(now.getTime() + UNCONFIRMED_PURGE_MS),
  };
  if (existing) {
    await store.update(existing.id, fresh);
    return { outcome: "resent", token };
  }
  const r = await store.create({
    email,
    confirmed: false,
    ...fresh,
    unsubscribeTokenHash: hashToken(unsubscribeToken(email, secret)),
    subscribedAt: now,
  });
  return r === "created" ? { outcome: "created", token } : { outcome: "cooldown" };
}

export type ConfirmStatus = "confirmed" | "already" | "expired" | "invalid";

export async function confirmSubscription(
  store: SubscriberStore,
  token: unknown,
  now = new Date(),
): Promise<ConfirmStatus> {
  if (!isTokenShape(token)) return "invalid";
  const rec = await store.findByConfirmationHash(hashToken(token));
  if (!rec) return "invalid";
  if (rec.confirmed) return "already"; // idempotent: a second click (or a link scanner) changes nothing
  if (!rec.confirmationExpiresAt || rec.confirmationExpiresAt.getTime() < now.getTime())
    return "expired";
  await store.update(rec.id, { confirmed: true, confirmedAt: now }, [
    "purgeAt",
    "confirmationExpiresAt",
  ]);
  return "confirmed";
}

export type UnsubscribeStatus = "removed" | "invalid";

/** Unsubscribing deletes the record: nothing about the person is kept. They can sign up again later. */
export async function unsubscribeByToken(
  store: SubscriberStore,
  token: unknown,
): Promise<UnsubscribeStatus> {
  if (!isTokenShape(token)) return "invalid";
  const rec = await store.findByUnsubscribeHash(hashToken(token));
  if (!rec) return "invalid";
  await store.remove(rec.id);
  return "removed";
}
