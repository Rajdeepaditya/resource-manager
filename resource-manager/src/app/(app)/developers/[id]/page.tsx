"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Pencil, UserCheck, UserX } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { remove, unwrap, useAsync, useLookups } from "@/lib/hooks";
import { addDays, assignedTo, isOpen, isOverdue, today, workload } from "@/lib/calc";
import { Badge, Button, Card, ConfirmDialog, Empty, ErrorBox, Loading, StatCard, useToast } from "@/components/ui";
import { DeveloperForm, TaskForm } from "@/components/forms";
import TaskTable from "@/components/task-table";
import TaskDetail from "@/components/task-detail";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export default function DeveloperDetail() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const lk = useLookups();
  const { data, loading, error, reload } = useAsync(async () => {
    const c = sb();
    const [dev, tasks, pd] = await Promise.all([
      unwrap<any>(c.from("developers").select("*").eq("id", id).maybeSingle()),
      unwrap<any[]>(c.from("tasks").select("*, task_developers(developer_id)")),
      unwrap<any[]>(c.from("project_developers").select("project_id").eq("developer_id", id)),
    ]);
    const mine = tasks.filter((t) => assignedTo(t, id));
    const ids = mine.map((t) => t.id);
    const activity = ids.length ? await unwrap<any[]>(c.from("activity_logs").select("*").eq("entity_type", "task").in("entity_id", ids).order("created_at", { ascending: false }).limit(12)) : [];
    return { dev, mine, pd, activity };
  }, [id]);
  const [edit, setEdit] = useState(false); const [form, setForm] = useState<any>(null); const [view, setView] = useState<any>(null); const [del, setDel] = useState<any>(null);

  if (loading || lk.loading) return <Loading />;
  if (error || lk.error) return <ErrorBox message={error || lk.error || ""} retry={() => { reload(); lk.reload(); }} />;
  if (!data?.dev) return <Empty title="Developer not found" action={<Link href="/developers" className="text-sm underline">Back to developers</Link>} />;
  const { dev: d, mine, pd, activity } = data;
  const { developers, projects } = lk.data!;
  const refresh = () => { reload(); lk.reload(); };
  const w = workload(mine);
  const current = mine.filter((t) => t.status === "In Progress" || t.status === "Not Started");
  const blocked = mine.filter((t) => t.status === "Blocked");
  const done = mine.filter((t) => t.status === "Completed");
  const upcoming = mine.filter((t) => isOpen(t) && t.due_date && t.due_date >= today() && t.due_date <= addDays(14));
  const myProjects = projects.filter((p) => pd.some((x) => x.project_id === p.id));
  const common = { projects, developers, onOpen: setView, onEdit: setForm, onDelete: setDel };

  async function toggleActive() {
    const { error } = await sb().from("developers").update({ is_active: !d.is_active }).eq("id", id);
    if (error) toast(error.message, "error"); else { toast(d.is_active ? "Developer deactivated" : "Developer reactivated"); reload(); }
  }
  async function deleteTask() {
    try { await remove("tasks", del.id); toast("Task deleted"); setDel(null); setView(null); reload(); }
    catch (e: any) { toast(e.message, "error"); }
  }
  const Section = ({ title, list }: { title: string; list: any[] }) => (
    <Card title={`${title} (${list.length})`} className="mt-5">
      {list.length === 0 ? <p className="text-sm text-slate-500">None.</p> : <TaskTable tasks={list} {...common} hide={["developer"]} />}
    </Card>
  );

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/developers" className="text-xs text-slate-500 hover:underline">← Developers</Link>
          <h1 className="mt-1 text-xl font-semibold">{d.full_name}</h1>
          <p className="text-sm text-slate-500">{d.designation || "No designation"}</p>
          <div className="mt-2 flex gap-2">{!d.is_active && <Badge label="Inactive" />}<Badge label={w.level} /></div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="h-4 w-4" />Edit</Button>
          <Button variant="outline" onClick={toggleActive}>{d.is_active ? <><UserX className="h-4 w-4" />Deactivate</> : <><UserCheck className="h-4 w-4" />Reactivate</>}</Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Information">
          <dl className="space-y-2 text-sm">
            <div><dt className="text-xs text-slate-500">Skills</dt><dd>{(d.skills || []).length ? <span className="flex flex-wrap gap-1">{d.skills.map((s: string) => <span key={s} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{s}</span>)}</span> : "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">Email</dt><dd>{d.email || "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">Phone</dt><dd>{d.phone || "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">Joined</dt><dd>{fmtDate(d.joining_date)}</dd></div>
            {d.notes && <div><dt className="text-xs text-slate-500">Notes</dt><dd className="whitespace-pre-wrap">{d.notes}</dd></div>}
          </dl>
        </Card>
        <div className="space-y-5 lg:col-span-2">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Open tasks" value={w.open} /><StatCard label="Completed" value={done.length} tone="green" />
            <StatCard label="Blocked" value={blocked.length} tone="red" /><StatCard label="Overdue" value={mine.filter(isOverdue).length} tone="red" />
          </div>
          <Card title="Assigned projects">
            {myProjects.length === 0 ? <p className="text-sm text-slate-500">Not assigned to any project.</p> :
              <div className="flex flex-wrap gap-2">{myProjects.map((p) => <Link key={p.id} href={`/projects/${p.id}`} className="rounded-md border border-slate-200 px-2.5 py-1 text-sm hover:bg-slate-50">{p.name}</Link>)}</div>}
          </Card>
        </div>
      </div>

      {mine.length === 0 && <div className="mt-5 rounded-lg border border-slate-200 bg-white"><Empty title="No tasks assigned" hint="That is fine. Developers do not need daily assignments." /></div>}
      {current.length > 0 && <Section title="Current tasks" list={current} />}
      {blocked.length > 0 && <Section title="Blocked tasks" list={blocked} />}
      {upcoming.length > 0 && <Section title="Upcoming deadlines (14 days)" list={upcoming} />}
      {done.length > 0 && <Section title="Completed tasks" list={done} />}

      <Card title="Recent activity" className="mt-5">
        {activity.length === 0 ? <p className="text-sm text-slate-500">No activity yet.</p> :
          <ul className="divide-y divide-slate-100">{activity.map((a) => <li key={a.id} className="flex justify-between gap-3 py-2 text-sm"><span>{a.action === "note" ? `Note: ${a.description}` : a.description}</span><span className="shrink-0 text-xs text-slate-500">{fmtDateTime(a.created_at)}</span></li>)}</ul>}
      </Card>

      <DeveloperForm open={edit} onClose={() => setEdit(false)} onSaved={refresh} initial={d} />
      <TaskForm open={!!form} onClose={() => setForm(null)} onSaved={() => { refresh(); setView(null); }} initial={form} developers={developers} projects={projects} />
      <TaskDetail task={view} projects={projects} developers={developers} onClose={() => setView(null)} onEdit={() => { setForm(view); setView(null); }} onDelete={() => setDel(view)} />
      <ConfirmDialog open={!!del} title="Delete task" message={`Delete "${del?.title}"? This cannot be undone.`} onClose={() => setDel(null)} onConfirm={deleteTask} />
    </>
  );
}
