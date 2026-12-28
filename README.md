# hanasaki.dev — Julian Manaois

Minimal, responsive portfolio. Plain HTML, CSS, and JavaScript; no packages or build step required.

## Develop in VS Code

Open this folder, run `npm run dev` in the terminal, then visit http://localhost:5173. Refresh after edits. Stop with Ctrl+C. Run `npm run check` for syntax checks.

## Personalize

- `public/index.html`: edit the bio, project covers, and blog section. The project names and contact email are real; Holowish uses custom tile artwork.
- `public/projects.js`: edit the case studies. Each has a shareable page in `public/projects/`, rendered by `public/project-page.js`. Keep the page title and description in its HTML updated when changing project copy.
- `public/navigation.js`: responsive menu, active section indication, and the mobile gear disclosure.
- `public/styles.css`: colors, typography, layout, and cover illustrations.
- Photography files live in `public/assets/photography/`; their display order, titles, categories, alt text, and camera metadata are in `public/photo-data.js`. The homepage offers a slideshow, an animated full grid, and a link to the dedicated `/photography.html` archive. Both galleries use the same data. Grids load 800px-wide copies from `public/assets/photography/thumbs/` (same filename) and open the full file in the viewer, so add a thumbnail whenever you add a photo.
- Blog posts are listed newest-first in the homepage `.post-list`. They are plain HTML pages in `public/blog/` (see `public/blog/spring-in-japan.html` for an example). Write each paragraph as a `<p>`; add photos with `<figure class="post-figure">` (full width) or `<figure class="post-figure post-figure--pair">` (two side by side), and keep each post's images in `public/assets/blog/<post-name>/`. The local server serves any `public/blog/<name>.html` automatically. A draft carries `<meta name="robots" content="noindex">` and isn't linked anywhere; to publish, remove that tag, replace the homepage's coming-soon `.blog-empty` block with a link to the post, and add the post to the sitemap.
- Link previews: each page has Open Graph tags pointing to a 1200×630 image in `public/assets/share/`. Update the tags and image together when a page's title or description changes.
- `public/404.html` is served for any missing path, locally and on Cloudflare (`not_found_handling` in `wrangler.jsonc`).
- `public/resume.pdf` is linked from the about section's icon row; replace the file to update it.
- `public/robots.txt` and `public/sitemap.xml` help search engines find pages. Add new pages (such as blog posts) to the sitemap.
- The get in touch buttons open the visitor's email app. No backend is needed.

Google Fonts require internet access. System font fallbacks are provided. Dialogs support Escape and focus restoration; reduced-motion preferences are respected.

Project pages use standard links, so browser back, bookmarks, and direct visits work. On phones, the menu is collapsible, gear details start closed, and the photo viewer fills the screen. Desktop keeps the navigation and gear details visible. All project pages retain a sticky return link.

## Store

`/store` lists items for sale. Visitors send a request (name, email, quantity, option, region) instead of paying. You follow up by email to collect payment. Requests are stored in a Cloudflare D1 database by a small Worker (`store/worker.js`). It handles only `/api/*`; everything else is still served as static files.

- Edit items in `store/items.js`: name, price, optional image (put files in `public/assets/store/`), optional `photos` of the real item (1800px-wide files in `public/assets/store/photos/`, plus a 960px-wide copy with the same filename in `photos/thumbs/`, used on the cards; they follow the image on the card (arrows) and in the full-size viewer), group-buy `target`, `stock` limit, `options`, `closes` date, `stage` (`en-route` with an optional `eta` like `january`, or `on-hand`; shown as a label on the photo and explained in the request form; an item whose `stock` is fully requested is labelled "out of stock" automatically), and `status` (`open`, `closed`, or `hidden`). The page lists open items under "open group orders" and everything else (closed, past its `closes` date, or out of stock) under "closed group orders", which starts collapsed. Don't rename an item's `id` once it has requests.
- `/store-admin` lists requests, per-item totals, status (pending → contacted → paid → shipped, or cancelled), and a CSV export. It asks for the `ADMIN_TOKEN` secret. Cancelled requests stop counting toward goals and stock.
- New requests are emailed to `NOTIFY_TO` in `wrangler.jsonc` (from `store@hanasaki.dev`, with Reply-To set to the buyer) through Cloudflare Email Routing. The address must be a verified destination under Email Routing → Destination addresses, and the `send_email` binding's `destination_address` must match it. The code is in `store/notify.js`; locally, wrangler saves the emails under `.wrangler/tmp/email/` instead of sending them.
- Spam protection: a hidden honeypot field, a limit of 10 requests a minute per visitor, and one active request per email per item.
- Local testing: put `ADMIN_TOKEN=<any long random string>` in `.dev.vars` (git-ignored), then run `npm run dev:store` and open http://localhost:8787/store. Data lives in `.wrangler/` locally. `npm run dev` still works for the rest of the site, but the store needs the Worker.

One-time Cloudflare setup:

1. `npx wrangler login`
2. `npx wrangler d1 create hanasaki-store`, then copy the `database_id` it prints into `wrangler.jsonc`.
3. `npx wrangler d1 migrations apply hanasaki-store --remote`
4. `npx wrangler secret put ADMIN_TOKEN` and paste a long random string (for example from `openssl rand -hex 24`). Keep it in your password manager.

## Deploy

Deployed to Cloudflare Workers static assets: `wrangler.jsonc` publishes only the `public/` directory, so every push to `main` redeploys. No build command is required. The local preview server (`npm run dev`) binds only to localhost and serves files from `public/`.

Design references: https://www.curated.supply/, https://ishback.com/, https://personligarkitektur.no/, https://www.bjle.photography/.
