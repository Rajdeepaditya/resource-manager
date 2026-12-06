"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "./supabase/client";

export async function unwrap<T = any>(p: PromiseLike<{ data: any; error: any }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}

export function useAsync<T>(fn: () => Promise<T>, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async () => {
    setLoading(true);
    try { setData(await fn()); setError(null); }
    catch (e: any) { setError(e?.message || String(e)); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); }, [run]);
  return { data, loading, error, reload: run };
}

export function useLookups() {
  return useAsync(async () => {
    const c = sb();
    const [developers, projects] = await Promise.all([
      unwrap<any[]>(c.from("developers").select("id,full_name,designation,is_active").order("full_name")),
      unwrap<any[]>(c.from("projects").select("id,name,status").order("name")),
    ]);
    return { developers, projects };
  });
}

export async function remove(table: string, id: string) {
  const { error } = await sb().from(table).delete().eq("id", id);
  if (error) throw new Error(error.message);
}
