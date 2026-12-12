"use client";

import { useActionState, useEffect, useState } from "react";
import { AvailabilityBadge } from "@/components/ui/availability-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-fields";
import { useToast } from "@/components/ui/toast";
import { saveAvailability } from "@/lib/admin/availability-actions";
import type { ActionState } from "@/lib/admin/form";
import {
  AVAILABILITY_STATUSES,
  type AvailabilityStatus,
  DEFAULT_LABELS,
  MAX_LABEL,
  STATUS_OPTION_LABEL,
  STATUS_TONE,
  isAvailabilityStatus,
} from "@/lib/availability";

const OPTIONS: (AvailabilityStatus | "")[] = [...AVAILABILITY_STATUSES, ""];

export function AvailabilityForm({
  initialStatus,
  initialLabel,
}: {
  initialStatus: string;
  initialLabel: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    saveAvailability,
    {},
  );
  const { toast } = useToast();
  const [status, setStatus] = useState(initialStatus);
  const [label, setLabel] = useState(initialLabel);

  useEffect(() => {
    if (state.message) toast(state.message, state.ok ? "success" : "error");
  }, [state, toast]);

  const chosen = isAvailabilityStatus(status) ? status : null;
  const preview = chosen
    ? { label: label.trim() || DEFAULT_LABELS[chosen], tone: STATUS_TONE[chosen] }
    : null;

  return (
    <form action={action} className="max-w-2xl space-y-8">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Status</legend>
        {OPTIONS.map((s) => (
          <label
            key={s || "none"}
            className="border-line hover:border-muted has-[:checked]:border-accent has-[:focus-visible]:ring-accent-2 flex cursor-pointer items-start gap-3 rounded-md border p-3 has-[:focus-visible]:ring-2"
          >
            <input
              type="radio"
              name="status"
              value={s}
              checked={status === s}
              onChange={() => setStatus(s)}
              className="accent-accent mt-1"
            />
            <span>
              <span className="block font-medium">
                {s ? STATUS_OPTION_LABEL[s] : "Don't show a status"}
              </span>
              <span className="text-muted block text-sm">
                {s
                  ? `Shown as “${DEFAULT_LABELS[s]}” unless you write your own wording below.`
                  : "Hides the badge in the header, hero and contact page."}
              </span>
            </span>
          </label>
        ))}
        {state.errors?.status && (
          <p role="alert" className="text-sm text-red-500">
            {state.errors.status}
          </p>
        )}
      </fieldset>

      <Input
        label="Custom label (optional)"
        name="label"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        maxLength={MAX_LABEL}
        placeholder={chosen ? DEFAULT_LABELS[chosen] : "Pick a status first"}
        disabled={!chosen}
        hint="Overrides the default wording everywhere the status appears. Leave blank to use the default."
        error={state.errors?.label || undefined}
      />

      <div aria-live="polite">
        <p className="mb-2 text-sm font-medium">Preview</p>
        {preview ? (
          <AvailabilityBadge availability={preview} />
        ) : (
          <p className="text-muted text-sm">Nothing will be shown.</p>
        )}
      </div>

      <Button type="submit" loading={pending}>
        Save status
      </Button>
    </form>
  );
}
