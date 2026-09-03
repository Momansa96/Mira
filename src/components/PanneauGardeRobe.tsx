"use client";

import { useState } from "react";
import styles from "./PanneauGardeRobe.module.css";

export interface Piece {
  id: string;
  type: string;
  couleur: string | null;
  style: string | null;
  origine: "conversation" | "saisie" | "photo";
}

export function PanneauGardeRobe({
  pieces,
  onRetirer,
}: {
  pieces: Piece[];
  onRetirer: (id: string) => void;
}) {
  const [ouvert, setOuvert] = useState(false);

  return (
    <section className={styles.panneau} aria-label="Ma garde-robe">
      <button
        type="button"
        className={styles.entete}
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
      >
        <span className={styles.titre}>
          Ma garde-robe{" "}
          <span className={styles.compte}>
            · {pieces.length} {pieces.length > 1 ? "pieces" : "piece"}
          </span>
        </span>
        <span className={styles.chevron} aria-hidden="true">{ouvert ? "Masquer" : "Voir"}</span>
      </button>

      <div className={`${styles.contenu} ${ouvert ? "" : styles.replie}`}>
        {pieces.length === 0 ? (
          <p className={styles.vide}>
            Elle se remplit toute seule pendant que tu discutes.
          </p>
        ) : (
          <ul className={styles.liste}>
            {pieces.map((p) => (
              <li key={p.id} className={styles.pastille}>
                <span>
                  {[p.type, p.couleur].filter(Boolean).join(" ")}
                  {/* On ne presente pas une deduction comme un fait. */}
                  {p.origine === "conversation" && (
                    <span className={styles.deduit}> · note par Mira</span>
                  )}
                </span>
                <button
                  type="button"
                  className={styles.retirer}
                  onClick={() => onRetirer(p.id)}
                >
                  Retirer
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
