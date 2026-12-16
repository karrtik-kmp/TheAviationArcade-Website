"use client";
import { useState } from "react";
import { SiteLink as Link } from "@/components/SiteLink";
import { ArrowUpRight, MagnifyingGlass } from "@phosphor-icons/react";
import { games, type Game } from "@/lib/catalog";
import { sitePath } from "@/lib/paths";
import { roundelFor } from "@/lib/game-art";
/** The tile colour follows the game's module ticket (navy, teal, burgundy). */
function toneFor(game: Game) {
  return game.slug === "tail-identifier" || game.slug === "code-search"
    ? "burgundy"
    : game.slug === "airport-spotter" || game.slug === "call-sign-match"
      ? "teal"
      : "navy";
}
/** `priority`: the visual is above the fold and likely the LCP, so load it eagerly and first. */
export function GameVisual({ game, priority = false }: { game: Game; priority?: boolean }) {
  // The client's 16:9 banners (WB-GAM-06) carry the game title and logo to the edges: shown whole, no roundel.
  const banner = game.image?.startsWith("/media/games/banner-");
  return (
    <div
      className={`game-visual ${toneFor(game)}${banner ? " has-banner" : game.image ? " has-photo" : ""}`}
    >
      {game.image ? (
        <img
          src={sitePath(game.image)}
          srcSet={
            banner
              ? `${sitePath(game.image.replace(".webp", "-640.webp"))} 640w, ${sitePath(game.image)} 960w`
              : undefined
          }
          sizes={banner ? "(max-width: 700px) 100vw, 640px" : undefined}
          alt={game.imageAlt}
          width="960"
          height={banner ? "540" : "640"}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
        />
      ) : (
        <span className="game-radar" aria-hidden="true" />
      )}
      {!banner && (
        <img
          className="game-roundel"
          src={roundelFor(game)}
          alt=""
          width="128"
          height="128"
          loading="lazy"
        />
      )}
    </div>
  );
}
/** A card for one game. `teaser` swaps in page-specific copy (the homepage has its own). */
export function GameCard({
  game,
  teaser,
  priority = false,
}: {
  game: Game;
  teaser?: { title: string; text: string };
  priority?: boolean;
}) {
  return (
    <article className="game-card">
      <Link href={`/games/${game.slug}`}>
        <GameVisual game={game} priority={priority} />
        <div className="game-card-copy">
          <div>
            <h3>{game.name}</h3>
            <p className="game-card-tagline">{teaser?.title ?? game.subtitle}</p>
            <p>{teaser?.text ?? game.description}</p>
            <span className="status-label">{game.status}</span>
          </div>
          <ArrowUpRight size={22} />
        </div>
      </Link>
    </article>
  );
}
export function Catalog() {
  const [category, setCategory] = useState("All games"),
    [query, setQuery] = useState("");
  const visible = games.filter(
    (g) =>
      (category === "All games" || g.category === category) &&
      `${g.name} ${g.description}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="wrap catalog pb-20" aria-labelledby="catalog-title">
      {/* The cards are h3; this keeps /games from jumping h1 → h3 (WCAG 1.3.1). */}
      <h2 id="catalog-title" className="sr-only">
        Games
      </h2>
      <div className="catalog-controls">
        <div className="filter-group" aria-label="Filter games">
          {["All games", "Recognition", "Matching", "Word games"].map((c) => (
            <button
              key={c}
              className="filter-btn"
              aria-pressed={c === category}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <label className="search-box flex items-center gap-2.5 px-3">
          <MagnifyingGlass size={17} aria-hidden="true" />
          <input
            className="max-md:w-full md:max-w-50"
            type="search"
            name="q"
            autoComplete="off"
            aria-label="Search games"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search games…"
          />
        </label>
      </div>
      <p className="sr-only" role="status">
        {visible.length} games shown
      </p>
      {visible.length ? (
        <div className="game-grid">
          {visible.map((g, i) => (
            <GameCard key={g.id} game={g} priority={i === 0} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>No matching games</h2>
          <p>Try another name or choose a different category.</p>
          <button
            className="btn secondary"
            onClick={() => {
              setCategory("All games");
              setQuery("");
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
