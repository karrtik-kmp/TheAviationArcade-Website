# Client questions from the proposal (website), 2026-11-26

The website now follows the accepted proposal (user ruling 2026-11-26): it may show the First Class Pass,
sell the subscription, list marketplace products and partners, show ads and carry gameplay guides. We only
publish what the client supplies, so each item below needs an answer from Josh before we build it.
IDs refer to `../../../docs/SRS.md`, which writes these as "website CQ-n" (the Unity repo has its own CQ1–CQ7).

| # | Question for Josh | Why we ask | Blocks |
|---|---|---|---|
| CQ-1 | **Buying the First Class Pass on the website.** Which payment provider do you want (for example Stripe or Paddle)? What is the web price for monthly and yearly, and is it the same as in the app stores? Please also send the benefits text for the Pass page. | Apple and Google have rules about subscriptions sold outside the app (what the app may say or link to, and how a web purchase is honoured in the app). We need your provider and prices to design it, and we won't write the benefits or prices ourselves | WB-FCP-01/02, WB-FAQ-05, MG-FCP-02 (OI-21) |
| CQ-2 | **Marketplace.** Is it affiliate-only (each product links out to the retailer, nothing is paid on our site)? Which categories, products and affiliate programmes (for example Amazon Associates) should we start with? | The proposal lists affiliate links but no checkout. We need the actual products and programmes, and the affiliate disclosure wording they require | WB-MKT, AD-MKT |
| CQ-3 | **Partners.** Who are the first partners for the directory and the homepage "featured partners", and what may we show for each (logo, description, website, affiliate link)? | No partners have been supplied, and we can't invent them | WB-PTR, WB-HOM-07 |
| CQ-4 | **Website ads.** Which ad network should the website use (for example Google AdSense), and are there categories you want blocked? | Ads load only after visitors accept cookies in the Usercentrics banner, so we need the network to set this up | WB-HOM-08 |
| CQ-5 | **FAQ and gameplay guides.** Please send the FAQ questions and answers, and the gameplay guide text for each game, or the list of topics for you to approve. Should staff edit them in the Admin later, or is a fixed page fine for launch? | We don't write game rules or answers ourselves, and the second part decides whether the Admin needs an FAQ screen | WB-FAQ-01/03/05, OI-19 |
| CQ-6 | **Wallpaper and photo pack downloads for members.** Does the photographer agreement allow members to download photos as wallpapers or packs, or do we need a separate licence from each photographer? | The Photo Submission Policy (effective 2026-12-01) lets Airplane Games distribute photos in connection with its products but doesn't mention downloads for members' personal use. Please confirm it covers them, or tell us what wording to add. Earlier photos were submitted under older terms | WB-FCP-06/07 (OI-17) |
| CQ-7 | **Contact form.** Which email address should receive contact messages, and which mail service (for example SendGrid or Elastic Email) will you provide? | The form can't send without them | WB-CON (OI-19) |
| CQ-8 | **Marketplace starter list.** Please send 3–5 categories and about 10 example products (name, retailer, link), tell us which affiliate accounts you already hold or plan to apply for, and whether any products are for Pass members only. | Until this arrives the marketplace shows "coming soon", with no placeholder products | WB-MKT (with CQ-2) |
| CQ-9 | **Pass "Exclusive Marketplace Discounts".** Will partners give discount codes? Is any partner already willing? | Until then the perk is shown as "coming soon" | WB-FCP-08 (OI-18) |
| CQ-10 | **Livery payment.** Mainly a game question; the Unity session logs it in `CLIENT_CONTENT_IMPORT.md` | Listed here only to keep the numbering continuous | Game |

## Answers of 2026-11-25 (recorded 2026-11-30)

Josh answered on WhatsApp on 2026-11-25; the FAQ text and the game banners arrived 27–30 Nov. Full record:
`../../../docs/briefs/client-answers-2026-11-25.md` (§1, §2.3, §2.4, §5 "Website"). Nothing is built from these yet;
the work is planned as backlog in `../TASKS.md` (§5.5–§5.10).

| # | Status | What Josh said / what follows |
|---|---|---|
| CQ-1 | **Open** | Not answered: web price, provider and benefits text are still needed. The Flight Manual's Pass section names only "fewer ads" and links to a "First Class Pass page – LINK TBD". Asked again |
| CQ-2 | **Decided** | **Affiliate links only.** The site sells nothing except game items (the First Class Pass). Preliminary categories (more later): Apparel (Shirts & Polos; Hats; Sweatshirts and Hoodies); Books (Children's; Historical; Travel; Aviation; Picture); Posters & Prints; Model Aircraft; Gifts & Accessories; Collectables; Aviation Décor; Pilot Equipment; Travel Gear (Luggage; Accessories); Spotter Gear; Travel Credit Cards. A product page has an image (from a URL or uploaded), a description and product information, and a "Check it out" button. **No products yet:** retailers want to see the live site before approving affiliate accounts. The marketplace may show the category structure with "coming soon" in each, still with no placeholder products. ⚠️ **Travel Credit Cards:** hold its page until Josh has a programme and its required disclosure wording (card affiliate programmes carry their own rules) |
| CQ-3 | **Name and categories decided; no entries** | The partner directory is renamed **"Aviation Community"**, categories Plane Spotting, Simulators, Mobile Games, Travel Forums, Aviation Events, Travel Sites, Airplane Information. No entries yet. Who maintains it (OI-19 partner half) is open; we propose the Admin, as for the FAQ |
| CQ-4 | **Open** | Josh answered "Unity LevelPlay + AdMob + Unity Ads". That is the game's ad stack; it serves no web pages. Asked again (Google AdSense, or no website ads for now?) |
| CQ-5 | **Delivered** | The FAQ text is the **Flight Manual**, `../../../docs/flight-manual.md` (95 Q&As, converted verbatim). Josh wants to edit it himself, which matches the FAQ-in-CMS plan. Placeholders to link once he agrees: "(CONTACT US FORM)" → `/contact`, "First Class Pass page – LINK TBD" → the Pass page, "Photo Submission page" → `/contribute`, "Photo Submission Terms and Conditions" → the Photo Submission Policy. Review notes for Josh (brief §2.4): the email mismatch (CQ-7), the "refresh the page / browser" troubleshooting text (the games are app-only), no Military Aircraft Identifier section, "Photo of the Day" as a third name for the daily photo (OI-05). Gameplay guides (WB-FAQ-03) are the per-game sections of the Manual |
| CQ-6 | **Decided (OI-17)** | Member downloads are **Josh's own photos**, not photographer submissions: wallpaper collections per aircraft type (737, 747, A320…), desktop and phone sizes. Josh still has to supply the collections and sizes |
| CQ-7 | **Inbox pending; service open** | Josh's message says `atc@playairplanegames.com`; the Flight Manual says `atc@airplanegames.com` (5×). **Hold until Josh picks one.** Mail service not chosen (Resend suggested; he asked "Like Resend?") |
| CQ-8 | **Open** | "Yes, I can do that shortly." No products, no affiliate accounts yet; the member-only question is unanswered |
| CQ-9 | **Open** | No discount partners yet; Josh will approach companies when the game is nearly done. The perk stays "coming soon" |
| CQ-10 | Game | Liveries: bought with Miles, free for Pass members, removed when the Pass lapses (price open). Logged by the Unity session |

**Game banners** (`../../../docs/Airplane Games/Airplane Games/Website game images/`, 2026-11-28): eight, one per game,
for the game-information pages. **Hold the Tail banner:** it says "Tail Spotter" (the game is Tail Identifier
everywhere else), and it shows tails styled on American, Delta and United liveries. Both asked of Josh. The
Military banner carries the working title.

**Flight Manual gap (Admin session, 2026-12-02):** the Manual has no Military Aircraft Identifier section, though
ruling A6 (12-01) adds one. Asked of Josh as **Q20** in `../../../docs/questionnaire-2026-12-01.md`: "send the
Military Aircraft Identifier FAQ section (questions and answers), as for the other games, or approve ours." The
Admin loads the Manual into the FAQ desk without it until then (Admin `docs/FAQ_FLIGHT_MANUAL.md`).
