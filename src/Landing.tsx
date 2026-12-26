import { useRef } from "react";
import { CATEGORIES } from "./menuData";
import { StarIcon } from "./icons";
import type { Category, MenuItem } from "./types";

interface LandingProps {
  menuItems: MenuItem[];
  onGetStarted: () => void;
  onOpenStaffLogin: () => void;
}

// Simple emoji accent per category so cards feel food-y even without
// real photography wired up yet. Swap these out (or add an `imageUrl`
// field to MenuItem) once real menu photos are available.
const CATEGORY_ACCENT: Record<Category, string> = {
  rice: "🍚",
  noodles: "🍜",
  street: "🌮",
  inumin: "🥤",
};

 function Landing({ menuItems, onGetStarted, onOpenStaffLogin }: LandingProps) {
  // A small, varied teaser: a couple of items per category, in stock only.
  const teaser = CATEGORIES.flatMap((c) =>
    (menuItems ?? []).filter((m) => m.cat === c.id && m.inStock).slice(0, 2)
  );

  // Hidden staff/admin entry point: click the logo 3x within 600ms.
  const logoClicksRef = useRef(0);
  const logoClickTimerRef = useRef<number | null>(null);
  const handleLogoClick = () => {
    logoClicksRef.current += 1;
    if (logoClicksRef.current >= 3) {
      logoClicksRef.current = 0;
      if (logoClickTimerRef.current) window.clearTimeout(logoClickTimerRef.current);
      onOpenStaffLogin();
      return;
    }
    if (logoClickTimerRef.current) window.clearTimeout(logoClickTimerRef.current);
    logoClickTimerRef.current = window.setTimeout(() => {
      logoClicksRef.current = 0;
    }, 600);
  };

  return (
    <div className="fw-page fw-landing">
      {/* NAV */}
      <header className="fw-nav">
                <div className="fw-logo" onClick={handleLogoClick}>FORKWORK</div>
        <div className="fw-nav-actions">
          <button type="button" className="fw-btn fw-btn-primary" onClick={onGetStarted}>
            Log in / Register
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="fw-hero">
        <div className="fw-hero-inner">
          <div className="fw-eyebrow">Kanto-style fusion, cooked fresh</div>
          <h1 className="fw-h1">
            THE FORKWORK
            <br />
            FUSION CUISINE
          </h1>
          <p className="fw-hero-copy">
            Sinangag, sisig, and pancit dressed up with flavors from every corner
            we've eaten our way through. Browse the menu below, then create an
            account when you're ready to order.
          </p>
          <div className="fw-hero-actions">
            <a href="#teaser" className="fw-btn fw-btn-primary">
              See the menu
            </a>
            <button type="button" className="fw-btn fw-btn-outline" onClick={onGetStarted}>
              Order now
            </button>
          </div>
        </div>
      </section>

      {/* MENU TEASER */}
      <section id="teaser" className="fw-landing-teaser">
        <h2 className="fw-h2">Crowd Favorites</h2>
        <p className="fw-menu-sub">
          A taste of what's on the menu — log in or create an account to add these to your order.
        </p>

        <div className="fw-landing-grid">
          {teaser.map((item) => (
            <div key={item.id} className={`fw-landing-card fw-landing-card-${item.cat}`}>
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="fw-landing-card-img"
                  loading="lazy"
                />
              ) : (
                <div className="fw-landing-card-accent" aria-hidden="true">
                  {CATEGORY_ACCENT[item.cat]}
                </div>
              )}
              <div className="fw-landing-card-body">
                <h3 className="fw-landing-card-name">{item.name}</h3>
                <p className="fw-landing-card-desc">{item.desc}</p>
                <div className="fw-landing-card-footer">
                  <span className="fw-landing-card-price">₱{item.price}</span>
                  <span className="fw-landing-card-rating">
                    <StarIcon size={12} /> New
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="fw-landing-cta">
          <p className="fw-landing-cta-copy">Hungry yet? Create an account to start ordering.</p>
          <button type="button" className="fw-btn fw-btn-primary" onClick={onGetStarted}>
            Get started
          </button>
        </div>
      </section>
    </div>
  );
}

export default Landing;
