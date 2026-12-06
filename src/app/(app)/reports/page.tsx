"use client";
import { Download } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { unwrap, useAsync } from "@/lib/hooks";
import { assignedTo, isOverdue, progress, workload } from "@/lib/calc";
import { PRIORITIES, TASK_STATUSES } from "@/lib/constants";
import { Badge, Button, Card, ErrorBox, Loading, PageHeader, StatCard, TableWrap, Td, Th } from "@/components/ui";
import { downloadCsv, fmtDate } from "@/lib/utils";

export default function ReportsPage() {
  const { data, loading, error, reload } = useAsync(async () => {
    const c = sb();
    const [projects, developers, tasks] = await Promise.all([
      unwrap<any[]>(c.from("projects").select("*").order("name")),
      unwrap<any[]>(c.from("developers").select("*").order("full_name")),
      unwrap<any[]>(c.from("tasks").select("*, task_developers(developer_id)")),
    ]);
    return { projects, developers, tasks };
  });
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error || ""} retry={reload} />;
  const { projects, developers, tasks } = data;
  const stamp = new Date().toISOString().slice(0, 10);
  const pn = (id: string) => projects.find((p) => p.id === id)?.name || "";
  const dn = (id: string) => developers.find((d) => d.id === id)?.full_name || "";

  const projRows = projects.map((p) => {
    const pt = tasks.filter((t) => t.project_id === p.id);
    return { p, total: pt.length, done: pt.filter((t) => t.status === "Completed").length, pct: progress(pt), overdue: pt.filter(isOverdue).length };
  });
  const devRows = developers.map((d) => {
    const dt = tasks.filter((t) => assignedTo(t, d.id));
    return { d, assigned: dt.length, done: dt.filter((t) => t.status === "Completed").length, pending: dt.filter((t) => t.status === "Not Started" || t.status === "In Progress").length, blocked: dt.filter((t) => t.status === "Blocked").length, overdue: dt.filter(isOverdue).length, load: workload(dt).level };
  });
  const overdue = tasks.filter(isOverdue);
  const completed = tasks.filter((t) => t.status === "Completed");
  const count = (s: string) => projects.filter((p) => p.status === s).length;

  const exportProjects = () => downloadCsv(`project-report-${stamp}.csv`, [["Project", "Status", "Priority", "Total tasks", "Completed tasks", "Completion %", "Overdue tasks"], ...projRows.map((r) => [r.p.name, r.p.status, r.p.priority, r.total, r.done, r.pct, r.overdue])]);
  const exportDevs = () => downloadCsv(`developer-report-${stamp}.csv`, [["Developer", "Active", "Assigned", "Completed", "Pending", "Blocked", "Overdue", "Workload"], ...devRows.map((r) => [r.d.full_name, r.d.is_active ? "Yes" : "No", r.assigned, r.done, r.pending, r.blocked, r.overdue, r.load])]);
  const exportTasks = () => downloadCsv(`task-report-${stamp}.csv`, [["Task", "Project", "Primary developer", "Priority", "Status", "Start date", "Due date", "Overdue", "Next action"], ...tasks.map((t) => [t.title, pn(t.project_id), dn(t.primary_developer_id), t.priority, t.status, t.start_date, t.due_date, isOverdue(t) ? "Yes" : "No", t.next_action])]);

  return (
    <>
      <PageHeader title="Reports" subtitle="Simple summaries from live data. Export any report as CSV." />

      <Card title="Project report" action={<Button size="sm" variant="outline" onClick={exportProjects}><Download className="h-3.5 w-3.5" />Export CSV</Button>}>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Total projects" value={projects.length} /><StatCard label="Active" value={count("Active")} />
          <StatCard label="Completed" value={count("Completed")} tone="green" /><StatCard label="On hold" value={count("On Hold")} />
        </div>
        <TableWrap>
          <thead><tr><Th>Project</Th><Th>Status</Th><Th>Tasks</Th><Th>Completed</Th><Th>Completion</Th><Th>Overdue</Th></tr></thead>
          <tbody>{projRows.map((r) => <tr key={r.p.id}><Td>{r.p.name}</Td><Td><Badge label={r.p.status} /></Td><Td>{r.total}</Td><Td>{r.done}</Td><Td>{r.pct}%</Td><Td className={r.overdue ? "font-medium text-red-600" : ""}>{r.overdue}</Td></tr>)}</tbody>
        </TableWrap>
        {projects.length === 0 && <p className="mt-3 text-sm text-slate-500">No projects yet.</p>}
      </Card>

      <Card title="Developer report" className="mt-5" action={<Button size="sm" variant="outline" onClick={exportDevs}><Download className="h-3.5 w-3.5" />Export CSV</Button>}>
        <TableWrap>
          <thead><tr><Th>Developer</Th><Th>Assigned</Th><Th>Completed</Th><Th>Pending</Th><Th>Blocked</Th><Th>Overdue</Th><Th>Workload</Th></tr></thead>
          <tbody>{devRows.map((r) => <tr key={r.d.id}><Td>{r.d.full_name}{!r.d.is_active && <span className="ml-2"><Badge label="Inactive" /></span>}</Td><Td>{r.assigned}</Td><Td>{r.done}</Td><Td>{r.pending}</Td>
            <Td className={r.blocked ? "font-medium text-red-600" : ""}>{r.blocked}</Td><Td className={r.overdue ? "font-medium text-red-600" : ""}>{r.overdue}</Td><Td><Badge label={r.load} /></Td></tr>)}</tbody>
        </TableWrap>
        {developers.length === 0 && <p className="mt-3 text-sm text-slate-500">No developers yet.</p>}
      </Card>

      <Card title="Task report" className="mt-5" action={<Button size="sm" variant="outline" onClick={exportTasks}><Download className="h-3.5 w-3.5" />Export CSV</Button>}>
        <div className="grid gap-5 md:grid-cols-2">
          <div><h3 className="mb-2 text-xs font-medium text-slate-500">By status</h3>
            <ul className="space-y-1.5 text-sm">{TASK_STATUSES.map((s) => <li key={s} className="flex items-center justify-between"><Badge label={s} /><span>{tasks.filter((t) => t.status === s).length}</span></li>)}</ul></div>
          <div><h3 className="mb-2 text-xs font-medium text-slate-500">By priority</h3>
            <ul className="space-y-1.5 text-sm">{PRIORITIES.map((s) => <li key={s} className="flex items-center justify-between"><Badge label={s} /><span>{tasks.filter((t) => t.priority === s).length}</span></li>)}</ul></div>
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div><h3 className="mb-2 text-xs font-medium text-slate-500">Overdue tasks ({overdue.length})</h3>
            {overdue.length === 0 ? <p className="text-sm text-slate-500">None.</p> : <ul className="space-y-1.5 text-sm">{overdue.map((t) => <li key={t.id}>{t.title} <span className="text-xs text-slate-500">· {pn(t.project_id)} · due {fmtDate(t.due_date)}</span></li>)}</ul>}</div>
          <div><h3 className="mb-2 text-xs font-medium text-slate-500">Completed tasks ({completed.length})</h3>
            {completed.length === 0 ? <p className="text-sm text-slate-500">None yet.</p> : <ul className="max-h-60 space-y-1.5 overflow-y-auto text-sm">{completed.map((t) => <li key={t.id}>{t.title} <span className="text-xs text-slate-500">· {pn(t.project_id)}</span></li>)}</ul>}</div>
        </div>
      </Card>
    </>
  );
}
