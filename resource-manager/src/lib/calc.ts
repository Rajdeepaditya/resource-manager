import { PRIORITIES } from "./constants";

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoDate(new Date());
export const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDate(d); };

export const isOverdue = (t: { due_date: string | null; status: string }) =>
  !!t.due_date && t.due_date < today() && t.status !== "Completed";
export const fuOverdue = (f: { due_date: string; status: string }) => f.status === "Pending" && f.due_date < today();
export const isOpen = (t: { status: string }) => t.status !== "Completed";

export const assignedTo = (t: any, devId: string) =>
  t.primary_developer_id === devId || (t.task_developers || []).some((x: any) => x.developer_id === devId);

export const progress = (tasks: any[]) =>
  tasks.length ? Math.round((tasks.filter((t) => t.status === "Completed").length / tasks.length) * 100) : 0;

export const prioIndex = (p: string) => PRIORITIES.indexOf(p);
const WEIGHT: Record<string, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };

// Workload comes only from open tasks, weighted by priority (+1 if blocked). No hours involved.
export function workload(tasks: any[]) {
  const open = tasks.filter(isOpen);
  const score = open.reduce((s, t) => s + (WEIGHT[t.priority] || 1) + (t.status === "Blocked" ? 1 : 0), 0);
  const level = !open.length ? "No active tasks" : score <= 6 ? "Light" : score <= 14 ? "Moderate" : "Heavy";
  return { score, level, open: open.length };
}
