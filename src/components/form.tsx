"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import type { FormState } from "@/lib/form-state";

type Action = (state: FormState, form: FormData) => Promise<FormState>;
const Context = createContext<{ state: FormState; pending: boolean }>({ state: {}, pending: false });

export function ActionForm({
  action,
  children,
  className = "space-y-5",
  resetOnSuccess = false,
  confirm: question,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
    if (state.errors) ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state, resetOnSuccess]);

  return (
    <Context value={{ state, pending }}>
      <form
        ref={ref}
        action={dispatch}
        // Dikirim manual agar isian tidak dikosongkan React saat ada kesalahan.
        onSubmit={(e) => {
          e.preventDefault();
          if (pending || (question && !window.confirm(question))) return;
          const data = new FormData(e.currentTarget);
          startTransition(() => dispatch(data));
        }}
        className={className}
      >
        {children}
        <div aria-live="polite" className="empty:hidden basis-full">
          {state.message && (
            <p className={`text-sm ${state.ok ? "text-pine-700" : "text-red-700"}`}>{state.message}</p>
          )}
          {state.secret && (
            <div className="mt-2 rounded-lg border border-tag-300 bg-tag-50 p-3 text-sm">
              Kata sandi sementara: <strong className="select-all font-mono text-base">{state.secret}</strong>
              <p className="mt-1 text-ink-600">Catat sekarang, kata sandi ini hanya tampil sekali. Pengguna wajib menggantinya saat pertama masuk.</p>
            </div>
          )}
        </div>
      </form>
    </Context>
  );
}

function Wrap({ label, name, hint, children }: { label: string; name: string; hint?: string; children: (p: ControlProps) => ReactNode }) {
  const id = useId();
  const error = useContext(Context).state.errors?.[name];
  const note = error ?? hint;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children({ id, name, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-n` : undefined })}
      {note && <p id={`${id}-n`} className={`mt-1 text-sm ${error ? "text-red-700" : "text-ink-600"}`}>{note}</p>}
    </div>
  );
}
type ControlProps = { id: string; name: string; "aria-invalid"?: true; "aria-describedby"?: string };
type Base = { label: string; name: string; hint?: string };

export function Field({ label, name, hint, ...rest }: Base & ComponentProps<"input">) {
  return <Wrap {...{ label, name, hint }}>{(p) => <input className="control" {...rest} {...p} />}</Wrap>;
}
export function TextArea({ label, name, hint, ...rest }: Base & ComponentProps<"textarea">) {
  return <Wrap {...{ label, name, hint }}>{(p) => <textarea rows={3} className="control" {...rest} {...p} />}</Wrap>;
}
export function Select({ label, name, hint, children, ...rest }: Base & ComponentProps<"select">) {
  return <Wrap {...{ label, name, hint }}>{(p) => <select className="control" {...rest} {...p}>{children}</select>}</Wrap>;
}
export function Check({ label, ...rest }: { label: string } & ComponentProps<"input">) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
      <input type="checkbox" className="size-5 accent-pine-700" {...rest} />
      {label}
    </label>
  );
}
export function Submit({ children, variant = "primary" }: { children: ReactNode; variant?: "primary" | "quiet" | "danger" }) {
  const { pending } = useContext(Context);
  return (
    <button type="submit" aria-disabled={pending} className={`btn btn-${variant}`}>
      {pending ? "Memproses…" : children}
    </button>
  );
}
