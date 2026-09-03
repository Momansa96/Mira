import { Logo } from "./Logo";
import styles from "./Entete.module.css";

/**
 * Navigation minimale : trois espaces, et Mira est toujours le principal. Un
 * produit dont la fonction est conversationnelle n'a pas besoin de plus, et
 * chaque entree de plus eloigne du seul ecran qui compte.
 */
const ESPACES = [
  { page: "chat", href: "/chat", libelle: "Mira" },
  { page: "garde-robe", href: "/garde-robe", libelle: "Ma garde-robe" },
  { page: "style", href: "/style", libelle: "Mon style" },
] as const;

export type Espace = (typeof ESPACES)[number]["page"];

export function Entete({ page }: { page: Espace }) {
  return (
    <header className={styles.entete}>
      <a className={styles.marque} href="/chat" aria-label="Mira, accueil">
        <Logo />
      </a>
      <nav className={styles.liens}>
        {ESPACES.map((e) => (
          <a
            key={e.page}
            className={e.page === page ? `${styles.lien} ${styles.actif}` : styles.lien}
            href={e.href}
            aria-current={e.page === page ? "page" : undefined}
          >
            {e.libelle}
          </a>
        ))}
      </nav>
    </header>
  );
}
