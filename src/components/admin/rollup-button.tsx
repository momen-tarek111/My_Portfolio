"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { runRollupNow } from "@/lib/admin/analytics-actions";

export function RollupButton({ days = 7 }: { days?: number }) {
  const [pending, start] = useTransition();
  const { toast } = useToast();
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      loading={pending}
      onClick={() =>
        start(async () => {
          const r = await runRollupNow(days);
          toast(r.message, r.ok ? "success" : "error");
          if (r.ok) router.refresh();
        })
      }
    >
      Recompute last {days} days
    </Button>
  );
}
