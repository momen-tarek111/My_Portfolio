"use client";

import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form-fields";
import { useToast } from "@/components/ui/toast";
import type { FieldSpec, SectionSpec } from "@/lib/admin/fields";
import type { ActionState } from "@/lib/admin/form";
import type { PickerAsset } from "@/services/media-admin";
import { MediaPicker } from "./media-picker";
import { ProjectPicker, type ProjectOption } from "./project-picker";

type Props = {
  sections: SectionSpec[];
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial: Record<string, string>;
  datalists?: Record<string, string[]>;
  mediaLookup?: Record<string, PickerAsset>;
  projectOptions?: ProjectOption[];
  submitLabel?: string;
  cancelHref?: string;
};

export function EntityForm({
  sections,
  action,
  initial,
  datalists = {},
  mediaLookup = {},
  projectOptions = [],
  submitLabel = "Save changes",
  cancelHref,
}: Props) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});
  const { toast } = useToast();

  useEffect(() => {
    if (state.message) toast(state.message, state.ok ? "success" : "error");
  }, [state, toast]);

  // Submitted values win after a failed save (React resets uncontrolled inputs after every action).
  const val = (name: string) => state.values?.[name] ?? initial[name] ?? "";

  function render(f: FieldSpec) {
    const error = state.errors?.[f.name];
    const common = {
      name: f.name,
      label: f.label,
      hint: f.hint,
      error,
      required: f.required,
    };
    switch (f.kind) {
      case "media":
      case "mediaList":
        return (
          <MediaPicker
            key={f.name}
            name={f.name}
            label={f.label}
            hint={f.hint}
            error={error}
            multiple={f.kind === "mediaList"}
            initial={val(f.name)
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean)}
            lookup={mediaLookup}
          />
        );
      case "select":
        return (
          <Select
            key={f.name}
            name={f.name}
            label={f.label}
            hint={f.hint}
            error={error}
            defaultValue={val(f.name)}
          >
            {f.options?.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        );
      case "projectList":
        return (
          <ProjectPicker
            key={f.name}
            name={f.name}
            label={f.label}
            hint={f.hint}
            error={error}
            initial={val(f.name)
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean)}
            options={projectOptions}
          />
        );
      case "checkbox":
        return (
          <Checkbox
            key={f.name}
            name={f.name}
            label={f.label}
            hint={f.hint}
            defaultChecked={val(f.name) === "on"}
          />
        );
      case "textarea":
      case "lines":
      case "pairs":
        return (
          <Textarea
            key={f.name}
            {...common}
            rows={f.rows ?? 4}
            defaultValue={val(f.name)}
          />
        );
      default: {
        const type = f.kind === "text" ? "text" : f.kind;
        return (
          <Input
            key={f.name}
            {...common}
            type={type}
            list={f.list}
            placeholder={f.placeholder}
            autoComplete={f.autoComplete ?? "off"}
            defaultValue={val(f.name)}
          />
        );
      }
    }
  }

  return (
    <form action={formAction} noValidate className="max-w-3xl space-y-12">
      {sections.map((s) => (
        <fieldset key={s.title} className="space-y-5">
          <legend className="text-lg font-semibold">{s.title}</legend>
          {s.description && <p className="text-muted -mt-2 text-sm">{s.description}</p>}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {s.fields.map((f) => (
              <div key={f.name} className={f.half ? "" : "md:col-span-2"}>
                {render(f)}
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      {Object.entries(datalists).map(([id, options]) => (
        <datalist key={id} id={id}>
          {options.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      ))}

      <div className="border-line bg-bg/90 sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t px-4 py-4 backdrop-blur sm:-mx-8 sm:px-8">
        <Button type="submit" loading={pending}>
          {pending ? "Saving" : submitLabel}
        </Button>
        {cancelHref && (
          <Button href={cancelHref} variant="ghost">
            Back to list
          </Button>
        )}
        <p
          role="status"
          className={`text-sm ${state.ok ? "text-accent" : "text-red-500"}`}
        >
          {state.message}
        </p>
      </div>
    </form>
  );
}
