"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Shield,
  Plus,
  Trash2,
  KeyRound,
  Loader2,
  MessageCircle,
  Play,
  Copy,
  Check,
  X,
  BellRing,
  BellOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  createUser,
  setUserRole,
  resetPassword,
  deleteUser,
  runTickNow,
} from "@/app/admin/actions";

type Row = {
  id: number;
  email: string;
  name: string;
  role: "admin" | "user";
  mustChangePassword: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  workouts: number;
  completed: number;
  coach: {
    name: string;
    digest: boolean;
    reminders: boolean;
    channels: string[];
  } | null;
};

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString() : "—";

const inputCls =
  "rounded-lg border border-line px-3 py-2 text-sm focus:border-brand-500 focus:outline-none";

export default function AdminUsers({
  meId,
  users,
}: {
  meId: number;
  users: Row[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({
    email: "",
    name: "",
    role: "user" as "admin" | "user",
    password: "",
  });
  const [confirmDelete, setConfirmDelete] = useState<Row | null>(null);
  const [resetFor, setResetFor] = useState<Row | null>(null);
  const [newPw, setNewPw] = useState("");
  const [issuedPw, setIssuedPw] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [ticking, setTicking] = useState(false);

  function flash(text: string, ok = true) {
    setToast({ ok, text });
    setTimeout(() => setToast(null), 6000);
  }

  async function submitCreate() {
    setBusy(true);
    const res = await createUser(form);
    setBusy(false);
    if (res.ok) {
      setAdding(false);
      setForm({ email: "", name: "", role: "user", password: "" });
      flash("User created — they'll be asked to change the temporary password at first sign-in.");
      router.refresh();
    } else flash(res.error ?? "Failed.", false);
  }

  async function changeRole(u: Row, role: "admin" | "user") {
    const res = await setUserRole(u.id, role);
    if (!res.ok) flash(res.error ?? "Failed.", false);
    else {
      if (role === "user") flash(`${u.email} demoted — their sessions were signed out.`);
      router.refresh();
    }
  }

  async function doReset(generate: boolean) {
    if (!resetFor) return;
    setBusy(true);
    const res = await resetPassword(resetFor.id, generate ? undefined : newPw);
    setBusy(false);
    if (res.ok && res.password) {
      setIssuedPw({ email: resetFor.email, password: res.password });
      setResetFor(null);
      setNewPw("");
      setCopied(false);
      router.refresh();
    } else flash(res.error ?? "Failed.", false);
  }

  async function doDelete() {
    if (!confirmDelete) return;
    setBusy(true);
    const res = await deleteUser(confirmDelete.id);
    setBusy(false);
    if (res.ok) {
      flash("User deleted.");
      setConfirmDelete(null);
      router.refresh();
    } else flash(res.error ?? "Failed.", false);
  }

  async function doTick() {
    setTicking(true);
    const r = await runTickNow();
    setTicking(false);
    flash(
      `Check ran for ${r.users} user(s) — ${r.digestsSent} digest(s), ${r.remindersSent} reminder(s)` +
        (r.failures ? `, ${r.failures} failure(s)` : "") +
        (r.notes.length ? `. ${r.notes.slice(0, 3).join(" · ")}` : "."),
      r.failures === 0,
    );
    router.refresh();
  }

  async function copyIssued() {
    if (!issuedPw) return;
    await navigator.clipboard.writeText(issuedPw.password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Shield size={20} className="text-brand-600" /> Admin · Users
        </h1>
        <div className="flex gap-2">
          <button
            onClick={doTick}
            disabled={ticking}
            title="Run the daily digest/reminder check for everyone now (dedupe still applies)"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm font-medium hover:bg-canvas disabled:opacity-50"
          >
            {ticking ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
            Run check now
          </button>
          <button
            onClick={() => setAdding((a) => !a)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-on-accent hover:bg-brand-700"
          >
            <Plus size={16} /> New user
          </button>
        </div>
      </div>

      {toast && (
        <p
          className={cn(
            "mb-3 rounded-lg px-3 py-2 text-sm",
            toast.ok ? "bg-good/10 text-ink" : "bg-bad/10 text-bad",
          )}
        >
          {toast.text}
        </p>
      )}

      {adding && (
        <div className="mb-4 rounded-2xl border border-brand-500 bg-card p-4 shadow-sm">
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              autoFocus
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Email"
              type="email"
              className={inputCls}
            />
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Name"
              className={inputCls}
            />
            <input
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Temporary password (min 8 chars)"
              className={inputCls}
            />
            <select
              value={form.role}
              onChange={(e) =>
                setForm({ ...form, role: e.target.value as "admin" | "user" })
              }
              className={inputCls}
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="mt-2 flex gap-2">
            <button
              disabled={busy}
              onClick={submitCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-on-accent disabled:opacity-50"
            >
              {busy && <Loader2 size={14} className="animate-spin" />} Create
            </button>
            <button
              onClick={() => setAdding(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-line bg-card shadow-sm">
        <table className="w-full min-w-[42rem] text-sm">
          <thead className="bg-canvas text-left text-xs font-semibold uppercase text-muted">
            <tr>
              <th className="px-4 py-2.5">User</th>
              <th className="px-2 py-2.5">Role</th>
              <th className="px-2 py-2.5">Coach</th>
              <th className="px-2 py-2.5">Workouts</th>
              <th className="px-2 py-2.5">Last login</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5 font-medium">
                    {u.name || "—"}
                    {u.mustChangePassword && (
                      <span
                        title="Has a temporary password — must change it at next sign-in"
                        className="rounded-full bg-warn-bg px-1.5 py-0.5 text-[11px] font-medium text-warn"
                      >
                        temp pw
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted">{u.email}</div>
                </td>
                <td className="px-2 py-3">
                  <select
                    value={u.role}
                    onChange={(e) =>
                      changeRole(u, e.target.value as "admin" | "user")
                    }
                    aria-label={`Role for ${u.email}`}
                    className={cn(
                      "rounded-lg border border-line px-2 py-1 text-xs font-medium",
                      u.role === "admin" ? "text-brand-600" : "text-ink",
                    )}
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </td>
                <td className="px-2 py-3">
                  {u.coach ? (
                    <div className="flex items-center gap-1.5">
                      {u.coach.digest || u.coach.reminders ? (
                        <BellRing size={13} className="shrink-0 text-good" aria-hidden />
                      ) : (
                        <BellOff size={13} className="shrink-0 text-muted" aria-hidden />
                      )}
                      <span className="text-xs">
                        <span className="font-medium">{u.coach.name}</span>
                        <span className="block text-muted">
                          {u.coach.digest || u.coach.reminders
                            ? [
                                u.coach.digest ? "digest" : null,
                                u.coach.reminders ? "reminders" : null,
                              ]
                                .filter(Boolean)
                                .join(" + ") +
                              (u.coach.channels.length
                                ? ` → ${u.coach.channels.join(", ")}`
                                : " (no channel)")
                            : "notifications off"}
                        </span>
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted">—</span>
                  )}
                </td>
                <td className="px-2 py-3 text-muted">
                  {u.completed}/{u.workouts}
                </td>
                <td className="px-2 py-3 text-muted">{fmtDate(u.lastLoginAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href={`/admin/users/${u.id}`}
                      title="Coach & notification settings"
                      aria-label={`Coach settings for ${u.email}`}
                      className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-brand-600"
                    >
                      <MessageCircle size={15} />
                    </Link>
                    <button
                      onClick={() => {
                        setResetFor(u);
                        setNewPw("");
                      }}
                      title="Reset password"
                      aria-label={`Reset password for ${u.email}`}
                      className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink"
                    >
                      <KeyRound size={15} />
                    </button>
                    <button
                      onClick={() => setConfirmDelete(u)}
                      disabled={u.id === meId}
                      title={u.id === meId ? "You can't delete yourself" : "Delete"}
                      aria-label={`Delete ${u.email}`}
                      className="rounded-lg p-2 text-muted hover:bg-bad/10 hover:text-bad disabled:opacity-30"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted">
                  No users yet — create the first one with “New user”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Reset password dialog */}
      {resetFor && (
        <Dialog title={`Reset password — ${resetFor.email}`} onClose={() => setResetFor(null)}>
          <p className="mb-3 text-sm text-muted">
            This signs them out everywhere and asks them to pick a new password at
            their next sign-in.
          </p>
          <button
            disabled={busy}
            onClick={() => doReset(true)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-on-accent disabled:opacity-50"
          >
            {busy && <Loader2 size={14} className="animate-spin" />} Generate a temporary password
          </button>
          <div className="my-3 flex items-center gap-2 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> or set one manually <span className="h-px flex-1 bg-line" />
          </div>
          <input
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            placeholder="New password (min 8 chars)"
            className={cn(inputCls, "w-full")}
          />
          <div className="mt-3 flex justify-end gap-2">
            <button onClick={() => setResetFor(null)} className="rounded-lg border border-line px-4 py-2 text-sm font-medium">
              Cancel
            </button>
            <button
              disabled={busy || newPw.length < 8}
              onClick={() => doReset(false)}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-on-accent disabled:opacity-50"
            >
              Set password
            </button>
          </div>
        </Dialog>
      )}

      {/* Issued temp password — shown exactly once */}
      {issuedPw && (
        <Dialog title="Temporary password issued" onClose={() => setIssuedPw(null)}>
          <p className="text-sm text-muted">
            Share this with <span className="font-semibold text-ink">{issuedPw.email}</span>.
            It won&apos;t be shown again, and they must change it at first sign-in.
          </p>
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-sm">
            <span className="flex-1 select-all">{issuedPw.password}</span>
            <button
              onClick={copyIssued}
              className="rounded-md p-1.5 text-muted hover:bg-card hover:text-ink"
              aria-label="Copy password"
            >
              {copied ? <Check size={15} className="text-good" /> : <Copy size={15} />}
            </button>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => setIssuedPw(null)}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-on-accent"
            >
              Done
            </button>
          </div>
        </Dialog>
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <Dialog title="Delete user?" onClose={() => setConfirmDelete(null)}>
          <p className="text-sm text-muted">
            This permanently deletes{" "}
            <span className="font-semibold text-ink">{confirmDelete.email}</span>{" "}
            and all their workouts, coach, and history.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setConfirmDelete(null)} className="rounded-lg border border-line px-4 py-2 text-sm font-medium">
              Cancel
            </button>
            <button
              disabled={busy}
              onClick={doDelete}
              className="rounded-lg bg-bad px-4 py-2 text-sm font-semibold text-on-accent disabled:opacity-50"
            >
              Delete
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold">{title}</h3>
          <button onClick={onClose} className="text-muted hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
