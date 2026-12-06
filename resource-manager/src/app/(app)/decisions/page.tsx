"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { remove, unwrap, useAsync, useLookups } from "@/lib/hooks";
import { Button, ConfirmDialog, DetailModal, Empty, ErrorBox, Input, Loading, PageHeader, Select, TableWrap, Td, Th, useToast } from "@/components/ui";
import { DecisionForm } from "@/components/forms";
import { fmtDate } from "@/lib/utils";

export default function DecisionsPage() {
  const { toast } = useToast();
  const openId = useSearchParams().get("open");
  const lk = useLookups();
  const { data, loading, error, reload } = useAsync(async () => {
    const c = sb();
    const [rows, tasks, discussions] = await Promise.all([
      unwrap<any[]>(c.from("decisions").select("*").order("decision_date", { ascending: false })),
      unwrap<any[]>(c.from("tasks").select("id,title")),
      unwrap<any[]>(c.from("discussions").select("id,title,discussion_date")),
    ]);
    return { rows, tasks, discussions };
  });
  const [q, setQ] = useState(""); const [project, setProject] = useState("");
  const [form, setForm] = useState<any>(null); const [view, setView] = useState<any>(null); const [del, setDel] = useState<any>(null);
  useEffect(() => { if (openId && data) { const d = data.rows.find((x) => x.id === openId); if (d) setView(d); } }, [openId, data]);

  if (loading || lk.loading) return <Loading />;
  if (error || lk.error || !data) return <ErrorBox message={error || lk.error || ""} retry={() => { reload(); lk.reload(); }} />;
  const { developers, projects } = lk.data!;
  const pn = (id: string) => projects.find((p) => p.id === id)?.name;
  const rows = data.rows
    .filter((d) => !project || d.project_id === project)
    .filter((d) => !q || [d.title, d.description, d.rationale, d.approved_by, d.notes].join(" ").toLowerCase().includes(q.toLowerCase()));

  async function deleteIt() {
    try { await remove("decisions", del.id); toast("Decision deleted"); setDel(null); setView(null); reload(); }
    catch (e: any) { toast(e.message, "error"); }
  }
  const disc = view && data.discussions.find((d) => d.id === view.discussion_id);

  return (
    <>
      <PageHeader title="Decisions" subtitle="What was decided, by whom, and why." action={<Button onClick={() => setForm({})}><Plus className="h-4 w-4" />Record decision</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Search decisions…" value={q} onChange={(e) => setQ(e.target.value)} className="w-56" />
        <Select value={project} onChange={(e) => setProject(e.target.value)} className="w-48"><option value="">All projects</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white"><Empty title={data.rows.length ? "No decisions match" : "No decisions recorded"} hint={data.rows.length ? undefined : "Record a decision so you remember the reasoning later."} action={!data.rows.length ? <Button onClick={() => setForm({})}>Record decision</Button> : undefined} /></div>
      ) : (
        <TableWrap>
          <thead><tr><Th>Date</Th><Th>Decision</Th><Th>Project</Th><Th>Approved by</Th><Th>Discussion</Th></tr></thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setView(d)}>
                <Td className="whitespace-nowrap">{fmtDate(d.decision_date)}</Td>
                <Td className="max-w-md"><p className="truncate font-medium">{d.title}</p>{d.rationale && <p className="truncate text-xs text-slate-500">{d.rationale}</p>}</Td>
                <Td>{pn(d.project_id) || "—"}</Td><Td>{d.approved_by || "—"}</Td>
                <Td className="max-w-[12rem] truncate">{data.discussions.find((x) => x.id === d.discussion_id)?.title || "—"}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <DecisionForm open={!!form} onClose={() => setForm(null)} onSaved={() => { reload(); setView(null); }} initial={form?.id ? form : undefined} developers={developers} projects={projects} />
      {view && <DetailModal open onClose={() => setView(null)} title={view.title} onEdit={() => { setForm(view); setView(null); }} onDelete={() => setDel(view)}
        rows={[["Decision date", fmtDate(view.decision_date)], ["Project", pn(view.project_id)], ["Approved by", view.approved_by],
          ["Related discussion", disc ? `${disc.title} (${fmtDate(disc.discussion_date)})` : ""], ["Related task", data.tasks.find((t) => t.id === view.task_id)?.title],
          ["Decision", view.description], ["Reason / rationale", view.rationale], ["Additional notes", view.notes]]} />}
      <ConfirmDialog open={!!del} title="Delete decision" message={`Delete "${del?.title}"? This cannot be undone.`} onClose={() => setDel(null)} onConfirm={deleteIt} />
    </>
  );
}
