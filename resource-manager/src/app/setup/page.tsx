export default function Setup() {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-xl font-semibold">Supabase is not configured</h1>
      <p className="mt-2 text-sm text-slate-600">
        Copy <code>.env.example</code> to <code>.env.local</code>, set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
        <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, then restart the server. See README.md for the full setup.
      </p>
    </main>
  );
}
