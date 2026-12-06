"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { remove, unwrap, useAsync, useLookups } from "@/lib/hooks";
import { assignedTo, isOverdue, prioIndex } from "@/lib/calc";
import { PRIORITIES } from "@/lib/constants";
import { Button, ConfirmDialog, Empty, ErrorBox, Input, Loading, PageHeader, Select, useToast } from "@/components/ui";
import { TaskForm } from "@/components/forms";
import TaskTable from "@/components/task-table";
import TaskDetail from "@/components/task-detail";
import { cn } from "@/lib/utils";

const TABS = ["All", "Not Started", "In Progress", "Blocked", "Completed", "Overdue"];

export default function TasksPage() {
  const { toast } = useToast();
  const openId = useSearchParams().get("open");
  const lk = useLookups();
  const { data: tasks, loading, error, reload } = useAsync(() => unwrap<any[]>(sb().from("tasks").select("*, task_developers(developer_id)")));
  const [tab, setTab] = useState("All"); const [q, setQ] = useState("");
  const [project, setProject] = useState(""); const [dev, setDev] = useState(""); const [prio, setPrio] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" }>({ key: "due_date", dir: "asc" });
  const [form, setForm] = useState<any>(null); const [view, setView] = useState<any>(null); const [del, setDel] = useState<any>(null);

  useEffect(() => { if (openId && tasks) { const t = tasks.find((x) => x.id === openId); if (t) setView(t); } }, [openId, tasks]);

  const rows = useMemo(() => {
    if (!tasks || !lk.data) return [];
    const pn = (id: string) => lk.data!.projects.find((p) => p.id === id)?.name || "";
    const dn = (id: string) => lk.data!.developers.find((d) => d.id === id)?.full_name || "";
    const val = (t: any) => ({ title: t.title.toLowerCase(), project: pn(t.project_id), developer: dn(t.primary_developer_id), priority: prioIndex(t.priority), status: t.status, due_date: t.due_date || "9999-12-31" } as any)[sort.key];
    return tasks
      .filter((t) => (tab === "All" ? true : tab === "Overdue" ? isOverdue(t) : t.status === tab))
      .filter((t) => (!project || t.project_id === project) && (!dev || assignedTo(t, dev)) && (!prio || t.priority === prio))
      .filter((t) => !q || `${t.title} ${t.description || ""} ${t.next_action || ""} ${t.notes || ""}`.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * (sort.dir === "asc" ? 1 : -1); });
  }, [tasks, lk.data, tab, q, project, dev, prio, sort]);

  if (loading || lk.loading) return <Loading />;
  if (error || lk.error || !tasks) return <ErrorBox message={error || lk.error || ""} retry={() => { reload(); lk.reload(); }} />;
  const { developers, projects } = lk.data!;
  const count = (t: string) => (t === "All" ? tasks.length : t === "Overdue" ? tasks.filter(isOverdue).length : tasks.filter((x) => x.status === t).length);

  async function quickStatus(t: any, status: string) {
    const { error } = await sb().from("tasks").update({ status }).eq("id", t.id);
    if (error) toast(error.message, "error"); else { toast("Status updated"); reload(); }
  }
  async function deleteTask() {
    try { await remove("tasks", del.id); toast("Task deleted"); setDel(null); setView(null); reload(); }
    catch (e: any) { toast(e.message, "error"); }
  }

  return (
    <>
      <PageHeader title="Tasks" action={<Button onClick={() => setForm({})} disabled={!projects.length || !developers.length}><Plus className="h-4 w-4" />New task</Button>} />
      {(!projects.length || !developers.length) && <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Add at least one project and one developer before creating tasks.</p>}
      <div className="mb-3 flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 px-3 py-2 text-sm", tab === t ? "border-slate-900 font-medium" : "border-transparent text-slate-500 hover:text-slate-900")}>
            {t} <span className="text-xs text-slate-400">{count(t)}</span>
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Search tasks…" value={q} onChange={(e) => setQ(e.target.value)} className="w-56" />
        <Select value={project} onChange={(e) => setProject(e.target.value)} className="w-48"><option value="">All projects</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        <Select value={dev} onChange={(e) => setDev(e.target.value)} className="w-48"><option value="">All developers</option>{developers.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}</Select>
        <Select value={prio} onChange={(e) => setPrio(e.target.value)} className="w-36"><option value="">Any priority</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</Select>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white"><Empty title={tasks.length ? "No tasks match these filters" : "No tasks yet"} hint={tasks.length ? undefined : "Create a task and assign it to a project and a developer."} /></div>
      ) : (
        <TaskTable tasks={rows} projects={projects} developers={developers} sort={sort} onSort={(k) => setSort((s) => ({ key: k, dir: s.key === k && s.dir === "asc" ? "desc" : "asc" }))}
          onOpen={setView} onEdit={setForm} onDelete={setDel} onStatus={quickStatus} />
      )}
      <TaskForm open={!!form} onClose={() => setForm(null)} onSaved={() => { reload(); setView(null); }} initial={form?.id ? form : undefined} developers={developers} projects={projects} />
      <TaskDetail task={view} projects={projects} developers={developers} onClose={() => setView(null)} onEdit={() => { setForm(view); setView(null); }} onDelete={() => setDel(view)} />
      <ConfirmDialog open={!!del} title="Delete task" message={`Delete "${del?.title}"? This cannot be undone. Mark it Completed instead if you want to keep it in history.`} onClose={() => setDel(null)} onConfirm={deleteTask} />
    </>
  );
}
