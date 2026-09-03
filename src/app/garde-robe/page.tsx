import { Entete } from "@/components/Entete";
import type { Piece } from "@/components/PanneauGardeRobe";
import { sessionExistante } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { GardeRobe } from "./GardeRobe";
import styles from "./page.module.css";

/** Composant serveur : il lit la base directement, jamais nos propres routes
 *  API. Sans cookie, la garde-robe est simplement vide. */
export const dynamic = "force-dynamic";

export default async function Page() {
  const sessionId = await sessionExistante();

  const { data } = sessionId
    ? await supabase()
        .from("vetements")
        .select("id, type, couleur, style, note, origine")
        .eq("session_id", sessionId)
        .order("cree_le", { ascending: false })
    : { data: [] };

  return (
    <div className={styles.ecran}>
      <Entete page="garde-robe" />
      <GardeRobe piecesInitiales={(data ?? []) as Piece[]} />
    </div>
  );
}
