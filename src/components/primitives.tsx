import styles from "./primitives.module.css";

type PropsBouton = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "primaire" | "secondaire";
};

export function Bouton({ variante = "primaire", className, ...reste }: PropsBouton) {
  const base = variante === "primaire" ? styles.bouton : styles.boutonSecondaire;
  return <button {...reste} className={className ? `${base} ${className}` : base} />;
}

export function Champ(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={styles.champ} />;
}

export function Pastille({
  actif = false,
  children,
}: {
  actif?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span className={actif ? `${styles.pastille} ${styles.pastilleActive}` : styles.pastille}>
      {children}
    </span>
  );
}

export function Bulle({ de, children }: { de: "utilisateur" | "mira"; children: React.ReactNode }) {
  return (
    <div className={de === "utilisateur" ? styles.bulleUtilisateur : styles.bulleMira}>
      {children}
    </div>
  );
}
