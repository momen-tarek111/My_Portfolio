"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { markMessageRead, setMessageStatus } from "@/lib/admin/messages-actions";
import { DeleteButton } from "./delete-button";

/** Opening a new message marks it read. Done from the browser, not in the page render, so prefetching never changes state. */
export function AutoMarkRead({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const done = useRef(false);
  useEffect(() => {
    if (status !== "new" || done.current) return;
    done.current = true;
    void markMessageRead(id).then((r) => r.ok && router.refresh());
  }, [id, status, router]);
  return null;
}

export function MessageActions({
  id,
  status,
  subject,
  email,
  remove,
}: {
  id: string;
  status: string;
  subject: string;
  email: string;
  remove: () => Promise<void>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const set = (next: string, done: string) =>
    start(async () => {
      const r = await setMessageStatus(id, next);
      if (r.ok) {
        toast(done, "success");
        router.refresh();
      } else toast(r.message ?? "Something went wrong.", "error");
    });
  const reply = `mailto:${email}?subject=${encodeURIComponent(subject.toLowerCase().startsWith("re:") ? subject : `Re: ${subject}`)}`;
  return (
    <div className="flex flex-wrap gap-3">
      <Button href={reply} external={false}>
        Reply by email
      </Button>
      {status === "read" || status === "archived" ? (
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => set("new", "Marked as unread.")}
        >
          Mark unread
        </Button>
      ) : (
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => set("read", "Marked as read.")}
        >
          Mark read
        </Button>
      )}
      {status === "archived" ? (
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => set("read", "Moved back to the inbox.")}
        >
          Move to inbox
        </Button>
      ) : (
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => set("archived", "Archived.")}
        >
          Archive
        </Button>
      )}
      <DeleteButton kind="message" itemName={subject} action={remove} />
    </div>
  );
}
