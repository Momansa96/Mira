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

/** En version compacte, la carte tient dans une grille : trois pieces suffisent
 *  a reconnaitre une tenue deja vue, et la justification appartient au fil ou
 *  elle a ete donnee. */
const PIECES_COMPACTE = 3;

export function CarteTenue({
  tenue,
  compacte = false,
  date,
}: {
  tenue: Tenue;
  compacte?: boolean;
  /** Deja mise en forme par l'appelant : formater une date dans un composant
   *  rendu des deux cotes ferait diverger serveur et navigateur. */
  date?: string;
}) {
  const palette = (tenue.palette ?? []).filter((c) => HEX.test(c));
  const sousTitre = [tenue.style, tenue.ambiance].filter(Boolean).join(" · ");
  const pieces = compacte ? tenue.pieces.slice(0, PIECES_COMPACTE) : tenue.pieces;
  const reste = tenue.pieces.length - pieces.length;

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
        {pieces.map((p, i) => (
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
        {reste > 0 && (
          <li className={styles.reste}>et {reste} autre{reste > 1 ? "s" : ""}</li>
        )}
      </ul>

      {!compacte && tenue.pourquoi && (
        <div>
          <p className={styles.libelle}>Pourquoi</p>
          <p className={styles.pourquoi}>{tenue.pourquoi}</p>
        </div>
      )}

      {date && <p className={styles.date}>{date}</p>}
    </article>
  );
}
