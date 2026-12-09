"use client";
import { useActionState, useEffect, useRef, useState } from "react";

export interface ActionResult {
  ok: boolean;
  message: string;
  secret?: string; // e.g. a temporary password, shown once
}
type Action = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;

/** A form wired to a server action, with pending state, a result message and optional confirm step. */
export function ActionForm({
  action,
  submitLabel,
  children,
  className,
  confirmLabel,
  danger,
  small,
  testId,
  resetOnSuccess = true,
}: {
  action: Action;
  submitLabel: string;
  children?: React.ReactNode;
  className?: string;
  confirmLabel?: string;
  danger?: boolean;
  small?: boolean;
  testId?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [confirming, setConfirming] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
    if (state) setConfirming(false);
  }, [state, resetOnSuccess]);
  const btn = `btn ${small ? "btn-sm" : ""} ${danger ? "btn-danger" : "btn-primary"}`;
  return (
    <form ref={ref} action={formAction} className={className} data-testid={testId}>
      {children}
      <div className="row wrap" style={{ gap: 6 }}>
        {confirmLabel && !confirming ? (
          // Distinct keys: React must not reuse this <button> as the submit button, or the
          // same click would submit the form before the user has confirmed.
          <button key="ask" type="button" className={`btn ${small ? "btn-sm" : ""}`} onClick={() => setConfirming(true)}>
            {submitLabel}
          </button>
        ) : (
          <>
            <button key="submit" type="submit" className={btn} disabled={pending} aria-busy={pending}>
              {pending ? "Working…" : confirmLabel ?? submitLabel}
            </button>
            {confirmLabel && (
              <button key="cancel" type="button" className={`btn ${small ? "btn-sm" : ""}`} onClick={() => setConfirming(false)}>
                Cancel
              </button>
            )}
          </>
        )}
      </div>
      {state && (
        <div className={`notice ${state.ok ? "notice-ok" : "notice-bad"} small`} role={state.ok ? "status" : "alert"} style={{ marginTop: 8 }} data-testid="action-result">
          {state.message}
          {state.secret && (
            <>
              {" "}
              <span className="secret" data-testid="secret">{state.secret}</span>
              <span className="xs muted" style={{ display: "block", marginTop: 4 }}>Share this temporary password privately. It won&apos;t be shown again.</span>
            </>
          )}
        </div>
      )}
    </form>
  );
}
