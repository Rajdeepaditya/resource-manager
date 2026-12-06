"use client";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { Badge, Button, Select, TableWrap, Td, Th } from "./ui";
import { TASK_STATUSES } from "@/lib/constants";
import { isOverdue } from "@/lib/calc";
import { cn, fmtDate } from "@/lib/utils";

export default function TaskTable({ tasks, projects, developers, onOpen, onEdit, onDelete, onStatus, sort, onSort, hide = [] }: {
  tasks: any[]; projects: any[]; developers: any[];
  onOpen: (t: any) => void; onEdit?: (t: any) => void; onDelete?: (t: any) => void; onStatus?: (t: any, s: string) => void;
  sort?: { key: string; dir: "asc" | "desc" }; onSort?: (k: string) => void; hide?: ("project" | "developer")[];
}) {
  const pn = (id: string) => projects.find((p) => p.id === id)?.name || "—";
  const dn = (id: string) => developers.find((d) => d.id === id)?.full_name || "—";
  return (
    <TableWrap>
      <thead><tr>
        <Th sortKey="title" sort={sort} onSort={onSort}>Task</Th>
        {!hide.includes("project") && <Th sortKey="project" sort={sort} onSort={onSort}>Project</Th>}
        {!hide.includes("developer") && <Th sortKey="developer" sort={sort} onSort={onSort}>Developer</Th>}
        <Th sortKey="priority" sort={sort} onSort={onSort}>Priority</Th>
        <Th sortKey="status" sort={sort} onSort={onSort}>Status</Th>
        <Th sortKey="due_date" sort={sort} onSort={onSort}>Due</Th>
        {(onEdit || onDelete) && <Th />}
      </tr></thead>
      <tbody>
        {tasks.map((t) => (
          <tr key={t.id} className="cursor-pointer hover:bg-slate-50" onClick={() => onOpen(t)}>
            <Td className="max-w-xs"><p className="truncate font-medium">{t.title}</p>{t.next_action && <p className="truncate text-xs text-slate-500">Next: {t.next_action}</p>}</Td>
            {!hide.includes("project") && <Td><Link href={`/projects/${t.project_id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{pn(t.project_id)}</Link></Td>}
            {!hide.includes("developer") && <Td>{dn(t.primary_developer_id)}{(t.task_developers?.length || 0) > 0 && <span className="text-xs text-slate-500"> +{t.task_developers.length}</span>}</Td>}
            <Td><Badge label={t.priority} /></Td>
            <Td>
              {onStatus ? (
                <Select value={t.status} onClick={(e) => e.stopPropagation()} onChange={(e) => onStatus(t, e.target.value)} className="h-8 w-32 text-xs">
                  {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </Select>
              ) : <Badge label={t.status} />}
            </Td>
            <Td className={cn("whitespace-nowrap", isOverdue(t) && "font-medium text-red-600")}>{fmtDate(t.due_date)}{isOverdue(t) && <span className="ml-1 text-xs">overdue</span>}</Td>
            {(onEdit || onDelete) && (
              <Td className="whitespace-nowrap text-right">
                {onEdit && <Button variant="ghost" size="sm" aria-label="Edit task" onClick={(e) => { e.stopPropagation(); onEdit(t); }}><Pencil className="h-3.5 w-3.5" /></Button>}
                {onDelete && <Button variant="ghost" size="sm" aria-label="Delete task" onClick={(e) => { e.stopPropagation(); onDelete(t); }}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>}
              </Td>
            )}
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}
