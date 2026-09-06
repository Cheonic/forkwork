import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
// Accept either name: Supabase's dashboard now calls this the "publishable"
// key, but older docs/snippets call it the "anon" key — same value either way.
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ??
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  // eslint-disable-next-line no-console
  console.warn(
    "Missing Supabase env vars. Fill in VITE_SUPABASE_URL and either " +
      "VITE_SUPABASE_ANON_KEY or VITE_SUPABASE_PUBLISHABLE_KEY in .env.local " +
      "from your Supabase project settings, then restart `npm run dev`."
  );
}

export const supabase = createClient(supabaseUrl ?? "", supabaseAnonKey ?? "");
