import styles from "./Logo.module.css";

/**
 * Le M de Mira, trace comme un ruban de tissu : un seul trait qui plie quatre
 * fois. Il doit se reconnaitre sans le mot « Mira », d'ou le dessin en trait
 * plein plutot qu'une lettre typographique — une capitale M dans une police
 * quelconque ne serait pas une marque.
 *
 * Dessine en SVG inline et non en fichier : a cette taille il pese moins que la
 * requete qui irait le chercher, et il herite de la couleur du texte, ce qui le
 * rend juste sur fond clair comme sur fond bordeaux.
 */
export function Logo({ avecNom = true }: { avecNom?: boolean }) {
  return (
    <span className={styles.logo}>
      <svg
        className={styles.symbole}
        viewBox="0 0 32 32"
        fill="none"
        role="img"
        aria-label="Mira"
      >
        <path
          d="M5 25V10.5c0-1.6 2-2.3 3-1L16 20l8-10.5c1-1.3 3-.6 3 1V25"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Les deux crans du ruban : ce qui empeche le M de se lire comme un
            simple chevron typographique. */}
        <path d="M5 15.5h3M24 15.5h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      {avecNom && <span className={styles.nom}>Mira</span>}
    </span>
  );
}
