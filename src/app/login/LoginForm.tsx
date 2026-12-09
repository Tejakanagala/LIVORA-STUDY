"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { SchoolIllustration } from "@/components/SchoolIllustration";
import type { SessionStudent } from "@/content/school/types";
import { setStudentNamespace } from "@/lib/storage/store";
import { applySeedIfEmpty, type DemoSeed } from "@/lib/storage/repos";

const DEMO = [
  { label: "New student", hint: "Class 8-A, no quizzes yet", schoolCode: "LIV-DEMO", studentId: "S8A-001", password: "learn123" },
  { label: "Returning student", hint: "Class 8-A, has badges", schoolCode: "LIV-DEMO", studentId: "S8A-002", password: "learn123" },
  { label: "Teacher", hint: "Maths + Science, Class 8", schoolCode: "LIV-DEMO", studentId: "T-101", password: "teach123" },
  { label: "School admin", hint: "Manages teachers, students, subjects", schoolCode: "LIV-DEMO", studentId: "ADMIN-01", password: "admin123" },
];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="field-icon" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

export function LoginForm() {
  const router = useRouter();
  const [schoolCode, setSchoolCode] = useState("");
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ schoolCode, studentId, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; redirect?: string; student?: SessionStudent | null; seed?: DemoSeed | null };
      if (!res.ok || !data.redirect) {
        setError(data.error ?? "Sign-in failed. Please try again.");
        setPassword("");
        setBusy(false);
        requestAnimationFrame(() => errorRef.current?.focus());
        return;
      }
      if (data.student) {
        setStudentNamespace(data.student.studentId);
        applySeedIfEmpty(data.student, data.seed ?? null);
      }
      router.replace(data.redirect);
      router.refresh();
    } catch {
      setError("Can't reach the school server. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-hero">
        <SchoolIllustration />
      </div>
      <form className="login-card" onSubmit={submit} noValidate aria-describedby={error ? "login-error" : undefined}>
        <div className="login-brand">Livora Study</div>
        <h1>School Login</h1>
        <p className="small muted" style={{ textAlign: "center" }}>
          Students, teachers and admins sign in here
        </p>

        {error && (
          <div id="login-error" className="notice notice-bad" role="alert" tabIndex={-1} ref={errorRef} data-testid="login-error">
            {error}
          </div>
        )}

        <label className="field-label" htmlFor="school-code">School code</label>
        <div className="field">
          <Icon d="M4 20V9l8-5 8 5v11M9 20v-6h6v6M3 20h18" />
          <input id="school-code" name="schoolCode" value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="Enter school code" autoComplete="organization" autoCapitalize="characters" spellCheck={false} disabled={busy} aria-invalid={!!error} required />
        </div>

        <label className="field-label" htmlFor="student-id">User ID</label>
        <div className="field">
          <Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
          <input id="student-id" name="username" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Student ID or staff ID" autoComplete="username" aria-describedby="user-id-hint" autoCapitalize="characters" spellCheck={false} disabled={busy} aria-invalid={!!error} required />
        </div>

        <p id="user-id-hint" className="xs muted" style={{ margin: "4px 2px 0" }}>Students use their student ID. Teachers and admins use their staff ID.</p>

        <label className="field-label" htmlFor="password">Password</label>
        <div className="field">
          <Icon d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" />
          <input id="password" name="password" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" autoComplete="current-password" disabled={busy} aria-invalid={!!error} required />
          <button type="button" className="field-toggle" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
            {show ? "Hide" : "Show"}
          </button>
        </div>

        <button type="submit" className="btn btn-signin btn-block" disabled={busy} aria-busy={busy} data-testid="sign-in">
          {busy ? (
            <>
              <span className="spinner" aria-hidden="true" /> Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </button>
        <p className="xs muted" style={{ textAlign: "center", margin: "10px 0 0" }}>
          Forgot your password? Your school admin can reset it.
        </p>

        <section className="demo-creds" aria-labelledby="demo-title">
          <h2 id="demo-title" className="eyebrow">Demo accounts · sample data</h2>
          {DEMO.map((d) => (
            <div key={d.studentId} className="demo-row">
              <div className="small">
                <strong>{d.label}</strong> <span className="muted">— {d.hint}</span>
                <div className="xs mono">
                  {d.schoolCode} · {d.studentId} · {d.password}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={() => {
                  setSchoolCode(d.schoolCode);
                  setStudentId(d.studentId);
                  setPassword(d.password);
                  setError(null);
                }}
                data-testid={`fill-${d.studentId}`}
              >
                Fill
              </button>
            </div>
          ))}
        </section>
      </form>
    </div>
  );
}
