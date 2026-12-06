"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase/client";
import { useAsync, unwrap } from "@/lib/hooks";
import { Badge, Button, DetailModal, Input, useToast } from "./ui";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export default function TaskDetail({ task, projects, developers, onClose, onEdit, onDelete }: {
  task: any | null; projects: any[]; developers: any[]; onClose: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const { toast } = useToast();
  const [note, setNote] = useState("");
  const hist = useAsync(async () => task ? unwrap<any[]>(sb().from("activity_logs").select("*").eq("entity_type", "task").eq("entity_id", task.id).order("created_at", { ascending: false }).limit(50)) : [], [task?.id]);
  const dn = (id: string) => developers.find((d) => d.id === id)?.full_name || "—";
  async function addNote() {
    if (!note.trim()) return;
    const { error } = await sb().from("activity_logs").insert({ entity_type: "task", entity_id: task.id, project_id: task.project_id, action: "note", description: note.trim() });
    if (error) { toast(error.message, "error"); return; }
    setNote(""); toast("Progress note added"); hist.reload();
  }
  if (!task) return null;
  const extra = (task.task_developers || []).map((x: any) => dn(x.developer_id)).join(", ");
  return (
    <DetailModal open onClose={onClose} title={task.title} onEdit={onEdit} onDelete={onDelete}
      badges={<><Badge label={task.status} /><Badge label={task.priority} /></>}
      rows={[
        ["Project", projects.find((p) => p.id === task.project_id)?.name], ["Primary developer", dn(task.primary_developer_id)],
        ["Additional developers", extra], ["Start date", fmtDate(task.start_date)], ["Due date", fmtDate(task.due_date)],
        ["Next action", task.next_action], ["Description", task.description], ["Additional notes", task.notes],
        ["Created", fmtDateTime(task.created_at)], ["Last updated", fmtDateTime(task.updated_at)],
      ]}>
      <div className="mt-6">
        <h3 className="mb-2 text-sm font-semibold">History and progress notes</h3>
        <div className="mb-3 flex gap-2">
          <Input placeholder="Add a progress note…" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addNote()} />
          <Button onClick={addNote}>Add note</Button>
        </div>
        {(hist.data || []).length === 0 ? <p className="text-sm text-slate-500">No history yet.</p> : (
          <ul className="max-h-56 space-y-2 overflow-y-auto">
            {hist.data!.map((h) => (
              <li key={h.id} className="rounded border border-slate-100 px-3 py-2 text-sm">
                <p>{h.action === "note" ? <span><span className="font-medium">Note: </span>{h.description}</span> : h.description}</p>
                <p className="text-xs text-slate-500">{fmtDateTime(h.created_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DetailModal>
  );
}
