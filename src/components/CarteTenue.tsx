import {
  CATEGORIES,
  LIBELLES_CATEGORIE,
  type Categorie,
  type PieceDeTenue,
} from "@/lib/base-de-donnees";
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

/** En version compacte, la carte tient dans une liste : trois pieces suffisent
 *  a reconnaitre un look deja vu, et la justification appartient au fil ou elle
 *  a ete donnee. */
const PIECES_COMPACTE = 3;

/**
 * Range les pieces par categorie, dans l'ordre d'une fiche de styliste.
 *
 * Ce qui n'a pas de categorie n'est pas devine : les looks ecrits avant que le
 * champ existe sortent en fin de fiche, sans libelle, exactement comme avant.
 * Une deduction du type vers la categorie passerait le premier essai et se
 * tromperait ensuite sans que personne le voie.
 */
function ranger(pieces: PieceDeTenue[]): { categorie: Categorie | null; pieces: PieceDeTenue[] }[] {
  const groupes = CATEGORIES.map((categorie) => ({
    categorie: categorie as Categorie | null,
    pieces: pieces.filter((p) => p.categorie === categorie),
  }));
  const orphelines = pieces.filter((p) => !p.categorie || !CATEGORIES.includes(p.categorie));
  if (orphelines.length) groupes.push({ categorie: null, pieces: orphelines });
  return groupes.filter((g) => g.pieces.length > 0);
}

/** Le nom d'abord, la couleur ensuite : en francais l'adjectif suit le nom.
 *  « blanc t-shirt » se lit comme une traduction automatique, et sur une fiche
 *  de styliste c'est exactement l'impression a ne pas donner. */
function libelle(p: PieceDeTenue): string {
  return [p.type, p.couleur].filter(Boolean).join(" ");
}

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
    <article className={compacte ? `${styles.carte} ${styles.compacte}` : styles.carte}>
      <header className={styles.entete}>
        <p className={styles.surtitre}>
          Ton look{tenue.style ? ` — ${tenue.style}` : ""}
        </p>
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

      <dl className={styles.fiche}>
        {ranger(pieces).map((groupe) => (
          <div key={groupe.categorie ?? "autres"} className={styles.ligne}>
            <dt className={styles.categorie}>
              {groupe.categorie ? LIBELLES_CATEGORIE[groupe.categorie] : ""}
            </dt>
            <dd className={styles.valeur}>
              {groupe.pieces.map((p, i) => (
                <span key={i} className={styles.piece}>
                  {libelle(p)}
                  {p.detail && <span className={styles.detail}>, {p.detail}</span>}
                  {/* Le detail qui fait comprendre le produit sans un mot
                      d'explication. */}
                  {p.possede && <span className={styles.possede}>tu l&apos;as</span>}
                </span>
              ))}
            </dd>
          </div>
        ))}
        {reste > 0 && (
          <div className={styles.ligne}>
            <dt className={styles.categorie} />
            <dd className={styles.valeur}>
              <span className={styles.reste}>et {reste} autre{reste > 1 ? "s" : ""}</span>
            </dd>
          </div>
        )}
      </dl>

      {!compacte && tenue.pourquoi && (
        <p className={styles.pourquoi}>{tenue.pourquoi}</p>
      )}

      {date && <p className={styles.date}>{date}</p>}
    </article>
  );
}
