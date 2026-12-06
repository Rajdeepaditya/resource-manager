"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { sb } from "@/lib/supabase/client";
import { unwrap, useAsync } from "@/lib/hooks";
import { assignedTo, isOverdue, workload } from "@/lib/calc";
import { Badge, Button, Empty, ErrorBox, Input, Loading, PageHeader, Select, TableWrap, Td, Th } from "@/components/ui";
import { DeveloperForm } from "@/components/forms";

export default function DevelopersPage() {
  const { data, loading, error, reload } = useAsync(async () => {
    const c = sb();
    const [developers, tasks, pd] = await Promise.all([
      unwrap<any[]>(c.from("developers").select("*").order("full_name")),
      unwrap<any[]>(c.from("tasks").select("id,status,priority,due_date,primary_developer_id, task_developers(developer_id)")),
      unwrap<any[]>(c.from("project_developers").select("project_id,developer_id")),
    ]);
    return { developers, tasks, pd };
  });
  const [q, setQ] = useState(""); const [show, setShow] = useState("active"); const [form, setForm] = useState(false);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error || ""} retry={reload} />;

  const rows = data.developers
    .filter((d) => (show === "all" ? true : show === "active" ? d.is_active : !d.is_active))
    .filter((d) => !q || `${d.full_name} ${d.designation || ""} ${(d.skills || []).join(" ")}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader title="Developers" subtitle="Developers do not log in. You maintain their profiles and assignments." action={<Button onClick={() => setForm(true)}><Plus className="h-4 w-4" />Add developer</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Search by name, role or skill…" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
        <Select value={show} onChange={(e) => setShow(e.target.value)} className="w-36"><option value="active">Active</option><option value="inactive">Inactive</option><option value="all">All</option></Select>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white"><Empty title={data.developers.length ? "No developers match" : "No developers yet"} hint={data.developers.length ? undefined : "Add your developers so tasks and projects can be assigned."} action={!data.developers.length ? <Button onClick={() => setForm(true)}>Add developer</Button> : undefined} /></div>
      ) : (
        <TableWrap>
          <thead><tr><Th>Name</Th><Th>Designation</Th><Th>Skills</Th><Th>Projects</Th><Th>Open</Th><Th>Blocked</Th><Th>Overdue</Th><Th>Workload</Th></tr></thead>
          <tbody>
            {rows.map((d) => {
              const dt = data.tasks.filter((t) => assignedTo(t, d.id));
              const w = workload(dt);
              return (
                <tr key={d.id} className="hover:bg-slate-50">
                  <Td><Link href={`/developers/${d.id}`} className="font-medium hover:underline">{d.full_name}</Link>{!d.is_active && <span className="ml-2"><Badge label="Inactive" /></span>}</Td>
                  <Td>{d.designation || "—"}</Td>
                  <Td className="max-w-[14rem] truncate text-xs text-slate-600">{(d.skills || []).join(", ") || "—"}</Td>
                  <Td>{data.pd.filter((x) => x.developer_id === d.id).length}</Td>
                  <Td>{w.open}</Td>
                  <Td className={dt.some((t) => t.status === "Blocked") ? "font-medium text-red-600" : ""}>{dt.filter((t) => t.status === "Blocked").length}</Td>
                  <Td className={dt.some(isOverdue) ? "font-medium text-red-600" : ""}>{dt.filter(isOverdue).length}</Td>
                  <Td><Badge label={w.level} /></Td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
      <DeveloperForm open={form} onClose={() => setForm(false)} onSaved={reload} />
    </>
  );
}
