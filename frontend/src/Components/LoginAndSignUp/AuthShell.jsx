import { Link } from "react-router-dom";
import heroGameplayPoster from "../../assets/landing/hero-gameplay.png";
import styles from "./login.module.css";

export default function AuthShell({ title, description, wide = false, children }) {
  return (
    <main className={styles.authPage}>
      <div className={`${styles.authShell} ${wide ? styles.authShellWide : ""}`}>
        <aside className={styles.productPanel} aria-label="About SharpRunner">
          <Link to="/" className={styles.productBrand} aria-label="SharpRunner home">
            <img src="/Sharprunner_logo/sharprunner-mark@4x.png" alt="" width="1776" height="1424" />
            <span>SharpRunner</span>
          </Link>
          <div className={styles.productCopy}>
            <h2>Learn C# through play.</h2>
            <p>Write real code, run it, and see the game world respond.</p>
          </div>
          <img
            className={styles.productImage}
            src={heroGameplayPoster}
            width="1026"
            height="572"
            alt="SharpRunner gameplay with a character navigating toward a glowing portal"
          />
          <ul className={styles.productPoints}>
            <li>Focused C# lessons</li>
            <li>Interactive coding levels</li>
            <li>Classroom progress</li>
          </ul>
        </aside>

        <section className={styles.authPanel} aria-labelledby="auth-page-title">
          <Link to="/" className={styles.mobileBrand} aria-label="SharpRunner home">
            <img src="/Sharprunner_logo/sharprunner-mark@4x.png" alt="" width="1776" height="1424" />
            <span>SharpRunner</span>
          </Link>
          <header className={styles.authHeader}>
            <h1 id="auth-page-title">{title}</h1>
            <p>{description}</p>
          </header>
          {children}
        </section>
      </div>
    </main>
  );
}
