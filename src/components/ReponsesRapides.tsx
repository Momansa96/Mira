"use client";

import styles from "./ReponsesRapides.module.css";

/**
 * Les suites d'une recommandation. Chacune est envoyee a Mira comme un message
 * ordinaire : « J'aime ce look » n'enregistre rien et ne pretend rien
 * enregistrer, c'est une reponse dans la conversation, a laquelle Mira reagit.
 * Un coeur qui n'ecrit nulle part serait un mensonge que l'interface
 * persisterait ensuite.
 */
const REPONSES = [
  "J'aime ce look",
  "Modifier",
  "Une autre idee",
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
