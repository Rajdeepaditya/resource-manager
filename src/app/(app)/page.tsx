"use client";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { unwrap, useAsync } from "@/lib/hooks";
import { addDays, assignedTo, fuOverdue, isOpen, isOverdue, progress, today, workload } from "@/lib/calc";
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader, ProgressBar, StatCard, TableWrap, Td, Th } from "@/components/ui";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export default function Dashboard() {
  const { data, loading, error, reload } = useAsync(async () => {
    const c = sb();
    const [projects, developers, tasks, pd, followups, milestones, discussions, activity] = await Promise.all([
      unwrap<any[]>(c.from("projects").select("*")),
      unwrap<any[]>(c.from("developers").select("*")),
      unwrap<any[]>(c.from("tasks").select("*, task_developers(developer_id)")),
      unwrap<any[]>(c.from("project_developers").select("project_id,developer_id")),
      unwrap<any[]>(c.from("follow_ups").select("*").eq("status", "Pending")),
      unwrap<any[]>(c.from("milestones").select("*").eq("is_completed", false)),
      unwrap<any[]>(c.from("discussions").select("id,title,follow_up_date").not("follow_up_date", "is", null)),
      unwrap<any[]>(c.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(12)),
    ]);
    return { projects, developers, tasks, pd, followups, milestones, discussions, activity };
  });

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error || "Unknown error"} retry={reload} />;
  const { projects, developers, tasks, pd, followups, milestones, discussions, activity } = data;
  const t0 = today(), soon = addDays(14);
  const activeDevs = developers.filter((d) => d.is_active);
  const devActive = (id: string) => developers.find((d) => d.id === id)?.is_active;
  const devName = (id: string) => developers.find((d) => d.id === id)?.full_name || "—";
  const projName = (id: string) => projects.find((p) => p.id === id)?.name || "—";

  const open = tasks.filter(isOpen);
  const overdue = tasks.filter(isOverdue);
  const blocked = tasks.filter((t) => t.status === "Blocked");

  // Tasks requiring attention (a task can match several reasons)
  const attention = tasks.filter(isOpen).map((t) => {
    const why: string[] = [];
    if (isOverdue(t)) why.push("Overdue");
    if (t.status === "Blocked") why.push("Blocked");
    if (t.priority === "Critical") why.push("Critical");
    if (!devActive(t.primary_developer_id)) why.push("Reassign");
    return { t, why };
  }).filter((x) => x.why.length).slice(0, 12);

  const activeProjects = projects.filter((p) => p.status === "Active");
  const upcomingTasks = tasks.filter((t) => isOpen(t) && t.due_date && t.due_date >= t0 && t.due_date <= soon).map((t) => ({ kind: "Task", id: t.id, title: t.title, date: t.due_date, sub: projName(t.project_id), href: `/tasks?open=${t.id}` }));
  const upcomingMs = milestones.filter((m) => m.due_date && m.due_date <= soon).map((m) => ({ kind: "Milestone", id: m.id, title: m.title, date: m.due_date, sub: projName(m.project_id), href: `/projects/${m.project_id}` }));
  const deadlines = [...upcomingTasks, ...upcomingMs].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 10);

  const pendingFU = followups.filter((f) => f.due_date <= addDays(7)).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const discFU = discussions.filter((d) => d.follow_up_date <= addDays(7) && d.follow_up_date >= addDays(-14));
  const overdueFU = followups.filter(fuOverdue).length;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Everything below is calculated live from your records." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total projects" value={projects.length} />
        <StatCard label="Active projects" value={projects.filter((p) => p.status === "Active").length} />
        <StatCard label="Completed projects" value={projects.filter((p) => p.status === "Completed").length} tone="green" />
        <StatCard label="Total developers" value={developers.length} />
        <StatCard label="Open tasks" value={tasks.filter((t) => t.status === "Not Started").length} />
        <StatCard label="In-progress tasks" value={tasks.filter((t) => t.status === "In Progress").length} />
        <StatCard label="Blocked tasks" value={blocked.length} tone="red" />
        <StatCard label="Overdue tasks" value={overdue.length} tone="red" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title={`My pending actions${overdueFU ? ` · ${overdueFU} overdue` : ""}`} action={<Link href="/follow-ups" className="text-xs text-slate-500 hover:underline">All follow-ups</Link>}>
          {pendingFU.length + discFU.length === 0 ? <Empty title="Nothing pending" hint="Follow-ups due within a week appear here." /> : (
            <ul className="divide-y divide-slate-100">
              {pendingFU.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <Link href={`/follow-ups?open=${f.id}`} className="min-w-0 truncate hover:underline">{f.title}</Link>
                  <span className="flex shrink-0 items-center gap-2">{fuOverdue(f) && <Badge label="Overdue" />}<span className="text-xs text-slate-500">{fmtDate(f.due_date)}</span></span>
                </li>
              ))}
              {discFU.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <Link href={`/discussions?open=${d.id}`} className="min-w-0 truncate hover:underline">Discussion follow-up: {d.title}</Link>
                  <span className="shrink-0 text-xs text-slate-500">{fmtDate(d.follow_up_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Tasks requiring attention" action={<Link href="/tasks" className="text-xs text-slate-500 hover:underline">All tasks</Link>}>
          {attention.length === 0 ? <Empty title="No tasks need attention" /> : (
            <ul className="divide-y divide-slate-100">
              {attention.map(({ t, why }) => (
                <li key={t.id} className="py-2 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <Link href={`/tasks?open=${t.id}`} className="min-w-0 truncate font-medium hover:underline">{t.title}</Link>
                    <span className="flex shrink-0 gap-1">{why.map((w) => <Badge key={w} label={w} />)}</span>
                  </div>
                  <p className="text-xs text-slate-500">{projName(t.project_id)} · {devName(t.primary_developer_id)}{!devActive(t.primary_developer_id) && " (inactive: reassign)"} · due {fmtDate(t.due_date)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Projects overview" className="mt-5" action={<Link href="/projects" className="text-xs text-slate-500 hover:underline">All projects</Link>}>
        {activeProjects.length === 0 ? <Empty title="No active projects" hint="Projects with the status Active are listed here." action={<Link href="/projects" className="text-sm underline">Go to projects</Link>} /> : (
          <TableWrap>
            <thead><tr><Th>Project</Th><Th>Priority</Th><Th>Status</Th><Th>Developers</Th><Th>Tasks</Th><Th>Done</Th><Th>Progress</Th><Th>Delivery</Th></tr></thead>
            <tbody>
              {activeProjects.map((p) => {
                const pt = tasks.filter((t) => t.project_id === p.id);
                const flagged = pt.some((t) => t.status === "Blocked" || isOverdue(t));
                return (
                  <tr key={p.id} className={flagged ? "bg-red-50/60" : ""}>
                    <Td><Link href={`/projects/${p.id}`} className="inline-flex items-center gap-1.5 font-medium hover:underline">
                      {flagged && <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-label="Has blocked or overdue tasks" />}{p.name}</Link></Td>
                    <Td><Badge label={p.priority} /></Td><Td><Badge label={p.status} /></Td>
                    <Td>{pd.filter((x) => x.project_id === p.id).length}</Td><Td>{pt.length}</Td>
                    <Td>{pt.filter((t) => t.status === "Completed").length}</Td><Td><ProgressBar value={progress(pt)} /></Td>
                    <Td className="whitespace-nowrap">{fmtDate(p.expected_delivery_date)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Developer workload" action={<Link href="/developers" className="text-xs text-slate-500 hover:underline">All developers</Link>}>
          {activeDevs.length === 0 ? <Empty title="No developers yet" action={<Link href="/developers" className="text-sm underline">Add a developer</Link>} /> : (
            <TableWrap>
              <thead><tr><Th>Developer</Th><Th>Open</Th><Th>Done</Th><Th>Blocked</Th><Th>Load</Th></tr></thead>
              <tbody>
                {activeDevs.map((d) => {
                  const dt = tasks.filter((t) => assignedTo(t, d.id));
                  const w = workload(dt);
                  return (
                    <tr key={d.id}>
                      <Td><Link href={`/developers/${d.id}`} className="hover:underline">{d.full_name}</Link></Td>
                      <Td>{w.open}</Td><Td>{dt.filter((t) => t.status === "Completed").length}</Td>
                      <Td className={dt.some((t) => t.status === "Blocked") ? "font-medium text-red-600" : ""}>{dt.filter((t) => t.status === "Blocked").length}</Td>
                      <Td><Badge label={w.level} /></Td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          )}
        </Card>

        <Card title="Upcoming deadlines (next 14 days)">
          {deadlines.length === 0 ? <Empty title="No upcoming deadlines" /> : (
            <ul className="divide-y divide-slate-100">
              {deadlines.map((d) => (
                <li key={d.kind + d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <Link href={d.href} className="min-w-0 hover:underline"><span className="block truncate">{d.title}</span><span className="text-xs text-slate-500">{d.kind} · {d.sub}</span></Link>
                  <span className="shrink-0 text-xs text-slate-600">{fmtDate(d.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Recent activity" className="mt-5">
        {activity.length === 0 ? <Empty title="No activity yet" hint="Creating or updating records will show up here." /> : (
          <ul className="divide-y divide-slate-100">
            {activity.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">{a.action === "note" ? `Note on task: ${a.description}` : a.description}</span>
                <span className="shrink-0 text-xs text-slate-500">{fmtDateTime(a.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
