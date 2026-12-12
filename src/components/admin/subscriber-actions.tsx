"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { resendConfirmation } from "@/lib/admin/subscribers-actions";
import { DeleteButton } from "./delete-button";

export function SubscriberActions({
  id,
  email,
  confirmed,
  remove,
}: {
  id: string;
  email: string;
  confirmed: boolean;
  remove: () => Promise<void>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const resend = () =>
    start(async () => {
      const r = await resendConfirmation(id);
      if (r.ok) {
        toast("Confirmation email sent.", "success");
        router.refresh();
      } else toast(r.message ?? "Something went wrong.", "error");
    });
  return (
    <div className="flex flex-wrap gap-2">
      {!confirmed && (
        <Button variant="secondary" size="sm" loading={pending} onClick={resend}>
          Resend link
        </Button>
      )}
      <DeleteButton kind="subscriber" itemName={email} action={remove} />
    </div>
  );
}
