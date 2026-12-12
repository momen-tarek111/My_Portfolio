import type { OutgoingEmail, SendResult } from "@/lib/contact/email";
import type { NotificationType } from "@/lib/validation/subscriber";

/**
 * Sends one publication to every confirmed subscriber, at most once each.
 * A log row is "claimed" (unique per type + entity + subscriber) BEFORE the email goes out, so two overlapping
 * runs can't both send. Failed or skipped rows (and rows stuck pending after a crash) can be retried later.
 */
export type Recipient = { id: string; email: string };
export type FinishResult = {
  status: "sent" | "failed" | "skipped";
  providerMessageId?: string;
  error?: string;
};

export interface NotifyStore {
  listConfirmed(limit: number): Promise<Recipient[]>;
  claim(
    key: { type: NotificationType; entityId: string; label: string },
    subscriberId: string,
    now: Date,
  ): Promise<boolean>;
  finish(
    key: { type: NotificationType; entityId: string },
    subscriberId: string,
    result: FinishResult,
    now: Date,
  ): Promise<void>;
}

export const MAX_RECIPIENTS = 500;

export type NotifySummary = {
  recipients: number;
  sent: number;
  failed: number;
  skipped: number;
  alreadyNotified: number;
};

export async function notifySubscribers(o: {
  type: NotificationType;
  entityId: string;
  label: string;
  store: NotifyStore;
  build: (r: Recipient) => OutgoingEmail;
  send: (mail: OutgoingEmail) => Promise<SendResult>;
  now?: () => Date;
  delayMs?: number;
}): Promise<NotifySummary> {
  const now = o.now ?? (() => new Date());
  const recipients = await o.store.listConfirmed(MAX_RECIPIENTS);
  const sum: NotifySummary = {
    recipients: recipients.length,
    sent: 0,
    failed: 0,
    skipped: 0,
    alreadyNotified: 0,
  };
  const key = { type: o.type, entityId: o.entityId };
  for (const r of recipients) {
    if (!(await o.store.claim({ ...key, label: o.label }, r.id, now()))) {
      sum.alreadyNotified++;
      continue;
    }
    let result: FinishResult;
    try {
      const res = await o.send(o.build(r));
      result = { status: res.status, providerMessageId: res.id, error: res.detail };
    } catch {
      result = { status: "failed", error: "Unexpected error while sending" };
    }
    await o.store.finish(key, r.id, result, now());
    sum[result.status]++;
    if (o.delayMs) await new Promise((res) => setTimeout(res, o.delayMs));
  }
  return sum;
}
