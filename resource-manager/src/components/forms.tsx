"use client";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { Button, Field, FormFooter, Input, Modal, MultiSelect, Select, Textarea, useToast } from "./ui";
import { FU_STATUSES, PRIORITIES, PROJECT_STATUSES, PROJECT_TYPES, TASK_STATUSES } from "@/lib/constants";
import { today } from "@/lib/calc";

export interface FormProps {
  open: boolean; onClose: () => void; onSaved: () => void; initial?: any;
  developers: any[]; projects: any[]; defaults?: any;
}
const nn = (v: any) => (v === "" || v === undefined ? null : v);
const opts = (a: string[]) => a.map((x) => <option key={x} value={x}>{x}</option>);

async function upsert(table: string, id: string | undefined, payload: any): Promise<string> {
  const c = sb();
  if (id) {
    const { error } = await c.from(table).update(payload).eq("id", id);
    if (error) throw new Error(error.message);
    return id;
  }
  const { data, error } = await c.from(table).insert(payload).select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}
async function syncLinks(table: string, key: string, id: string, devKey: string, devIds: string[]) {
  const c = sb();
  const d = await c.from(table).delete().eq(key, id);
  if (d.error) throw new Error(d.error.message);
  if (devIds.length) {
    const i = await c.from(table).insert(devIds.map((dv) => ({ [key]: id, [devKey]: dv })));
    if (i.error) throw new Error(i.error.message);
  }
}

function useForm<T extends Record<string, any>>(open: boolean, init: T) {
  const [f, setF] = useState<T>(init);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) setF(init); }, [open]);
  const set = (k: keyof T) => (e: any) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }));
  return [f, set, setF] as const;
}
function useSubmit(onSaved: () => void, onClose: () => void) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  async function run(validate: () => Record<string, string>, action: () => Promise<void>, msg: string) {
    const e = validate(); setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try { await action(); toast(msg); onSaved(); onClose(); }
    catch (err: any) { toast(err?.message || "Something went wrong", "error"); }
    finally { setBusy(false); }
  }
  return { busy, errors, run };
}
function useProjectOpts(pid: string, open: boolean) {
  const [o, setO] = useState<{ tasks: any[]; discussions: any[] }>({ tasks: [], discussions: [] });
  useEffect(() => {
    if (!open) return;
    let live = true;
    (async () => {
      const c = sb();
      let tq = c.from("tasks").select("id,title").order("title").limit(300);
      let dq = c.from("discussions").select("id,title,discussion_date").order("discussion_date", { ascending: false }).limit(300);
      if (pid) { tq = tq.eq("project_id", pid); dq = dq.eq("project_id", pid); }
      const [t, d] = await Promise.all([tq, dq]);
      if (live) setO({ tasks: t.data || [], discussions: d.data || [] });
    })();
    return () => { live = false; };
  }, [pid, open]);
  return o;
}
const projectOptions = (projects: any[]) => projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);

/* ---------------- Task ---------------- */
export function TaskForm({ open, onClose, onSaved, initial, developers, projects, defaults }: FormProps) {
  const init = {
    title: initial?.title ?? "", description: initial?.description ?? "",
    project_id: initial?.project_id ?? defaults?.project_id ?? "",
    primary_developer_id: initial?.primary_developer_id ?? defaults?.primary_developer_id ?? "",
    extra: (initial?.task_developers || []).map((x: any) => x.developer_id) as string[],
    priority: initial?.priority ?? "Medium", status: initial?.status ?? "Not Started",
    start_date: initial?.start_date ?? "", due_date: initial?.due_date ?? "",
    next_action: initial?.next_action ?? "", notes: initial?.notes ?? "",
  };
  const [f, set] = useForm(open, init);
  const s = useSubmit(onSaved, onClose);
  const devs = developers.filter((d) => d.is_active || d.id === f.primary_developer_id || f.extra.includes(d.id));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    s.run(() => {
      const er: Record<string, string> = {};
      if (!f.title.trim()) er.title = "Enter a task title";
      if (!f.project_id) er.project_id = "Select a project";
      if (!f.primary_developer_id) er.primary_developer_id = "Select the responsible developer";
      if (f.start_date && f.due_date && f.due_date < f.start_date) er.due_date = "Due date is before the start date";
      return er;
    }, async () => {
      const { extra, ...rest } = f;
      const id = await upsert("tasks", initial?.id, { ...rest, title: rest.title.trim(), start_date: nn(rest.start_date), due_date: nn(rest.due_date) });
      await syncLinks("task_developers", "task_id", id, "developer_id", extra.filter((d: string) => d !== f.primary_developer_id));
    }, initial ? "Task updated" : "Task created");
  };
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Edit task" : "New task"} wide>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Title *" error={s.errors.title} className="sm:col-span-2"><Input value={f.title} onChange={set("title")} autoFocus /></Field>
        <Field label="Project *" error={s.errors.project_id}>
          <Select value={f.project_id} onChange={set("project_id")}><option value="">Select project</option>{projectOptions(projects)}</Select>
        </Field>
        <Field label="Primary developer *" error={s.errors.primary_developer_id}>
          <Select value={f.primary_developer_id} onChange={set("primary_developer_id")}><option value="">Select developer</option>
            {devs.map((d) => <option key={d.id} value={d.id}>{d.full_name}{d.is_active ? "" : " (inactive)"}</option>)}</Select>
        </Field>
        <Field label="Priority"><Select value={f.priority} onChange={set("priority")}>{opts(PRIORITIES)}</Select></Field>
        <Field label="Status"><Select value={f.status} onChange={set("status")}>{opts(TASK_STATUSES)}</Select></Field>
        <Field label="Start date"><Input type="date" value={f.start_date} onChange={set("start_date")} /></Field>
        <Field label="Due date" error={s.errors.due_date}><Input type="date" value={f.due_date} onChange={set("due_date")} /></Field>
        <Field label="Additional developers" className="sm:col-span-2">
          <MultiSelect options={devs.filter((d) => d.id !== f.primary_developer_id).map((d) => ({ value: d.id, label: d.full_name }))} value={f.extra} onChange={set("extra")} empty="Add developers first." />
        </Field>
        <Field label="Next action" className="sm:col-span-2"><Input value={f.next_action} onChange={set("next_action")} /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea value={f.description} onChange={set("description")} /></Field>
        <Field label="Additional notes" className="sm:col-span-2"><Textarea value={f.notes} onChange={set("notes")} /></Field>
        <div className="sm:col-span-2"><FormFooter busy={s.busy} onClose={onClose} /></div>
      </form>
    </Modal>
  );
}

/* ---------------- Project ---------------- */
export function ProjectForm({ open, onClose, onSaved, initial, developers }: Omit<FormProps, "projects"> & { projects?: any[] }) {
  const init = {
    name: initial?.name ?? "", description: initial?.description ?? "",
    project_type: initial?.project_type ?? "Client Project", client_name: initial?.client_name ?? "",
    start_date: initial?.start_date ?? "", expected_delivery_date: initial?.expected_delivery_date ?? "",
    priority: initial?.priority ?? "Medium", status: initial?.status ?? "Planning",
    notes: initial?.notes ?? "", devIds: (initial?.project_developers || []).map((x: any) => x.developer_id) as string[],
    links: (initial?.links || []) as { title: string; url: string }[],
  };
  const [f, set, setF] = useForm(open, init);
  const s = useSubmit(onSaved, onClose);
  const devs = developers.filter((d) => d.is_active || f.devIds.includes(d.id));
  const setLink = (i: number, k: "title" | "url", v: string) => setF((p) => ({ ...p, links: p.links.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    s.run(() => {
      const er: Record<string, string> = {};
      if (!f.name.trim()) er.name = "Enter a project name";
      if (f.start_date && f.expected_delivery_date && f.expected_delivery_date < f.start_date) er.expected_delivery_date = "Delivery is before the start date";
      if (f.links.some((l) => l.url.trim() && !/^https?:\/\//i.test(l.url.trim()))) er.links = "Links must start with http:// or https://";
      return er;
    }, async () => {
      const { devIds, links, ...rest } = f;
      const id = await upsert("projects", initial?.id, {
        ...rest, name: rest.name.trim(), start_date: nn(rest.start_date), expected_delivery_date: nn(rest.expected_delivery_date),
        client_name: rest.project_type === "Client Project" ? nn(rest.client_name) : null,
        links: links.filter((l) => l.url.trim()).map((l) => ({ title: l.title.trim() || l.url.trim(), url: l.url.trim() })),
      });
      await syncLinks("project_developers", "project_id", id, "developer_id", devIds);
    }, initial ? "Project updated" : "Project created");
  };
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Edit project" : "New project"} wide>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Project name *" error={s.errors.name} className="sm:col-span-2"><Input value={f.name} onChange={set("name")} autoFocus /></Field>
        <Field label="Type"><Select value={f.project_type} onChange={set("project_type")}>{opts(PROJECT_TYPES)}</Select></Field>
        {f.project_type === "Client Project" && <Field label="Client name"><Input value={f.client_name} onChange={set("client_name")} /></Field>}
        <Field label="Priority"><Select value={f.priority} onChange={set("priority")}>{opts(PRIORITIES)}</Select></Field>
        <Field label="Status"><Select value={f.status} onChange={set("status")}>{opts(PROJECT_STATUSES)}</Select></Field>
        <Field label="Start date"><Input type="date" value={f.start_date} onChange={set("start_date")} /></Field>
        <Field label="Expected delivery" error={s.errors.expected_delivery_date}><Input type="date" value={f.expected_delivery_date} onChange={set("expected_delivery_date")} /></Field>
        <Field label="Assigned developers" className="sm:col-span-2">
          <MultiSelect options={devs.map((d) => ({ value: d.id, label: d.full_name }))} value={f.devIds} onChange={set("devIds")} empty="Add developers first." />
        </Field>
        <Field label="Description" className="sm:col-span-2"><Textarea value={f.description} onChange={set("description")} /></Field>
        <Field label="Important notes" className="sm:col-span-2"><Textarea value={f.notes} onChange={set("notes")} /></Field>
        <div className="space-y-2 sm:col-span-2">
          <p className="text-xs font-medium text-slate-600">Documents and reference links</p>
          {f.links.map((l, i) => (
            <div key={i} className="flex gap-2">
              <Input placeholder="Label" value={l.title} onChange={(e) => setLink(i, "title", e.target.value)} className="w-1/3" />
              <Input placeholder="https://…" value={l.url} onChange={(e) => setLink(i, "url", e.target.value)} />
              <Button variant="ghost" aria-label="Remove link" onClick={() => setF((p) => ({ ...p, links: p.links.filter((_, j) => j !== i) }))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          {s.errors.links && <p className="text-xs text-red-600">{s.errors.links}</p>}
          <Button variant="outline" size="sm" onClick={() => setF((p) => ({ ...p, links: [...p.links, { title: "", url: "" }] }))}><Plus className="h-3.5 w-3.5" />Add link</Button>
        </div>
        <div className="sm:col-span-2"><FormFooter busy={s.busy} onClose={onClose} /></div>
      </form>
    </Modal>
  );
}

/* ---------------- Developer ---------------- */
export function DeveloperForm({ open, onClose, onSaved, initial }: { open: boolean; onClose: () => void; onSaved: () => void; initial?: any }) {
  const init = {
    full_name: initial?.full_name ?? "", designation: initial?.designation ?? "", skills: (initial?.skills || []).join(", "),
    email: initial?.email ?? "", phone: initial?.phone ?? "", joining_date: initial?.joining_date ?? "",
    notes: initial?.notes ?? "", is_active: initial?.is_active ?? true,
  };
  const [f, set] = useForm(open, init);
  const s = useSubmit(onSaved, onClose);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    s.run(() => {
      const er: Record<string, string> = {};
      if (!f.full_name.trim()) er.full_name = "Enter the developer's name";
      if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) er.email = "Enter a valid email";
      return er;
    }, async () => {
      await upsert("developers", initial?.id, {
        full_name: f.full_name.trim(), designation: nn(f.designation), email: nn(f.email), phone: nn(f.phone),
        joining_date: nn(f.joining_date), notes: nn(f.notes), is_active: f.is_active,
        skills: f.skills.split(",").map((x: string) => x.trim()).filter(Boolean),
      });
    }, initial ? "Developer updated" : "Developer added");
  };
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Edit developer" : "Add developer"}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name *" error={s.errors.full_name}><Input value={f.full_name} onChange={set("full_name")} autoFocus /></Field>
        <Field label="Designation"><Input value={f.designation} onChange={set("designation")} /></Field>
        <Field label="Skills (comma separated)" className="sm:col-span-2"><Input value={f.skills} onChange={set("skills")} placeholder="React, Node.js, PostgreSQL" /></Field>
        <Field label="Email" error={s.errors.email}><Input type="email" value={f.email} onChange={set("email")} /></Field>
        <Field label="Phone"><Input value={f.phone} onChange={set("phone")} /></Field>
        <Field label="Joining date"><Input type="date" value={f.joining_date} onChange={set("joining_date")} /></Field>
        <Field label="Status"><Select value={f.is_active ? "1" : "0"} onChange={(e) => set("is_active")(e.target.value === "1")}><option value="1">Active</option><option value="0">Inactive</option></Select></Field>
        <Field label="Additional notes" className="sm:col-span-2"><Textarea value={f.notes} onChange={set("notes")} /></Field>
        <div className="sm:col-span-2"><FormFooter busy={s.busy} onClose={onClose} /></div>
      </form>
    </Modal>
  );
}

/* ---------------- Discussion ---------------- */
export function DiscussionForm({ open, onClose, onSaved, initial, developers, projects, defaults }: FormProps) {
  const init = {
    discussion_date: initial?.discussion_date ?? today(), title: initial?.title ?? "",
    project_id: initial?.project_id ?? defaults?.project_id ?? "", task_id: initial?.task_id ?? "",
    participants: (initial?.discussion_participants || []).map((x: any) => x.developer_id) as string[],
    summary: initial?.summary ?? "", points_discussed: initial?.points_discussed ?? "", decisions_made: initial?.decisions_made ?? "",
    manager_commitments: initial?.manager_commitments ?? "", developer_commitments: initial?.developer_commitments ?? "",
    next_actions: initial?.next_actions ?? "", follow_up_date: initial?.follow_up_date ?? "", notes: initial?.notes ?? "",
  };
  const [f, set] = useForm(open, init);
  const s = useSubmit(onSaved, onClose);
  const po = useProjectOpts(f.project_id, open);
  const devs = developers.filter((d) => d.is_active || f.participants.includes(d.id));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    s.run(() => {
      const er: Record<string, string> = {};
      if (!f.title.trim()) er.title = "Enter a title";
      if (!f.discussion_date) er.discussion_date = "Pick a date";
      return er;
    }, async () => {
      const { participants, ...rest } = f;
      const id = await upsert("discussions", initial?.id, {
        ...rest, title: rest.title.trim(), project_id: nn(rest.project_id), task_id: nn(rest.task_id), follow_up_date: nn(rest.follow_up_date),
      });
      await syncLinks("discussion_participants", "discussion_id", id, "developer_id", participants);
    }, initial ? "Discussion updated" : "Discussion recorded");
  };
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Edit discussion" : "Record discussion"} wide>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Title *" error={s.errors.title}><Input value={f.title} onChange={set("title")} autoFocus /></Field>
        <Field label="Date *" error={s.errors.discussion_date}><Input type="date" value={f.discussion_date} onChange={set("discussion_date")} /></Field>
        <Field label="Project"><Select value={f.project_id} onChange={(e) => { set("project_id")(e); set("task_id")(""); }}><option value="">None</option>{projectOptions(projects)}</Select></Field>
        <Field label="Related task"><Select value={f.task_id} onChange={set("task_id")}><option value="">None</option>{po.tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</Select></Field>
        <Field label="Participants" className="sm:col-span-2"><MultiSelect options={devs.map((d) => ({ value: d.id, label: d.full_name }))} value={f.participants} onChange={set("participants")} empty="Add developers first." /></Field>
        <Field label="Summary" className="sm:col-span-2"><Textarea value={f.summary} onChange={set("summary")} /></Field>
        <Field label="Next actions" className="sm:col-span-2"><Textarea value={f.next_actions} onChange={set("next_actions")} rows={2} /></Field>
        <Field label="Follow-up date"><Input type="date" value={f.follow_up_date} onChange={set("follow_up_date")} /></Field>
        <details className="space-y-3 sm:col-span-2">
          <summary className="cursor-pointer text-sm font-medium text-slate-600">More details</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Points discussed" className="sm:col-span-2"><Textarea value={f.points_discussed} onChange={set("points_discussed")} /></Field>
            <Field label="Decisions made" className="sm:col-span-2"><Textarea value={f.decisions_made} onChange={set("decisions_made")} rows={2} /></Field>
            <Field label="My commitments"><Textarea value={f.manager_commitments} onChange={set("manager_commitments")} rows={2} /></Field>
            <Field label="Developer commitments"><Textarea value={f.developer_commitments} onChange={set("developer_commitments")} rows={2} /></Field>
            <Field label="Additional notes" className="sm:col-span-2"><Textarea value={f.notes} onChange={set("notes")} rows={2} /></Field>
          </div>
        </details>
        <div className="sm:col-span-2"><FormFooter busy={s.busy} onClose={onClose} /></div>
      </form>
    </Modal>
  );
}

/* ---------------- Decision ---------------- */
export function DecisionForm({ open, onClose, onSaved, initial, projects, defaults }: Omit<FormProps, "developers"> & { developers?: any[] }) {
  const init = {
    title: initial?.title ?? "", description: initial?.description ?? "", project_id: initial?.project_id ?? defaults?.project_id ?? "",
    discussion_id: initial?.discussion_id ?? "", task_id: initial?.task_id ?? "", decision_date: initial?.decision_date ?? today(),
    approved_by: initial?.approved_by ?? "", rationale: initial?.rationale ?? "", notes: initial?.notes ?? "",
  };
  const [f, set] = useForm(open, init);
  const s = useSubmit(onSaved, onClose);
  const po = useProjectOpts(f.project_id, open);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    s.run(() => {
      const er: Record<string, string> = {};
      if (!f.title.trim()) er.title = "Enter a title";
      if (!f.decision_date) er.decision_date = "Pick a date";
      return er;
    }, async () => {
      await upsert("decisions", initial?.id, { ...f, title: f.title.trim(), project_id: nn(f.project_id), discussion_id: nn(f.discussion_id), task_id: nn(f.task_id) });
    }, initial ? "Decision updated" : "Decision recorded");
  };
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Edit decision" : "Record decision"} wide>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Title *" error={s.errors.title}><Input value={f.title} onChange={set("title")} autoFocus /></Field>
        <Field label="Decision date *" error={s.errors.decision_date}><Input type="date" value={f.decision_date} onChange={set("decision_date")} /></Field>
        <Field label="Project"><Select value={f.project_id} onChange={(e) => { set("project_id")(e); set("task_id")(""); set("discussion_id")(""); }}><option value="">None</option>{projectOptions(projects)}</Select></Field>
        <Field label="Approved by"><Input value={f.approved_by} onChange={set("approved_by")} /></Field>
        <Field label="Related discussion"><Select value={f.discussion_id} onChange={set("discussion_id")}><option value="">None</option>{po.discussions.map((d) => <option key={d.id} value={d.id}>{d.title} ({d.discussion_date})</option>)}</Select></Field>
        <Field label="Related task"><Select value={f.task_id} onChange={set("task_id")}><option value="">None</option>{po.tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</Select></Field>
        <Field label="Decision" className="sm:col-span-2"><Textarea value={f.description} onChange={set("description")} /></Field>
        <Field label="Reason / rationale" className="sm:col-span-2"><Textarea value={f.rationale} onChange={set("rationale")} /></Field>
        <Field label="Additional notes" className="sm:col-span-2"><Textarea value={f.notes} onChange={set("notes")} rows={2} /></Field>
        <div className="sm:col-span-2"><FormFooter busy={s.busy} onClose={onClose} /></div>
      </form>
    </Modal>
  );
}

/* ---------------- Follow-up ---------------- */
export function FollowUpForm({ open, onClose, onSaved, initial, developers, projects, defaults }: FormProps) {
  const init = {
    title: initial?.title ?? "", description: initial?.description ?? "", project_id: initial?.project_id ?? defaults?.project_id ?? "",
    task_id: initial?.task_id ?? "", responsible_person: initial?.responsible_person ?? "", due_date: initial?.due_date ?? "",
    priority: initial?.priority ?? "Medium", status: initial?.status ?? "Pending", notes: initial?.notes ?? "",
  };
  const [f, set] = useForm(open, init);
  const s = useSubmit(onSaved, onClose);
  const po = useProjectOpts(f.project_id, open);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    s.run(() => {
      const er: Record<string, string> = {};
      if (!f.title.trim()) er.title = "Enter a title";
      if (!f.due_date) er.due_date = "Pick a due date";
      return er;
    }, async () => {
      await upsert("follow_ups", initial?.id, { ...f, title: f.title.trim(), project_id: nn(f.project_id), task_id: nn(f.task_id), responsible_person: nn(f.responsible_person) });
    }, initial ? "Follow-up updated" : "Follow-up created");
  };
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Edit follow-up" : "New follow-up"}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Title *" error={s.errors.title} className="sm:col-span-2"><Input value={f.title} onChange={set("title")} autoFocus /></Field>
        <Field label="Project"><Select value={f.project_id} onChange={(e) => { set("project_id")(e); set("task_id")(""); }}><option value="">None</option>{projectOptions(projects)}</Select></Field>
        <Field label="Related task"><Select value={f.task_id} onChange={set("task_id")}><option value="">None</option>{po.tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</Select></Field>
        <Field label="Responsible person">
          <Input list="fu-people" value={f.responsible_person} onChange={set("responsible_person")} />
          <datalist id="fu-people"><option value="Me" />{developers.filter((d) => d.is_active).map((d) => <option key={d.id} value={d.full_name} />)}</datalist>
        </Field>
        <Field label="Due date *" error={s.errors.due_date}><Input type="date" value={f.due_date} onChange={set("due_date")} /></Field>
        <Field label="Priority"><Select value={f.priority} onChange={set("priority")}>{opts(PRIORITIES)}</Select></Field>
        <Field label="Status"><Select value={f.status} onChange={set("status")}>{opts(FU_STATUSES)}</Select></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea value={f.description} onChange={set("description")} /></Field>
        <Field label="Additional notes" className="sm:col-span-2"><Textarea value={f.notes} onChange={set("notes")} rows={2} /></Field>
        <div className="sm:col-span-2"><FormFooter busy={s.busy} onClose={onClose} /></div>
      </form>
    </Modal>
  );
}
