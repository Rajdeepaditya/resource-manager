"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Archive, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { remove, unwrap, useAsync, useLookups } from "@/lib/hooks";
import { isOpen, isOverdue, progress, workload } from "@/lib/calc";
import { Badge, Button, Card, ConfirmDialog, Empty, ErrorBox, Input, Loading, ProgressBar, useToast } from "@/components/ui";
import { DecisionForm, DiscussionForm, FollowUpForm, ProjectForm, TaskForm } from "@/components/forms";
import TaskTable from "@/components/task-table";
import TaskDetail from "@/components/task-detail";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const lk = useLookups();
  const { data, loading, error, reload } = useAsync(async () => {
    const c = sb();
    const [project, tasks, milestones, discussions, decisions, followups, activity] = await Promise.all([
      unwrap<any>(c.from("projects").select("*, project_developers(developer_id)").eq("id", id).maybeSingle()),
      unwrap<any[]>(c.from("tasks").select("*, task_developers(developer_id)").eq("project_id", id).order("due_date", { nullsFirst: false })),
      unwrap<any[]>(c.from("milestones").select("*").eq("project_id", id).order("due_date", { nullsFirst: false })),
      unwrap<any[]>(c.from("discussions").select("id,title,discussion_date,summary").eq("project_id", id).order("discussion_date", { ascending: false })),
      unwrap<any[]>(c.from("decisions").select("id,title,decision_date,approved_by").eq("project_id", id).order("decision_date", { ascending: false })),
      unwrap<any[]>(c.from("follow_ups").select("id,title,due_date,status,priority").eq("project_id", id).order("due_date")),
      unwrap<any[]>(c.from("activity_logs").select("*").eq("project_id", id).order("created_at", { ascending: false }).limit(15)),
    ]);
    return { project, tasks, milestones, discussions, decisions, followups, activity };
  }, [id]);

  const [edit, setEdit] = useState(false); const [taskForm, setTaskForm] = useState<any>(null); const [taskView, setTaskView] = useState<any>(null);
  const [del, setDel] = useState(false); const [delTask, setDelTask] = useState<any>(null);
  const [dForm, setDForm] = useState(false); const [decForm, setDecForm] = useState(false); const [fuForm, setFuForm] = useState(false);
  const [ms, setMs] = useState({ title: "", due_date: "" });

  if (loading || lk.loading) return <Loading />;
  if (error || lk.error) return <ErrorBox message={error || lk.error || ""} retry={() => { reload(); lk.reload(); }} />;
  if (!data?.project) return <Empty title="Project not found" action={<Link href="/projects" className="text-sm underline">Back to projects</Link>} />;

  const { project: p, tasks, milestones, discussions, decisions, followups, activity } = data;
  const { developers, projects } = lk.data!;
  const devIds: string[] = p.project_developers.map((x: any) => x.developer_id);
  const assigned = developers.filter((d) => devIds.includes(d.id));
  const flagged = tasks.some((t) => t.status === "Blocked" || isOverdue(t));
  const counts = ["Not Started", "In Progress", "Blocked", "Completed"].map((s) => [s, tasks.filter((t) => t.status === s).length] as const);
  const refresh = () => { reload(); lk.reload(); };

  async function archive() {
    const { error } = await sb().from("projects").update({ status: "Archived" }).eq("id", id);
    if (error) return toast(error.message, "error");
    toast("Project archived"); reload();
  }
  async function deleteProject() {
    try { await remove("projects", id); toast("Project deleted"); router.replace("/projects"); }
    catch (e: any) { toast(e.message, "error"); }
  }
  async function addMilestone() {
    if (!ms.title.trim()) return toast("Enter a milestone title", "error");
    const { error } = await sb().from("milestones").insert({ project_id: id, title: ms.title.trim(), due_date: ms.due_date || null });
    if (error) return toast(error.message, "error");
    setMs({ title: "", due_date: "" }); reload();
  }
  async function toggleMs(m: any) {
    const { error } = await sb().from("milestones").update({ is_completed: !m.is_completed }).eq("id", m.id);
    if (error) toast(error.message, "error"); else reload();
  }
  async function delMs(m: any) { try { await remove("milestones", m.id); reload(); } catch (e: any) { toast(e.message, "error"); } }
  async function quickStatus(t: any, status: string) {
    const { error } = await sb().from("tasks").update({ status }).eq("id", t.id);
    if (error) toast(error.message, "error"); else { toast("Status updated"); reload(); }
  }
  async function deleteTask() {
    try { await remove("tasks", delTask.id); toast("Task deleted"); setDelTask(null); setTaskView(null); reload(); }
    catch (e: any) { toast(e.message, "error"); }
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/projects" className="text-xs text-slate-500 hover:underline">← Projects</Link>
          <h1 className="mt-1 text-xl font-semibold">{p.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2"><Badge label={p.status} /><Badge label={p.priority} /><span className="text-xs text-slate-500">{p.project_type}{p.client_name ? ` · ${p.client_name}` : ""}</span>
            {flagged && <Badge label="Blocked" className="" />}{flagged && <span className="text-xs text-red-600">Has blocked or overdue tasks</span>}</div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="h-4 w-4" />Edit</Button>
          {p.status !== "Archived" && <Button variant="outline" onClick={archive}><Archive className="h-4 w-4" />Archive</Button>}
          <Button variant="outline" className="text-red-600" onClick={() => setDel(true)}><Trash2 className="h-4 w-4" />Delete</Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Overview" className="lg:col-span-2">
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-slate-500">Start date</dt><dd>{fmtDate(p.start_date)}</dd></div>
            <div><dt className="text-xs text-slate-500">Expected delivery</dt><dd>{fmtDate(p.expected_delivery_date)}</dd></div>
            <div><dt className="text-xs text-slate-500">Progress</dt><dd><ProgressBar value={progress(tasks)} /></dd></div>
          </dl>
          {p.description && <p className="mt-4 whitespace-pre-wrap text-sm">{p.description}</p>}
          {p.notes && <div className="mt-4 rounded-md bg-slate-50 p-3 text-sm"><p className="mb-1 text-xs font-medium text-slate-500">Important notes</p><p className="whitespace-pre-wrap">{p.notes}</p></div>}
          <div className="mt-4 flex flex-wrap gap-2">{counts.map(([s, n]) => <span key={s} className="flex items-center gap-1.5 text-xs"><Badge label={s} />{n}</span>)}</div>
        </Card>
        <div className="space-y-5">
          <Card title="Assigned developers">
            {assigned.length === 0 ? <p className="text-sm text-slate-500">No developers assigned. Edit the project to add some.</p> : (
              <ul className="space-y-2 text-sm">{assigned.map((d) => {
                const w = workload(tasks.filter((t) => t.primary_developer_id === d.id || t.task_developers.some((x: any) => x.developer_id === d.id)));
                return <li key={d.id} className="flex items-center justify-between"><Link href={`/developers/${d.id}`} className="hover:underline">{d.full_name}{!d.is_active && " (inactive)"}</Link><span className="text-xs text-slate-500">{w.open} open here</span></li>;
              })}</ul>
            )}
          </Card>
          <Card title="Documents and links">
            {(p.links || []).length === 0 ? <p className="text-sm text-slate-500">No links added.</p> : (
              <ul className="space-y-1.5 text-sm">{p.links.map((l: any, i: number) => <li key={i}><a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:underline"><ExternalLink className="h-3.5 w-3.5" />{l.title}</a></li>)}</ul>
            )}
          </Card>
        </div>
      </div>

      <Card title={`Tasks (${tasks.length})`} className="mt-5" action={<Button size="sm" onClick={() => setTaskForm({})}><Plus className="h-3.5 w-3.5" />Add task</Button>}>
        {tasks.length === 0 ? <Empty title="No tasks yet" hint="Every task belongs to this project and has one responsible developer." /> :
          <TaskTable tasks={tasks} projects={projects} developers={developers} hide={["project"]} onOpen={setTaskView} onEdit={setTaskForm} onDelete={setDelTask} onStatus={quickStatus} />}
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Milestones">
          <ul className="divide-y divide-slate-100">
            {milestones.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2 text-sm">
                <input type="checkbox" checked={m.is_completed} onChange={() => toggleMs(m)} aria-label={`Mark ${m.title} complete`} />
                <span className={`min-w-0 flex-1 truncate ${m.is_completed ? "text-slate-400 line-through" : ""}`}>{m.title}</span>
                <span className="text-xs text-slate-500">{fmtDate(m.due_date)}</span>
                <button aria-label="Delete milestone" onClick={() => delMs(m)}><Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-red-600" /></button>
              </li>
            ))}
          </ul>
          {milestones.length === 0 && <p className="mb-2 text-sm text-slate-500">No milestones yet.</p>}
          <div className="mt-3 flex gap-2">
            <Input placeholder="New milestone" value={ms.title} onChange={(e) => setMs({ ...ms, title: e.target.value })} />
            <Input type="date" value={ms.due_date} onChange={(e) => setMs({ ...ms, due_date: e.target.value })} className="w-40" />
            <Button onClick={addMilestone}>Add</Button>
          </div>
        </Card>
        <Card title="Recent activity">
          {activity.length === 0 ? <p className="text-sm text-slate-500">No activity yet.</p> : (
            <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">{activity.map((a) => (
              <li key={a.id} className="py-2 text-sm"><p>{a.action === "note" ? `Note: ${a.description}` : a.description}</p><p className="text-xs text-slate-500">{fmtDateTime(a.created_at)}</p></li>
            ))}</ul>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card title={`Discussions (${discussions.length})`} action={<Button size="sm" variant="outline" onClick={() => setDForm(true)}><Plus className="h-3.5 w-3.5" />Record</Button>}>
          {discussions.length === 0 ? <p className="text-sm text-slate-500">None recorded.</p> : <ul className="space-y-2 text-sm">{discussions.map((d) => <li key={d.id}><Link className="hover:underline" href={`/discussions?open=${d.id}`}>{d.title}</Link><p className="text-xs text-slate-500">{fmtDate(d.discussion_date)}</p></li>)}</ul>}
        </Card>
        <Card title={`Decisions (${decisions.length})`} action={<Button size="sm" variant="outline" onClick={() => setDecForm(true)}><Plus className="h-3.5 w-3.5" />Record</Button>}>
          {decisions.length === 0 ? <p className="text-sm text-slate-500">None recorded.</p> : <ul className="space-y-2 text-sm">{decisions.map((d) => <li key={d.id}><Link className="hover:underline" href={`/decisions?open=${d.id}`}>{d.title}</Link><p className="text-xs text-slate-500">{fmtDate(d.decision_date)}{d.approved_by && ` · ${d.approved_by}`}</p></li>)}</ul>}
        </Card>
        <Card title={`Follow-ups (${followups.length})`} action={<Button size="sm" variant="outline" onClick={() => setFuForm(true)}><Plus className="h-3.5 w-3.5" />New</Button>}>
          {followups.length === 0 ? <p className="text-sm text-slate-500">None yet.</p> : <ul className="space-y-2 text-sm">{followups.map((f) => <li key={f.id} className="flex items-center justify-between gap-2"><Link className="truncate hover:underline" href={`/follow-ups?open=${f.id}`}>{f.title}</Link><Badge label={f.status} /></li>)}</ul>}
        </Card>
      </div>

      <ProjectForm open={edit} onClose={() => setEdit(false)} onSaved={refresh} initial={p} developers={developers} />
      <TaskForm open={!!taskForm} onClose={() => setTaskForm(null)} onSaved={() => { refresh(); setTaskView(null); }} initial={taskForm?.id ? taskForm : undefined} developers={developers} projects={projects} defaults={{ project_id: id }} />
      <DiscussionForm open={dForm} onClose={() => setDForm(false)} onSaved={refresh} developers={developers} projects={projects} defaults={{ project_id: id }} />
      <DecisionForm open={decForm} onClose={() => setDecForm(false)} onSaved={refresh} projects={projects} defaults={{ project_id: id }} />
      <FollowUpForm open={fuForm} onClose={() => setFuForm(false)} onSaved={refresh} developers={developers} projects={projects} defaults={{ project_id: id }} />
      <TaskDetail task={taskView} projects={projects} developers={developers} onClose={() => setTaskView(null)} onEdit={() => { setTaskForm(taskView); setTaskView(null); }} onDelete={() => setDelTask(taskView)} />
      <ConfirmDialog open={!!delTask} title="Delete task" message={`Delete "${delTask?.title}"? This cannot be undone. Mark it Completed instead if you want to keep it in history.`} onClose={() => setDelTask(null)} onConfirm={deleteTask} />
      <ConfirmDialog open={del} title="Delete project" message={`Permanently delete "${p.name}" together with its ${tasks.length} task(s), discussions, decisions, follow-ups and milestones? Archive the project instead to keep it for reference.`} onClose={() => setDel(false)} onConfirm={deleteProject} />
    </>
  );
}
