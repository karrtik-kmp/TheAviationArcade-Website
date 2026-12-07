# Marketplace references (2026-12-07)

Layout and structure patterns from shops like the one we want, and what each would need before we build it.
**Patterns only.** We copy no reference site's code, copy, pictures or picks. Every product, category,
quote and price still comes from Josh (CLAUDE.md, "Use only client-supplied content").

## What the references do

| Site | Kind | Patterns worth noting |
|---|---|---|
| [Wirecutter Store](https://wirecutterstore.nytimes.com/) | Curated shop, editor-picked | One-line promise in the hero and a single "Shop" button. Product rails by theme ("New arrivals", "Bestsellers", "Favourites under $50"), each with a "View collection" link. A row of category links. A named editor with a one-line quote beside one pick. A short "why trust us" paragraph explaining how items are chosen. Cards show only the picture, name, price and a variant count ("13 colours"). |
| [Pilot Mall: Gifts](https://pilotmall.com/collections/pilot-gifts) | Aviation retailer | Breadcrumbs and an h1 with a one-line intro. Two rows of chips: **shop by pilot** (student, private, professional, kids, enthusiasts) and **shop by budget** (under $25 / $50 / $100). Gift-type tiles (models, propellers, plush, R/C). A filter-and-sort panel with a result count. A link to a "gift finder". |
| [FLYING: gift guides](https://www.flyingmag.com/gift-guide-pilots/), [AirlineGeeks: 20 holiday gifts](https://airlinegeeks.com/2024/11/27/holiday-gifts-ideas), [AOPA: budget gift guide](https://aopa.org/news-and-media/all-news/2024/november/pilot/budget-pilot-gift-guide) | Editorial affiliate lists | A long article: a short intro, then one block per product (picture, a sentence or two on why, a buy link). Grouped by budget or by who it's for. Refreshed each season (holidays, Father's Day). |

## What fits our Marketplace

We have no cart and no prices of our own; every buy link leaves for the retailer (Bookshop.org today).
The product record (API 0.38.0) has `title`, `author`, `category`, `subcategory`, `description`, `featured`,
`retailer`, `affiliateUrl` and `bookshop`.

| Pattern | Possible now? | What it needs |
|---|---|---|
| **Featured rail** on `/marketplace` above the category menu (Wirecutter's rails) | Yes | `featured` already exists. A backend route or filter for featured products. Josh marks the picks. |
| **Category chips** in place of the tall "Coming soon" tiles (Pilot Mall chips) | Yes | Nothing new. Live categories first; "coming soon" ones as quiet text. |
| **Why we pick these** paragraph (Wirecutter's trust note) | Needs copy | Josh's own words. The affiliate disclosure stays as it is. |
| **Editor's pick with a quote** (Wirecutter) | Needs copy | A short note per product from Josh. A new optional field (e.g. `note`), a Backend change. |
| **Shop by who it's for** (student pilot, kids, spotter, enthusiast) | Needs data | A tag list per product from Josh; Backend field and filter. |
| **Shop by budget** (under $25 / $50 / $100) | Not yet | We hold no prices; Bookshop's widget shows theirs. Needs a price field Josh keeps current, or skip it. |
| **Seasonal gift guide** page (FLYING / AirlineGeeks) | Needs copy | A list Josh writes (intro plus a line per pick). Could be a CMS page that links to product pages. |
| Cards showing picture, name and price only | Partly | Our cards show Bookshop's widget; for non-Bookshop retailers we'd need a product photo Josh is licensed to use. |

## Questions for Josh

1. Which products are featured first, and would you write a line on why for each?
2. Do you want "shop by who it's for" tags? If so, which groups (student pilot, kids, spotter, enthusiast, ...)?
3. Will products from retailers other than Bookshop.org come with photos we may show?
4. Do you want a seasonal gift guide, and who writes it?
