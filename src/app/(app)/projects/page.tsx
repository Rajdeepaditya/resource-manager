"use client";
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Plus } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { unwrap, useAsync, useLookups } from "@/lib/hooks";
import { isOverdue, prioIndex, progress } from "@/lib/calc";
import { PRIORITIES, PROJECT_STATUSES } from "@/lib/constants";
import { Badge, Button, Empty, ErrorBox, Input, Loading, PageHeader, ProgressBar, Select, TableWrap, Td, Th } from "@/components/ui";
import { ProjectForm } from "@/components/forms";
import { fmtDate } from "@/lib/utils";

export default function ProjectsPage() {
  const lk = useLookups();
  const { data, loading, error, reload } = useAsync(async () => {
    const c = sb();
    const [projects, tasks] = await Promise.all([
      unwrap<any[]>(c.from("projects").select("*, project_developers(developer_id)")),
      unwrap<any[]>(c.from("tasks").select("id,project_id,status,due_date")),
    ]);
    return { projects, tasks };
  });
  const [q, setQ] = useState(""); const [status, setStatus] = useState(""); const [prio, setPrio] = useState(""); const [type, setType] = useState("");
  const [form, setForm] = useState(false);

  if (loading || lk.loading) return <Loading />;
  if (error || lk.error || !data) return <ErrorBox message={error || lk.error || ""} retry={() => { reload(); lk.reload(); }} />;

  const rows = data.projects
    .filter((p) => (status ? p.status === status : p.status !== "Archived"))
    .filter((p) => (!prio || p.priority === prio) && (!type || p.project_type === type))
    .filter((p) => !q || `${p.name} ${p.client_name || ""}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => prioIndex(a.priority) - prioIndex(b.priority) || a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader title="Projects" subtitle="Archived projects are hidden unless you filter for them." action={<Button onClick={() => setForm(true)}><Plus className="h-4 w-4" />New project</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Search projects…" value={q} onChange={(e) => setQ(e.target.value)} className="w-56" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40"><option value="">All (not archived)</option>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</Select>
        <Select value={prio} onChange={(e) => setPrio(e.target.value)} className="w-36"><option value="">Any priority</option>{PRIORITIES.map((s) => <option key={s}>{s}</option>)}</Select>
        <Select value={type} onChange={(e) => setType(e.target.value)} className="w-44"><option value="">Any type</option><option>Client Project</option><option>Internal Project</option></Select>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white"><Empty title={data.projects.length ? "No projects match these filters" : "No projects yet"} hint={data.projects.length ? undefined : "Create your first project to start tracking tasks and discussions."} action={!data.projects.length ? <Button onClick={() => setForm(true)}>New project</Button> : undefined} /></div>
      ) : (
        <TableWrap>
          <thead><tr><Th>Project</Th><Th>Type</Th><Th>Priority</Th><Th>Status</Th><Th>Developers</Th><Th>Tasks</Th><Th>Progress</Th><Th>Delivery</Th></tr></thead>
          <tbody>
            {rows.map((p) => {
              const pt = data.tasks.filter((t) => t.project_id === p.id);
              const flagged = p.status !== "Completed" && pt.some((t) => t.status === "Blocked" || isOverdue(t as any));
              return (
                <tr key={p.id} className={flagged ? "bg-red-50/60" : "hover:bg-slate-50"}>
                  <Td><Link href={`/projects/${p.id}`} className="inline-flex items-center gap-1.5 font-medium hover:underline">{flagged && <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-label="Has blocked or overdue tasks" />}{p.name}</Link>
                    {p.client_name && <p className="text-xs text-slate-500">{p.client_name}</p>}</Td>
                  <Td className="text-xs text-slate-600">{p.project_type}</Td>
                  <Td><Badge label={p.priority} /></Td><Td><Badge label={p.status} /></Td>
                  <Td>{p.project_developers.length}</Td><Td>{pt.filter((t) => t.status === "Completed").length}/{pt.length}</Td>
                  <Td><ProgressBar value={progress(pt)} /></Td><Td className="whitespace-nowrap">{fmtDate(p.expected_delivery_date)}</Td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
      <ProjectForm open={form} onClose={() => setForm(false)} onSaved={() => { reload(); lk.reload(); }} developers={lk.data!.developers} />
    </>
  );
}
