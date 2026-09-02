"use client";

import { useState } from "react";
import styles from "./Dressing.module.css";

export interface Piece {
  id: string;
  type: string;
  couleur: string | null;
  style: string | null;
  origine: "conversation" | "saisie" | "photo";
}

export function Dressing({
  pieces,
  onRetirer,
}: {
  pieces: Piece[];
  onRetirer: (id: string) => void;
}) {
  const [ouvert, setOuvert] = useState(false);

  return (
    <section className={styles.panneau} aria-label="Ton dressing">
      <button
        type="button"
        className={styles.entete}
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
      >
        <span className={styles.titre}>
          Ton dressing{" "}
          <span className={styles.compte}>
            · {pieces.length} {pieces.length > 1 ? "pieces" : "piece"}
          </span>
        </span>
        <span className={styles.chevron} aria-hidden="true">{ouvert ? "Masquer" : "Voir"}</span>
      </button>

      <div className={`${styles.contenu} ${ouvert ? "" : styles.replie}`}>
        {pieces.length === 0 ? (
          <p className={styles.vide}>
            Ton dressing se remplit tout seul pendant que tu discutes.
          </p>
        ) : (
          <ul className={styles.liste}>
            {pieces.map((p) => (
              <li key={p.id} className={styles.pastille}>
                <span>
                  {[p.couleur, p.type].filter(Boolean).join(" ")}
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
