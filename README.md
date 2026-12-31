# Smidstad

Marketing site for **Smidstad** — AI-powered websites, portfolios, landing pages, and ghostwritten content for coaches and creators. [smidstad.com](https://smidstad.com)

## Structure

```
index.html          Full site (markup only — CSS/JS extracted to src/)
src/
  styles.css        All site styles
  main.js           Nav scroll + reveal animation
public/
  assets/           Logo, OG image, emblem
  mockups/          Spec mockup preview pages (served at /mockups/)
  favicon.svg
  robots.txt
  sitemap.xml
  site.webmanifest
package.json
vite.config.js
```

## Hostinger Deployment Settings

| Setting | Value |
|---|---|
| Framework | **Vite** |
| Branch | `main` |
| Install command | `npm install` |
| Build command | `npm run build` |
| Output / publish directory | `dist` |
| Root directory | *(repository root)* |

## Mockup Pages

Live at `smidstad.com/mockups/`:
- `/mockups/` — gallery index
- `/mockups/jordan-vance-fitness.html` — personal trainer (navy/blue)
- `/mockups/maya-solano-coaching.html` — life & career coach (terracotta/cream)
- `/mockups/tara-bloom-creator.html` — fitness creator (forest/sage)

## Local Dev

```bash
npm install
npm run dev       # dev server at localhost:5173
npm run build     # production build → dist/
npm run preview   # preview built site
```

## Contact Form

Posts to `contact.php`, which runs on Hostinger. It emails hello@smidstad.com through PHP `mail()` and keeps a copy of each message in `form-inquiries/inquiries.jsonl`, one folder above `public_html`, where the web can't reach it. Those copies hold names and email addresses, so clear old ones now and then. PHP doesn't run under `npm run dev`; use `php -S localhost:8080` to try the form.

## Sample sites on the homepage

The "Sample sites" section uses tall screenshots in `assets/work/` (720 x 2200) that glide on hover. The five-page samples live in `mockups/renee-baptiste/`, `mockups/leena-marsh/` and `mockups/jo-makes-dinner/`. Hostinger serves the repository root as is, so keep `assets/` and `mockups/` identical to their copies in `public/`.
