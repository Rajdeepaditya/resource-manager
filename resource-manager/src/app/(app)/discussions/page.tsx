"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { remove, unwrap, useAsync, useLookups } from "@/lib/hooks";
import { Button, ConfirmDialog, DetailModal, Empty, ErrorBox, Input, Loading, PageHeader, Select, TableWrap, Td, Th, useToast } from "@/components/ui";
import { DiscussionForm } from "@/components/forms";
import { fmtDate } from "@/lib/utils";

export default function DiscussionsPage() {
  const { toast } = useToast();
  const openId = useSearchParams().get("open");
  const lk = useLookups();
  const { data, loading, error, reload } = useAsync(async () => {
    const c = sb();
    const [rows, tasks, decisions] = await Promise.all([
      unwrap<any[]>(c.from("discussions").select("*, discussion_participants(developer_id)").order("discussion_date", { ascending: false })),
      unwrap<any[]>(c.from("tasks").select("id,title")),
      unwrap<any[]>(c.from("decisions").select("id,title,discussion_id")),
    ]);
    return { rows, tasks, decisions };
  });
  const [q, setQ] = useState(""); const [project, setProject] = useState(""); const [dev, setDev] = useState(""); const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [form, setForm] = useState<any>(null); const [view, setView] = useState<any>(null); const [del, setDel] = useState<any>(null);

  useEffect(() => { if (openId && data) { const d = data.rows.find((x) => x.id === openId); if (d) setView(d); } }, [openId, data]);

  if (loading || lk.loading) return <Loading />;
  if (error || lk.error || !data) return <ErrorBox message={error || lk.error || ""} retry={() => { reload(); lk.reload(); }} />;
  const { developers, projects } = lk.data!;
  const pn = (id: string) => projects.find((p) => p.id === id)?.name;
  const dn = (id: string) => developers.find((d) => d.id === id)?.full_name;
  const people = (d: any) => d.discussion_participants.map((x: any) => dn(x.developer_id)).filter(Boolean).join(", ");

  const rows = data.rows
    .filter((d) => (!project || d.project_id === project) && (!dev || d.discussion_participants.some((x: any) => x.developer_id === dev)))
    .filter((d) => (!from || d.discussion_date >= from) && (!to || d.discussion_date <= to))
    .filter((d) => !q || [d.title, d.summary, d.points_discussed, d.decisions_made, d.manager_commitments, d.developer_commitments, d.next_actions, d.notes].join(" ").toLowerCase().includes(q.toLowerCase()));

  async function deleteIt() {
    try { await remove("discussions", del.id); toast("Discussion deleted"); setDel(null); setView(null); reload(); }
    catch (e: any) { toast(e.message, "error"); }
  }
  const linkedDecisions = view ? data.decisions.filter((d) => d.discussion_id === view.id).map((d) => d.title).join(", ") : "";

  return (
    <>
      <PageHeader title="Discussions" subtitle="Record what was talked about, promised and agreed." action={<Button onClick={() => setForm({})}><Plus className="h-4 w-4" />Record discussion</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Search discussions…" value={q} onChange={(e) => setQ(e.target.value)} className="w-56" />
        <Select value={project} onChange={(e) => setProject(e.target.value)} className="w-48"><option value="">All projects</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        <Select value={dev} onChange={(e) => setDev(e.target.value)} className="w-48"><option value="">All developers</option>{developers.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}</Select>
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" aria-label="From date" />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" aria-label="To date" />
      </div>
      {rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white"><Empty title={data.rows.length ? "No discussions match" : "No discussions recorded"} hint={data.rows.length ? undefined : "Record a conversation to keep a searchable history."} action={!data.rows.length ? <Button onClick={() => setForm({})}>Record discussion</Button> : undefined} /></div>
      ) : (
        <TableWrap>
          <thead><tr><Th>Date</Th><Th>Title</Th><Th>Project</Th><Th>Participants</Th><Th>Follow-up</Th></tr></thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setView(d)}>
                <Td className="whitespace-nowrap">{fmtDate(d.discussion_date)}</Td>
                <Td className="max-w-xs"><p className="truncate font-medium">{d.title}</p>{d.summary && <p className="truncate text-xs text-slate-500">{d.summary}</p>}</Td>
                <Td>{pn(d.project_id) || "—"}</Td><Td className="max-w-[14rem] truncate">{people(d) || "—"}</Td><Td className="whitespace-nowrap">{fmtDate(d.follow_up_date)}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <DiscussionForm open={!!form} onClose={() => setForm(null)} onSaved={() => { reload(); setView(null); }} initial={form?.id ? form : undefined} developers={developers} projects={projects} />
      {view && <DetailModal open onClose={() => setView(null)} title={view.title} onEdit={() => { setForm(view); setView(null); }} onDelete={() => setDel(view)}
        rows={[["Date", fmtDate(view.discussion_date)], ["Project", pn(view.project_id)], ["Related task", data.tasks.find((t) => t.id === view.task_id)?.title], ["Participants", people(view)],
          ["Summary", view.summary], ["Points discussed", view.points_discussed], ["Decisions made", view.decisions_made], ["Linked decisions", linkedDecisions],
          ["My commitments", view.manager_commitments], ["Developer commitments", view.developer_commitments], ["Next actions", view.next_actions],
          ["Follow-up date", fmtDate(view.follow_up_date)], ["Additional notes", view.notes]]} />}
      <ConfirmDialog open={!!del} title="Delete discussion" message={`Delete "${del?.title}"? Linked decisions are kept but lose their link to this discussion.`} onClose={() => setDel(null)} onConfirm={deleteIt} />
    </>
  );
}
