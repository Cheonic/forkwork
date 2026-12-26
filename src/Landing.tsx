import { useRef, useState } from "react";
import { CATEGORIES } from "./menuData";
import { StarIcon } from "./icons";
import type { Category, MenuItem } from "./types";
import HeroShowcase from "./HeroShowcase";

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
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  // A small, varied teaser: a couple of items per category, in stock only.
  const teaser = CATEGORIES.flatMap((c) =>
    (menuItems ?? []).filter((m) => m.cat === c.id && m.inStock).slice(0, 2)
  );
  const featuredItem = menuItems.find((item) => item.inStock && item.image) ?? menuItems.find((item) => item.inStock);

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
        <button type="button" className="fw-brand-lockup" onClick={handleLogoClick} aria-label="FORKWORK home">
          <span className="fw-brand-mark" aria-hidden="true">F</span>
          <span className="fw-brand-copy"><span className="fw-logo">FORKWORK</span><small>FUSION KITCHEN</small></span>
        </button>
        <div className="fw-nav-actions">
          <button type="button" className="fw-btn fw-btn-primary" onClick={onGetStarted}>
            Log in / Register
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="fw-hero fw-marketing-hero">
        <div className="fw-hero-inner">
          <div className="fw-hero-copy-block">
            <div className="fw-eyebrow"><span className="fw-eyebrow-dot" /> Japanese kanto menu concept</div>
            <h1 className="fw-h1">GOOD FOOD.<br /><span>GOOD MOOD.</span></h1>
            <p className="fw-hero-copy">
              A portfolio concept inspired by Japan's lively neighborhood food
              stalls: comforting rice bowls, noodles, and street-side bites.
            </p>
            <div className="fw-hero-actions">
              <a href="#teaser" className="fw-btn fw-btn-primary">Explore the menu</a>
              <button type="button" className="fw-btn fw-btn-outline" onClick={onGetStarted}>Start an order</button>
            </div>
            <div className="fw-hero-proof"><span>FRESH OFF THE PAN</span><i /> <span>MADE WITH SARAP</span></div>
          </div>
          <HeroShowcase item={featuredItem} />
        </div>
      </section>

      {/* MENU TEASER */}
      <section id="teaser" className="fw-landing-teaser">
        <div className="fw-section-heading">
          <div><span className="fw-section-kicker">A little something for everyone</span><h2 className="fw-h2">Crowd favorites</h2></div>
          <span className="fw-section-side-note">BIG FLAVOR / NO FUSS</span>
        </div>
        <p className="fw-menu-sub">
          A taste of what's on the menu — log in or create an account to add these to your order.
        </p>

        <div className="fw-landing-grid">
          {teaser.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`fw-landing-card fw-landing-card-${item.cat}`}
              onClick={() => setSelectedItem(item)}
              aria-label={`View details for ${item.name}`}
              style={{ animationDelay: `${(teaser.indexOf(item) % 8) * 65}ms` }}
            >
              {item.image ? (
                <img
                  src={item.image}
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
                    <StarIcon size={12} /> Made fresh
                  </span>
                </div>
              </div>
              <span className="fw-landing-card-hint">View dish <span aria-hidden="true">↗</span></span>
            </button>
          ))}
        </div>

        {selectedItem && (
          <div
            className="fw-menu-modal-backdrop"
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) setSelectedItem(null);
            }}
          >
            <section className="fw-menu-modal" role="dialog" aria-modal="true" aria-labelledby="fw-menu-modal-title">
              <button
                type="button"
                className="fw-menu-modal-close"
                onClick={() => setSelectedItem(null)}
                aria-label="Close menu item details"
              >
                ×
              </button>
              {selectedItem.image && <img className="fw-menu-modal-image" src={selectedItem.image} alt={selectedItem.name} />}
              <div className="fw-menu-modal-content">
                <span className="fw-menu-modal-kicker">{CATEGORIES.find((category) => category.id === selectedItem.cat)?.label}</span>
                <h2 id="fw-menu-modal-title">{selectedItem.name}</h2>
                <p>{selectedItem.desc}</p>
                <div className="fw-menu-modal-footer">
                  <strong>₱{selectedItem.price}</strong>
                  <button type="button" className="fw-btn fw-btn-primary" onClick={onGetStarted}>Log in to order</button>
                </div>
              </div>
            </section>
          </div>
        )}

        <p className="fw-photo-credit">
          Sample food photography via <a href="https://www.pexels.com/" target="_blank" rel="noreferrer">Pexels</a> and <a href="https://unsplash.com/" target="_blank" rel="noreferrer">Unsplash</a>.
        </p>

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
