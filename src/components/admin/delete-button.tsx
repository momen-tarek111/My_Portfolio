"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

function Confirm({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      loading={pending}
      className="bg-red-600 text-white hover:bg-red-700 hover:opacity-100"
    >
      {label}
    </Button>
  );
}

export function DeleteButton({
  action,
  itemName,
  kind,
}: {
  action: () => Promise<void>;
  itemName: string;
  kind: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => setOpen(true)}
        className="border-red-500/50 text-red-500 hover:border-red-500 hover:text-red-500"
      >
        Delete {kind}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Delete ${kind}?`}>
        <p className="text-muted">
          “{itemName}” will be removed from the site and the database. This can&apos;t be
          undone.
        </p>
        <form action={action} className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Confirm label={`Delete ${kind}`} />
        </form>
      </Modal>
    </>
  );
}
