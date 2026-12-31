# Snapsup Apparel website (full project)

- `site/` is the website: plain HTML, CSS and JS, no build step.
- `netlify/functions/api.mjs` is the small backend behind the admin (enquiries, content, images). The admin password is the `ADMIN_PASSWORD` environment variable on the host; it is not in this repository.
- `build_seo.py` regenerates the search tags, structured data, FAQ, sector pages, `sitemap.xml`, `robots.txt` and `llms.txt`. Change `BASE` in it when the real domain is connected, then run it again.
- `deploy.sh` deploys to Netlify.

The `main` branch holds a copy of `site/` for GitHub Pages.
