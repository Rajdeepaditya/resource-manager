"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, BellRing, FolderKanban, LayoutDashboard, ListChecks, LogOut, Menu, MessageSquare, Scale, Search, Users, X } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Loading } from "./ui";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", icon: ListChecks },
  { href: "/developers", label: "Developers", icon: Users },
  { href: "/discussions", label: "Discussions", icon: MessageSquare },
  { href: "/decisions", label: "Decisions", icon: Scale },
  { href: "/follow-ups", label: "Follow-ups", icon: BellRing },
  { href: "/reports", label: "Reports", icon: BarChart3 },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [email, setEmail] = useState("");
  const [menu, setMenu] = useState(false);

  useEffect(() => { sb().auth.getUser().then(({ data }) => setEmail(data.user?.email || "")); }, []);
  useEffect(() => { setOpen(false); setMenu(false); }, [path]);

  const active = NAV.find((n) => (n.href === "/" ? path === "/" : path === n.href || path.startsWith(n.href + "/")));
  const title = path.startsWith("/search") ? "Search results" : active?.label || "Resource Manager";

  async function logout() { await sb().auth.signOut(); router.replace("/login"); router.refresh(); }
  function search(e: React.FormEvent) { e.preventDefault(); if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`); }

  const nav = (
    <nav className="space-y-0.5 p-3">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className={cn("flex items-center gap-2.5 rounded-md px-3 py-2 text-sm", active?.href === href ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}>
          <Icon className="h-4 w-4" />{label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 border-r border-slate-200 bg-white lg:block">
        <div className="flex h-14 items-center border-b border-slate-200 px-5 font-semibold">Resource Manager</div>
        {nav}
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-60 bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5 font-semibold">Resource Manager
              <button aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-4 w-4" /></button></div>
            {nav}
          </aside>
        </div>
      )}
      <div className="lg:pl-56">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4">
          <button aria-label="Open menu" className="rounded p-1.5 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <div className="hidden min-w-0 sm:block">
            <p className="text-[11px] leading-none text-slate-500">Resource Manager</p>
            <p className="truncate text-sm font-semibold">{title}</p>
          </div>
          <form onSubmit={search} className="relative ml-auto w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search everything…" aria-label="Global search"
              className="h-9 w-full rounded-md border border-slate-300 pl-8 pr-3 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900" />
          </form>
          <div className="relative">
            <button onClick={() => setMenu((m) => !m)} className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-sm font-medium text-white" aria-label="Account">
              {(email[0] || "M").toUpperCase()}
            </button>
            {menu && (
              <div className="absolute right-0 mt-2 w-56 rounded-md border border-slate-200 bg-white p-2 shadow-lg">
                <p className="truncate px-2 py-1 text-xs text-slate-500">{email}</p>
                <button onClick={logout} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-100"><LogOut className="h-4 w-4" />Log out</button>
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 md:p-6"><Suspense fallback={<Loading />}>{children}</Suspense></main>
      </div>
    </div>
  );
}
