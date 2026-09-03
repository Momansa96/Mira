import styles from "./Entete.module.css";

/** En-tete commun au chat et a « Mes looks ». Il ne porte que la marque et le
 *  passage d'un ecran a l'autre : le lien vers l'ecran courant serait un lien
 *  qui ne mene nulle part, il n'est donc pas affiche. */
export function Entete({ page }: { page: "chat" | "looks" }) {
  return (
    <header className={styles.entete}>
      <a className={styles.marque} href="/chat">Mira</a>
      <nav className={styles.liens}>
        {page === "chat" ? (
          <a className={styles.lien} href="/looks">Mes looks</a>
        ) : (
          <a className={styles.lien} href="/chat">Le chat</a>
        )}
        <a className={styles.lien} href="/profil">Ton profil</a>
      </nav>
    </header>
  );
}
