"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { remove, unwrap, useAsync, useLookups } from "@/lib/hooks";
import { addDays, fuOverdue, today } from "@/lib/calc";
import { Badge, Button, ConfirmDialog, DetailModal, Empty, ErrorBox, Input, Loading, PageHeader, Select, TableWrap, Td, Th, useToast } from "@/components/ui";
import { FollowUpForm } from "@/components/forms";
import { cn, fmtDate } from "@/lib/utils";

const TABS = ["Pending", "Overdue", "Upcoming", "Completed", "Cancelled", "All"];

export default function FollowUpsPage() {
  const { toast } = useToast();
  const openId = useSearchParams().get("open");
  const lk = useLookups();
  const { data, loading, error, reload } = useAsync(async () => {
    const c = sb();
    const [rows, tasks] = await Promise.all([
      unwrap<any[]>(c.from("follow_ups").select("*").order("due_date")),
      unwrap<any[]>(c.from("tasks").select("id,title")),
    ]);
    return { rows, tasks };
  });
  const [tab, setTab] = useState("Pending"); const [q, setQ] = useState(""); const [project, setProject] = useState(""); const [person, setPerson] = useState("");
  const [form, setForm] = useState<any>(null); const [view, setView] = useState<any>(null); const [del, setDel] = useState<any>(null);
  useEffect(() => { if (openId && data) { const d = data.rows.find((x) => x.id === openId); if (d) setView(d); } }, [openId, data]);

  if (loading || lk.loading) return <Loading />;
  if (error || lk.error || !data) return <ErrorBox message={error || lk.error || ""} retry={() => { reload(); lk.reload(); }} />;
  const { developers, projects } = lk.data!;
  const pn = (id: string) => projects.find((p) => p.id === id)?.name;
  const people = Array.from(new Set(data.rows.map((r) => r.responsible_person).filter(Boolean))) as string[];
  const inTab = (f: any, t: string) => t === "All" ? true : t === "Overdue" ? fuOverdue(f) : t === "Upcoming" ? f.status === "Pending" && f.due_date >= today() && f.due_date <= addDays(7) : f.status === t;
  const rows = data.rows.filter((f) => inTab(f, tab) && (!project || f.project_id === project) && (!person || f.responsible_person === person))
    .filter((f) => !q || [f.title, f.description, f.notes, f.responsible_person].join(" ").toLowerCase().includes(q.toLowerCase()));

  async function complete(f: any) {
    const { error } = await sb().from("follow_ups").update({ status: "Completed" }).eq("id", f.id);
    if (error) toast(error.message, "error"); else { toast("Follow-up completed"); setView(null); reload(); }
  }
  async function deleteIt() {
    try { await remove("follow_ups", del.id); toast("Follow-up deleted"); setDel(null); setView(null); reload(); }
    catch (e: any) { toast(e.message, "error"); }
  }

  return (
    <>
      <PageHeader title="Follow-ups" subtitle="Things you promised or need to chase." action={<Button onClick={() => setForm({})}><Plus className="h-4 w-4" />New follow-up</Button>} />
      <div className="mb-3 flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map((t) => {
          const n = data.rows.filter((f) => inTab(f, t)).length;
          return <button key={t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 px-3 py-2 text-sm", tab === t ? "border-slate-900 font-medium" : "border-transparent text-slate-500 hover:text-slate-900", t === "Overdue" && n > 0 && "text-red-600")}>{t} <span className="text-xs text-slate-400">{n}</span></button>;
        })}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Search follow-ups…" value={q} onChange={(e) => setQ(e.target.value)} className="w-56" />
        <Select value={project} onChange={(e) => setProject(e.target.value)} className="w-48"><option value="">All projects</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        <Select value={person} onChange={(e) => setPerson(e.target.value)} className="w-48"><option value="">Anyone responsible</option>{people.map((p) => <option key={p}>{p}</option>)}</Select>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white"><Empty title={data.rows.length ? "Nothing in this view" : "No follow-ups yet"} hint={data.rows.length ? undefined : "Add a follow-up so nothing you promised gets lost."} action={!data.rows.length ? <Button onClick={() => setForm({})}>New follow-up</Button> : undefined} /></div>
      ) : (
        <TableWrap>
          <thead><tr><Th>Follow-up</Th><Th>Project</Th><Th>Responsible</Th><Th>Priority</Th><Th>Status</Th><Th>Due</Th><Th /></tr></thead>
          <tbody>
            {rows.map((f) => (
              <tr key={f.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setView(f)}>
                <Td className="max-w-xs truncate font-medium">{f.title}</Td><Td>{pn(f.project_id) || "—"}</Td><Td>{f.responsible_person || "—"}</Td>
                <Td><Badge label={f.priority} /></Td><Td><Badge label={fuOverdue(f) ? "Overdue" : f.status} /></Td>
                <Td className={cn("whitespace-nowrap", fuOverdue(f) && "font-medium text-red-600")}>{fmtDate(f.due_date)}</Td>
                <Td className="whitespace-nowrap text-right">
                  {f.status === "Pending" && <Button variant="ghost" size="sm" aria-label="Mark completed" onClick={(e) => { e.stopPropagation(); complete(f); }}><Check className="h-3.5 w-3.5 text-green-600" /></Button>}
                  <Button variant="ghost" size="sm" aria-label="Edit" onClick={(e) => { e.stopPropagation(); setForm(f); }}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="sm" aria-label="Delete" onClick={(e) => { e.stopPropagation(); setDel(f); }}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <FollowUpForm open={!!form} onClose={() => setForm(null)} onSaved={() => { reload(); setView(null); }} initial={form?.id ? form : undefined} developers={developers} projects={projects} />
      {view && <DetailModal open onClose={() => setView(null)} title={view.title} onEdit={() => { setForm(view); setView(null); }} onDelete={() => setDel(view)}
        badges={<><Badge label={fuOverdue(view) ? "Overdue" : view.status} /><Badge label={view.priority} /></>}
        rows={[["Project", pn(view.project_id)], ["Related task", data.tasks.find((t) => t.id === view.task_id)?.title], ["Responsible", view.responsible_person], ["Due date", fmtDate(view.due_date)],
          ["Description", view.description], ["Additional notes", view.notes], ["Created", fmtDate(view.created_at)], ["Completed", fmtDate(view.completed_at)]]}>
        {view.status === "Pending" && <div className="mt-4"><Button onClick={() => complete(view)}><Check className="h-4 w-4" />Mark completed</Button></div>}
      </DetailModal>}
      <ConfirmDialog open={!!del} title="Delete follow-up" message={`Delete "${del?.title}"? Mark it Cancelled instead if you want to keep a record.`} onClose={() => setDel(null)} onConfirm={deleteIt} />
    </>
  );
}
