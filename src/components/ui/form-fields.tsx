import { useId } from "react";
import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils/cn";

const control =
  "border-line bg-bg-2 text-fg placeholder:text-muted w-full rounded-md border px-3 transition-colors hover:border-muted focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2 aria-[invalid=true]:border-red-500 disabled:opacity-50";

type FieldProps = { label: string; hint?: string; error?: string };

function Field({
  id,
  label,
  hint,
  error,
  children,
}: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-msg`} role="alert" className="text-sm text-red-500">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-msg`} className="text-muted text-sm">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const describe = (id: string, f: FieldProps) =>
  f.error || f.hint ? `${id}-msg` : undefined;

export function Input({
  label,
  hint,
  error,
  className,
  ...rest
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={describe(id, { label, hint, error })}
        className={cn(control, "h-11", className)}
        {...rest}
      />
    </Field>
  );
}

export function Textarea({
  label,
  hint,
  error,
  className,
  ...rest
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        rows={5}
        aria-invalid={!!error}
        aria-describedby={describe(id, { label, hint, error })}
        className={cn(control, "min-h-28 py-2.5", className)}
        {...rest}
      />
    </Field>
  );
}

export function Select({
  label,
  hint,
  error,
  className,
  children,
  ...rest
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <select
        id={id}
        aria-invalid={!!error}
        aria-describedby={describe(id, { label, hint, error })}
        className={cn(control, "h-11", className)}
        {...rest}
      >
        {children}
      </select>
    </Field>
  );
}

export function Checkbox({
  label,
  name,
  defaultChecked,
  hint,
}: {
  label: string;
  name: string;
  defaultChecked?: boolean;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium"
      >
        <input
          id={id}
          name={name}
          type="checkbox"
          defaultChecked={defaultChecked}
          className="border-line bg-bg-2 accent-accent h-5 w-5 rounded"
        />
        {label}
      </label>
      {hint && <p className="text-muted text-sm">{hint}</p>}
    </div>
  );
}
