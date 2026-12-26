import type { MenuItem } from "./types";

interface HeroShowcaseProps {
  item?: MenuItem;
}

function HeroShowcase({ item }: HeroShowcaseProps) {
  return (
    <div className="fw-hero-showcase" aria-label={item ? `Featured dish: ${item.name}` : "Fresh food from Forkwork"}>
      <div className={`fw-hero-plate fw-hero-plate-${item?.cat ?? "rice"}`}>
        {item?.image ? (
          <img className="fw-hero-food-photo" src={item.image} alt={item.name} />
        ) : (
          <div className="fw-plate-art" aria-hidden="true">
            <span className="fw-plate-rice" />
            <span className="fw-plate-protein" />
            <span className="fw-plate-greens" />
            <span className="fw-plate-sauce" />
          </div>
        )}
      </div>
      <div className="fw-hero-doodle fw-hero-doodle-one" aria-hidden="true">✳</div>
      <div className="fw-hero-doodle fw-hero-doodle-two" aria-hidden="true">✦</div>
      <div className="fw-hero-feature-card">
        <span className="fw-hero-feature-kicker">FORKWORK FAVORITE</span>
        <strong>{item?.name ?? "Kanto classics, reimagined"}</strong>
        <span>{item ? `₱${item.price.toLocaleString("en-PH")}` : "Made fresh, every time"}</span>
      </div>
    </div>
  );
}

export default HeroShowcase;
