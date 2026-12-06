"use client";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Inbox, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------- Buttons & inputs ---------- */
export function Button({ variant = "primary", size = "md", className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "ghost" | "danger"; size?: "sm" | "md" }) {
  const v = {
    primary: "bg-slate-900 text-white hover:bg-slate-800",
    outline: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
    ghost: "text-slate-600 hover:bg-slate-100",
    danger: "bg-red-600 text-white hover:bg-red-700",
  }[variant];
  return <button type="button" {...p} className={cn("inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:pointer-events-none disabled:opacity-50", size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3.5 text-sm", v, className)} />;
}
const fieldCls = "w-full rounded-md border border-slate-300 bg-white px-3 text-sm placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900";
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cn(fieldCls, "h-9", p.className)} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cn(fieldCls, "h-9", p.className)} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={cn(fieldCls, "py-2", p.className)} />;
export function Field({ label, error, children, className }: { label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1", className)}>
      <span className="text-xs font-medium text-slate-600">{label}</span>
      {children}
      {error && <span className="block text-xs text-red-600">{error}</span>}
    </label>
  );
}
export function MultiSelect({ options, value, onChange, empty = "Nothing to select yet." }: { options: { value: string; label: string }[]; value: string[]; onChange: (v: string[]) => void; empty?: string }) {
  if (!options.length) return <p className="text-xs text-slate-500">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button key={o.value} type="button" onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={cn("rounded-full border px-2.5 py-1 text-xs", on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50")}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Badges ---------- */
const COLORS: Record<string, string> = {
  Critical: "bg-red-100 text-red-700 border-red-200",
  High: "bg-orange-100 text-orange-700 border-orange-200",
  Medium: "bg-blue-100 text-blue-700 border-blue-200",
  Low: "bg-slate-100 text-slate-600 border-slate-200",
  Completed: "bg-green-100 text-green-700 border-green-200",
  Blocked: "bg-red-100 text-red-700 border-red-200",
  Overdue: "bg-red-100 text-red-700 border-red-200",
  "In Progress": "bg-indigo-100 text-indigo-700 border-indigo-200",
  "Not Started": "bg-slate-100 text-slate-600 border-slate-200",
  Planning: "bg-slate-100 text-slate-600 border-slate-200",
  Active: "bg-blue-100 text-blue-700 border-blue-200",
  "On Hold": "bg-amber-100 text-amber-700 border-amber-200",
  Archived: "bg-slate-100 text-slate-500 border-slate-200",
  Pending: "bg-amber-100 text-amber-700 border-amber-200",
  Cancelled: "bg-slate-100 text-slate-500 border-slate-200",
  Inactive: "bg-slate-100 text-slate-500 border-slate-200",
  Reassign: "bg-orange-100 text-orange-700 border-orange-200",
  Heavy: "bg-red-100 text-red-700 border-red-200",
  Moderate: "bg-orange-100 text-orange-700 border-orange-200",
  Light: "bg-green-100 text-green-700 border-green-200",
};
export const Badge = ({ label, className }: { label: string; className?: string }) => (
  <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium", COLORS[label] || "bg-slate-100 text-slate-600 border-slate-200", className)}>{label}</span>
);

/* ---------- Layout bits ---------- */
export const Card = ({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <section className={cn("rounded-lg border border-slate-200 bg-white", className)}>
    {(title || action) && (
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>{action}
      </div>
    )}
    <div className="p-4">{children}</div>
  </section>
);
export const PageHeader = ({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <div><h1 className="text-xl font-semibold">{title}</h1>{subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}</div>
    {action}
  </div>
);
export const Loading = () => <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>;
export const ErrorBox = ({ message, retry }: { message: string; retry?: () => void }) => (
  <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
    <p className="font-medium">Could not load data</p><p className="mt-1">{message}</p>
    {retry && <Button variant="outline" size="sm" className="mt-3" onClick={retry}>Try again</Button>}
  </div>
);
export const Empty = ({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-2 py-10 text-center">
    <Inbox className="h-8 w-8 text-slate-300" />
    <p className="text-sm font-medium text-slate-700">{title}</p>
    {hint && <p className="max-w-sm text-xs text-slate-500">{hint}</p>}
    {action}
  </div>
);
export const StatCard = ({ label, value, tone }: { label: string; value: number | string; tone?: "red" | "green" }) => (
  <div className="rounded-lg border border-slate-200 bg-white p-4">
    <p className="text-xs text-slate-500">{label}</p>
    <p className={cn("mt-1 text-2xl font-semibold", tone === "red" && Number(value) > 0 && "text-red-600", tone === "green" && "text-green-600")}>{value}</p>
  </div>
);
export const ProgressBar = ({ value }: { value: number }) => (
  <div className="flex items-center gap-2">
    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-green-500" style={{ width: `${value}%` }} /></div>
    <span className="text-xs text-slate-600">{value}%</span>
  </div>
);
export const TableWrap = ({ children }: { children: React.ReactNode }) => (
  <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className="w-full text-left text-sm">{children}</table></div>
);
export function Th({ children, sortKey, sort, onSort, className }: { children?: React.ReactNode; sortKey?: string; sort?: { key: string; dir: "asc" | "desc" }; onSort?: (k: string) => void; className?: string }) {
  const active = sortKey && sort?.key === sortKey;
  return (
    <th className={cn("whitespace-nowrap border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500", className)}>
      {sortKey && onSort ? (
        <button className="inline-flex items-center gap-1 hover:text-slate-900" onClick={() => onSort(sortKey)}>
          {children}{active && (sort!.dir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
        </button>
      ) : children}
    </th>
  );
}
export const Td = ({ children, className }: { children?: React.ReactNode; className?: string }) => <td className={cn("border-b border-slate-100 px-3 py-2.5 align-middle", className)}>{children}</td>;

/* ---------- Modal / confirm ---------- */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cn("my-6 w-full rounded-lg bg-white shadow-xl", wide ? "max-w-3xl" : "max-w-xl")}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
export function ConfirmDialog({ open, title, message, confirmLabel = "Delete", onConfirm, onClose }: { open: boolean; title: string; message: string; confirmLabel?: string; onConfirm: () => Promise<void> | void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>{busy ? "Working…" : confirmLabel}</Button>
      </div>
    </Modal>
  );
}
export function FormFooter({ busy, onClose, label = "Save" }: { busy: boolean; onClose: () => void; label?: string }) {
  return (
    <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
      <Button variant="outline" onClick={onClose}>Cancel</Button>
      <Button type="submit" disabled={busy}>{busy ? "Saving…" : label}</Button>
    </div>
  );
}

/* Read-only record view */
export function DetailModal({ open, onClose, title, badges, rows, onEdit, onDelete, children }: { open: boolean; onClose: () => void; title: string; badges?: React.ReactNode; rows: [string, React.ReactNode][]; onEdit?: () => void; onDelete?: () => void; children?: React.ReactNode }) {
  return (
    <Modal open={open} onClose={onClose} title={title} wide>
      {badges && <div className="mb-4 flex flex-wrap gap-2">{badges}</div>}
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className={typeof v === "string" && v.length > 60 ? "sm:col-span-2" : ""}>
            <dt className="text-xs font-medium text-slate-500">{k}</dt>
            <dd className="mt-0.5 whitespace-pre-wrap text-sm">{v || "—"}</dd>
          </div>
        ))}
      </dl>
      {children}
      {(onEdit || onDelete) && (
        <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
          {onDelete && <Button variant="outline" className="text-red-600" onClick={onDelete}>Delete</Button>}
          {onEdit && <Button onClick={onEdit}>Edit</Button>}
        </div>
      )}
    </Modal>
  );
}

/* ---------- Toasts ---------- */
const ToastCtx = createContext<(m: string, t?: "success" | "error") => void>(() => {});
export const useToast = () => ({ toast: useContext(ToastCtx) });
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<{ id: number; m: string; t: string }[]>([]);
  const push = useCallback((m: string, t: "success" | "error" = "success") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, m, t }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] space-y-2" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={cn("max-w-sm rounded-md border px-4 py-2.5 text-sm shadow-lg", i.t === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-800")}>{i.m}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
