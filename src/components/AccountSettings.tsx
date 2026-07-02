"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, KeyRound, Loader2, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { changeOwnPassword, updateOwnName } from "@/app/account/actions";

const inputCls =
  "mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm focus:border-brand-500 focus:outline-none";

export default function AccountSettings({
  email,
  name: name0,
  role,
  passwordChangeRequired,
}: {
  email: string;
  name: string;
  role: string;
  passwordChangeRequired: boolean;
}) {
  const router = useRouter();

  const [name, setName] = useState(name0);
  const [nameSaved, setNameSaved] = useState(false);
  const [nameBusy, setNameBusy] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function saveName() {
    setNameBusy(true);
    await updateOwnName(name);
    setNameBusy(false);
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 1500);
    router.refresh();
  }

  async function savePassword() {
    setPwBusy(true);
    setPwMsg(null);
    const res = await changeOwnPassword({ current, next, confirm });
    setPwBusy(false);
    if (res.ok) {
      setCurrent("");
      setNext("");
      setConfirm("");
      setPwMsg({ ok: true, text: "Password changed. Other devices were signed out." });
      router.refresh();
    } else {
      setPwMsg({ ok: false, text: res.error ?? "Something went wrong." });
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 text-xl font-bold">Your account</h1>

      {passwordChangeRequired && (
        <div className="mb-4 rounded-xl border border-amber-600/30 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Your password was set by an admin — please choose a new one below before
          you keep going.
        </div>
      )}

      {/* Profile */}
      <section className="mb-4 rounded-2xl border border-line bg-card p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-bold">
          <UserRound size={18} className="text-brand-600" /> Profile
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-sm font-medium">
            Email
            <input value={email} disabled className={cn(inputCls, "bg-canvas text-muted")} />
          </label>
        </div>
        <p className="mt-2 text-xs text-muted">
          Signed in as <span className="font-medium capitalize">{role}</span>.
        </p>
        <div className="mt-3 flex items-center gap-3">
          <button
            onClick={saveName}
            disabled={nameBusy}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Save
          </button>
          {nameSaved && (
            <span className="flex items-center gap-1 text-sm text-good">
              <Check size={16} /> Saved
            </span>
          )}
        </div>
      </section>

      {/* Password */}
      <section className="rounded-2xl border border-line bg-card p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-bold">
          <KeyRound size={18} className="text-brand-600" /> Change password
        </h2>
        <p className="mt-1 text-sm text-muted">
          At least 8 characters. Changing it signs out your other devices.
        </p>
        <div className="mt-3 grid gap-3">
          <label className="block text-sm font-medium">
            Current password
            <input
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className={inputCls}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              New password
              <input
                type="password"
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block text-sm font-medium">
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            onClick={savePassword}
            disabled={pwBusy || !current || !next || !confirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {pwBusy && <Loader2 size={14} className="animate-spin" />} Change password
          </button>
        </div>
        {pwMsg && (
          <p
            className={cn(
              "mt-3 rounded-lg px-3 py-2 text-sm",
              pwMsg.ok ? "bg-good/10 text-ink" : "bg-bad/10 text-bad",
            )}
          >
            {pwMsg.text}
          </p>
        )}
      </section>
    </div>
  );
}
