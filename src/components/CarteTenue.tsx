import type { PieceDeTenue } from "@/lib/base-de-donnees";
import styles from "./CarteTenue.module.css";

export interface Tenue {
  titre: string;
  style?: string | null;
  ambiance?: string | null;
  palette?: string[];
  pieces: PieceDeTenue[];
  pourquoi?: string | null;
}

/** Une couleur rendue par le modele n'est pas de confiance : une valeur
 *  invalide passerait en CSS sans erreur et peindrait un carre transparent. */
const HEX = /^#[0-9a-f]{3,8}$/i;

export function CarteTenue({ tenue }: { tenue: Tenue }) {
  const palette = (tenue.palette ?? []).filter((c) => HEX.test(c));
  const sousTitre = [tenue.style, tenue.ambiance].filter(Boolean).join(" · ");

  return (
    <article className={styles.carte}>
      <header>
        <h3 className={styles.titre}>{tenue.titre}</h3>
        {sousTitre && <p className={styles.sousTitre}>{sousTitre}</p>}
      </header>

      {palette.length > 0 && (
        <div className={styles.palette}>
          <span className={styles.libelle}>Palette</span>
          <span className={styles.pastilles}>
            {palette.map((couleur, i) => (
              <span
                key={i}
                className={styles.echantillon}
                style={{ background: couleur }}
                /* Une pastille de couleur seule n'existe pas pour qui ne la
                   voit pas (DIRECTION_DESIGN.md §7). */
                role="img"
                aria-label={`Couleur ${couleur}`}
              />
            ))}
          </span>
        </div>
      )}

      <ul className={styles.pieces}>
        {tenue.pieces.map((p, i) => (
          <li key={i} className={styles.piece}>
            <span>
              {[p.couleur, p.type].filter(Boolean).join(" ")}
              {p.detail && <span className={styles.detail}>, {p.detail}</span>}
            </span>
            {/* Le detail qui fait comprendre le produit sans un mot
                d'explication. */}
            {p.possede && <span className={styles.possede}>tu l&apos;as</span>}
          </li>
        ))}
      </ul>

      {tenue.pourquoi && (
        <div>
          <p className={styles.libelle}>Pourquoi</p>
          <p className={styles.pourquoi}>{tenue.pourquoi}</p>
        </div>
      )}
    </article>
  );
}
