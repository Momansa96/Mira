import { CarteTenue } from "@/components/CarteTenue";
import { Entete } from "@/components/Entete";
import { sessionExistante } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import styles from "./page.module.css";

/** Composant serveur : il lit la base directement, jamais nos propres routes
 *  API. La session n'est pas creee ici — poser un cookie pendant un rendu est
 *  refuse par Next. Sans cookie, l'ecran est simplement vide. */
export const dynamic = "force-dynamic";

/** Le fuseau est fixe : le serveur Vercel est en UTC, et un look propose a
 *  23 h a Paris s'afficherait a la veille. */
const JOUR = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Paris",
});

export default async function MesLooks() {
  const sessionId = await sessionExistante();

  const { data } = sessionId
    ? await supabase()
        .from("looks")
        .select("id, titre, style, ambiance, palette, pieces, pourquoi, cree_le")
        .eq("session_id", sessionId)
        .order("cree_le", { ascending: false })
    : { data: [] };

  const looks = data ?? [];

  return (
    <div className={styles.ecran}>
      <Entete page="looks" />

      <main className={styles.page}>
        <h1 className={styles.titre}>Mes looks</h1>

        {looks.length === 0 ? (
          <p className={styles.vide}>
            Aucune tenue pour l&apos;instant. Elles arrivent ici des que Mira t&apos;en
            propose une. <a href="/chat">Retourner au chat</a>
          </p>
        ) : (
          <ul className={styles.grille}>
            {looks.map((look) => (
              <li key={look.id}>
                <CarteTenue tenue={look} compacte date={JOUR.format(new Date(look.cree_le))} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
