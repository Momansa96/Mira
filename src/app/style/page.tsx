import { CarteTenue } from "@/components/CarteTenue";
import { Entete } from "@/components/Entete";
import { sessionExistante } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import styles from "./page.module.css";

/** Composant serveur : il lit la base directement, jamais nos propres routes
 *  API. Sans cookie, la fiche est vide et le dit sans erreur. */
export const dynamic = "force-dynamic";

/** Le fuseau est fixe : le serveur Vercel est en UTC, et un look propose a
 *  23 h a Paris s'afficherait a la veille. */
const JOUR = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Paris",
});

const TRAITS = [
  { champ: "styles", libelle: "Ton style" },
  { champ: "couleurs_aimees", libelle: "Tes couleurs" },
  { champ: "couleurs_evitees", libelle: "Ce que tu evites" },
  { champ: "jamais_porter", libelle: "Jamais" },
] as const;

export default async function MonStyle() {
  const sessionId = await sessionExistante();

  const [profil, looks] = sessionId
    ? await Promise.all([
        supabase().from("profils").select("*").eq("session_id", sessionId).maybeSingle(),
        supabase()
          .from("looks")
          .select("id, titre, style, ambiance, palette, pieces, pourquoi, cree_le")
          .eq("session_id", sessionId)
          .order("cree_le", { ascending: false }),
      ])
    : [{ data: null }, { data: [] }];

  const p = profil.data;
  const traits = TRAITS.map((t) => ({ ...t, valeurs: p?.[t.champ] ?? [] })).filter(
    (t) => t.valeurs.length > 0,
  );
  const vide = traits.length === 0 && !p?.niveau_elegance;

  return (
    <div className={styles.ecran}>
      <Entete page="style" />

      <main className={styles.page}>
        <section className={styles.fiche}>
          <h1 className={styles.titre}>Mon style</h1>

          {vide ? (
            <p className={styles.aide}>
              Mira apprend ton style en discutant : ce que tu portes, ce que tu evites,
              ce dans quoi tu te sens bien. Tu peux aussi lui dire tout de suite.{" "}
              <a href="/style/questions">Repondre a quatre questions</a>
            </p>
          ) : (
            <>
              <dl className={styles.traits}>
                {p?.niveau_elegance && (
                  <div className={styles.trait}>
                    <dt className={styles.libelle}>Ce que tu veux degager</dt>
                    <dd className={styles.valeur}>{p.niveau_elegance}</dd>
                  </div>
                )}
                {traits.map((t) => (
                  <div key={t.champ} className={styles.trait}>
                    <dt className={styles.libelle}>{t.libelle}</dt>
                    <dd className={styles.valeur}>
                      <span className={styles.pastilles}>
                        {t.valeurs.map((v) => (
                          <span key={v} className={styles.pastille}>{v}</span>
                        ))}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className={styles.aide}>
                Mira complete cette fiche au fil des conversations.{" "}
                <a href="/style/questions">Tout reprendre</a>
              </p>
            </>
          )}
        </section>

        <section className={styles.looks}>
          <h2 className={styles.titre}>Mes looks</h2>
          {(looks.data ?? []).length === 0 ? (
            <p className={styles.aide}>
              Aucune tenue pour l&apos;instant. Elles arrivent ici des que Mira t&apos;en
              propose une. <a href="/chat">Lui parler</a>
            </p>
          ) : (
            <ul className={styles.grille}>
              {(looks.data ?? []).map((look) => (
                <li key={look.id}>
                  <CarteTenue
                    tenue={look}
                    compacte
                    date={JOUR.format(new Date(look.cree_le))}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
