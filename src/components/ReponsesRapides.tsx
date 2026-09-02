"use client";

import styles from "./ReponsesRapides.module.css";

const REPONSES = [
  "Une autre proposition",
  "Plus elegant",
  "Plus decontracte",
  "Avec ce que j'ai",
];

export function ReponsesRapides({
  onChoisir,
  desactive,
}: {
  onChoisir: (texte: string) => void;
  desactive?: boolean;
}) {
  return (
    <div className={styles.rangee} role="group" aria-label="Reponses rapides">
      {REPONSES.map((r) => (
        <button
          key={r}
          type="button"
          className={styles.pastille}
          onClick={() => onChoisir(r)}
          disabled={desactive}
        >
          {r}
        </button>
      ))}
    </div>
  );
}
