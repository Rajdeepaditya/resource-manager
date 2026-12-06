"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sb } from "@/lib/supabase/client";
import { unwrap, useAsync } from "@/lib/hooks";
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

const cols = (names: string[], q: string) => names.map((n) => `${n}.ilike.%${q}%`).join(",");

export default function SearchPage() {
  const raw = (useSearchParams().get("q") || "").trim();
  const q = raw.replace(/[%,()*\\]/g, " ").trim(); // keep the PostgREST filter syntax safe
  const { data, loading, error, reload } = useAsync(async () => {
    if (!q) return null;
    const c = sb();
    const [projects, tasks, developers, discussions, decisions, followups] = await Promise.all([
      unwrap<any[]>(c.from("projects").select("id,name,status,client_name").or(cols(["name", "description", "client_name", "notes"], q)).limit(15)),
      unwrap<any[]>(c.from("tasks").select("id,title,status,priority").or(cols(["title", "description", "next_action", "notes"], q)).limit(15)),
      unwrap<any[]>(c.from("developers").select("id,full_name,designation,is_active,skills").or(cols(["full_name", "designation", "email", "notes"], q) + `,skills.cs.{${q}}`).limit(15)),
      unwrap<any[]>(c.from("discussions").select("id,title,discussion_date").or(cols(["title", "summary", "points_discussed", "decisions_made", "next_actions", "notes"], q)).limit(15)),
      unwrap<any[]>(c.from("decisions").select("id,title,decision_date").or(cols(["title", "description", "rationale", "approved_by", "notes"], q)).limit(15)),
      unwrap<any[]>(c.from("follow_ups").select("id,title,status,due_date").or(cols(["title", "description", "responsible_person", "notes"], q)).limit(15)),
    ]);
    return { projects, tasks, developers, discussions, decisions, followups };
  }, [q]);

  if (!q) return <><PageHeader title="Search" /><Empty title="Type something in the search box" hint="Searches projects, tasks, developers, discussions, decisions and follow-ups." /></>;
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error || ""} retry={reload} />;

  const groups: { title: string; items: { id: string; href: string; label: string; sub?: string; badge?: string }[] }[] = [
    { title: "Projects", items: data.projects.map((p) => ({ id: p.id, href: `/projects/${p.id}`, label: p.name, sub: p.client_name, badge: p.status })) },
    { title: "Tasks", items: data.tasks.map((t) => ({ id: t.id, href: `/tasks?open=${t.id}`, label: t.title, badge: t.status })) },
    { title: "Developers", items: data.developers.map((d) => ({ id: d.id, href: `/developers/${d.id}`, label: d.full_name, sub: d.designation, badge: d.is_active ? undefined : "Inactive" })) },
    { title: "Discussions", items: data.discussions.map((d) => ({ id: d.id, href: `/discussions?open=${d.id}`, label: d.title, sub: fmtDate(d.discussion_date) })) },
    { title: "Decisions", items: data.decisions.map((d) => ({ id: d.id, href: `/decisions?open=${d.id}`, label: d.title, sub: fmtDate(d.decision_date) })) },
    { title: "Follow-ups", items: data.followups.map((f) => ({ id: f.id, href: `/follow-ups?open=${f.id}`, label: f.title, sub: `Due ${fmtDate(f.due_date)}`, badge: f.status })) },
  ];
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <>
      <PageHeader title={`Results for “${raw}”`} subtitle={`${total} match${total === 1 ? "" : "es"}`} />
      {total === 0 ? <Empty title="No matches" hint="Try a different word or a shorter search." /> : (
        <div className="grid gap-5 lg:grid-cols-2">
          {groups.filter((g) => g.items.length).map((g) => (
            <Card key={g.title} title={`${g.title} (${g.items.length})`}>
              <ul className="divide-y divide-slate-100">
                {g.items.map((i) => (
                  <li key={i.id}><Link href={i.href} className="flex items-center justify-between gap-3 py-2 text-sm hover:underline">
                    <span className="min-w-0 truncate">{i.label}{i.sub && <span className="ml-2 text-xs text-slate-500">{i.sub}</span>}</span>{i.badge && <Badge label={i.badge} />}</Link></li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
