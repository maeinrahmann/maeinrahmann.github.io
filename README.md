# Maein Rahman — Portfolio

Refined V4 portfolio for Mohammad Maein Rahman. This is the public website (Stage 1 of the project brief). It is a static site with no runtime dependencies or backend requirement.

## Architecture

- `content/portfolio.json`: source of portfolio copy, profile, section order, entry visibility, social links and site settings.
- `site/render.mjs`: shared server-side HTML renderer; intended to power the future dashboard's isolated draft preview too.
- `site/styles.css` and `site/main.js`: responsive visual design and interactions.
- `assets/`: optimized, supplied portrait and avatar, plus a favicon.
- `site/build.mjs`: creates the public-only `dist/` folder, including SEO files.
- `.github/workflows/pages.yml`: builds and deploys `dist/` to GitHub Pages from `main`.
- `tests/`: renderer, visibility, escaping and URL checks.

There is no private dashboard or GitHub OAuth implementation in this stage. The `/?edit` route reports that Portfolio Studio is not connected yet. It redirects directly to the verified HTTPS dashboard origin when `site.adminUrl` is configured and published.

## Local preview

Use Node.js 22 or later. No dependency installation is required.

```sh
npm test
npm run build
```

Open `dist/index.html` in a browser, or run `python3 -m http.server 8000 --directory dist` and visit `http://localhost:8000`.

## Deployment to the owner's GitHub repository

1. Create a public repository named `maeinrahmann.github.io` on the authorized account `maeinrahmann`, initialized with a README.
2. Commit the source files from this package to its `main` branch (do not commit `dist/`).
3. In the repository, go to **Settings → Pages → Build and deployment → Source → GitHub Actions**.
4. Go to **Actions → Build and deploy portfolio → Run workflow** if a deployment did not start automatically.
5. Check that every workflow job succeeded and open the resulting GitHub Pages address. Expected address: `https://maeinrahmann.github.io/`. Do not treat it as live until the deployment succeeds.

Do not copy these source files to the separate GitHub profile README repository.

## Content review

The first build preserves the professional facts, education, email, LinkedIn and supplied portrait from V4. It adds the confirmed public GitHub profile link and omits the potentially stale 1.5+ years-of-service claim while preserving the present role. The owner confirmed the V5 profile for public publication and confirmed the current BBA enrollment. Future content updates should still be reviewed in the private editor before publishing.

The contact/request-a-call actions launch the visitor's email client; no automatic booking or message delivery is claimed.

## Roadmap and pending setup

- Stage 1: content approved; source repository authorized; enable Pages and verify production on desktop and mobile.
- Stage 2: add a Vercel-hosted owner-only Portfolio Studio in the same repository. Use server-side GitHub OAuth with state and PKCE, numeric owner allowlist (confirmed GitHub owner ID: 178643448), protected sessions, CSRF defense, scoped publishing and stale-revision checks. Never store tokens, private drafts or secrets in this public repository. Configure OAuth and Vercel through the owner's accounts and test before setting `site.adminUrl`.
- Stage 3: verify search indexing and connect optional Google Search Console only after authorization.

The public site remains independent of the future Vercel dashboard.
