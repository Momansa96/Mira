import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./base-de-donnees";
import { requis } from "./env";

/**
 * Client Supabase serveur, avec la service key.
 *
 * Ce module ne doit JAMAIS etre importe depuis un composant client. Il n'y a
 * pas de RLS sur cette base : la service key donne acces a tout, et l'isolation
 * repose entierement sur le filtrage par session_id fait dans les routes.
 */
let client: SupabaseClient<Database> | null = null;

export function supabase(): SupabaseClient<Database> {
  if (!client) {
    client = createClient<Database>(
      requis("SUPABASE_URL"),
      requis("SUPABASE_SERVICE_KEY"),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
  return client;
}
