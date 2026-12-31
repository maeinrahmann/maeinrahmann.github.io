# Maein Rahman — Portfolio

Refined V4 portfolio for Mohammad Maein Rahman. This repository contains the public website and private Portfolio Studio. It is a static site with no runtime dependencies or backend requirement.

## Architecture

- `content/portfolio.json`: source of portfolio copy, profile, section order, entry visibility, social links and site settings.
- `site/render.mjs`: shared server-side HTML renderer; intended to power the future dashboard's isolated draft preview too.
- `site/styles.css` and `site/main.js`: responsive visual design and interactions.
- `assets/`: optimized, supplied portrait and avatar, plus a favicon.
- `site/build.mjs`: creates the public-only `dist/` folder, including SEO files.
- `.github/workflows/pages.yml`: builds and deploys `dist/` to GitHub Pages from `main`.
- `tests/`: renderer, visibility, escaping and URL checks.

The private Studio is implemented separately below. Until its production configuration is completed and the origin published, `/?edit` reports that Studio is not yet connected.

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
- Stage 2: owner-only Portfolio Studio implemented in the same repository; deploy and configure Vercel and OAuth. Use server-side GitHub OAuth with state and PKCE, numeric owner allowlist (confirmed GitHub owner ID: 178643448), protected sessions, CSRF defense, scoped publishing and stale-revision checks. Never store tokens, private drafts or secrets in this public repository. Configure OAuth and Vercel through the owner's accounts and test before setting `site.adminUrl`.
- Stage 3: verify search indexing and connect optional Google Search Console only after authorization.

The public site remains independent of the future Vercel dashboard.

## Portfolio Studio (Phase 2)

The private Vercel application lives in this same repository. It does not depend on a second database; GitHub remains the source of truth. The public GitHub Pages workflow still builds only `dist/`. Never deploy the public build as the Studio.

### Vercel deployment

1. In your own Vercel account, import `maeinrahmann/maeinrahmann.github.io` as a **new project** (e.g. `maein-portfolio-studio`).
2. Select **Other** / no framework and leave Root Directory at the repository root (the default). The committed `vercel.json` separates the private server entry point from the public GitHub Pages build and sets the build command and output directory. Use Node.js 22.
3. Deploy once and record the actual production HTTPS origin, for example `https://your-studio.vercel.app` (do not guess it). The page intentionally returns a configuration-required state until all secrets are set.
4. On GitHub, go to Settings → Developer settings → OAuth Apps → New OAuth App. Set its homepage to that origin and Authorization callback URL to that origin plus `/api/auth/callback/github`. Register the app, then generate a client secret.
5. In Vercel, open the project → Settings → Environment Variables. Set the following in **Production only** (and secure/sensitive wherever supported):

   | Name | Value |
   |---|---|
   | `AUTH_GITHUB_ID` | GitHub OAuth app client ID |
   | `AUTH_GITHUB_SECRET` | GitHub OAuth app client secret |
   | `AUTH_SECRET` | A unique cryptographically random value, at least 43 characters |
   | `APP_ORIGIN` | Exact production HTTPS origin, no trailing slash or path |

   Generate a local 32-byte secret using `openssl rand -hex 32` (or PowerShell: `[Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLower()`, with PowerShell 7). Copy it straight into Vercel. **Never send real credentials through chat, commit them, put them in public HTML, or include them in a screenshot.**
6. Redeploy production. Open the actual production URL and sign in with GitHub. The OAuth flow verifies the signed-in numeric owner ID and repository push permission. Only this owner can access the protected studio and APIs.
7. Review the existing portfolio draft and confirm the first **Publish Changes**. The server writes the actual configured Studio origin into the public content, enabling `/?edit` to redirect directly to the dashboard. Check the deployment status and verify the public website and owner-only sign-in. Do not claim login and publishing have been tested until a real authenticated production test succeeds.

### Editor and publishing

- Profile: name, brand, logo, portrait, role, headline, introduction, location, education, focus areas, CV, visibility. The large hero portrait has its own optional image override, alternative text, visibility, circular/rounded/square shape, 180–440px maximum size, vertical crop, left/right placement and text alignment. The old tiny avatar is retained in the data for compatibility but is not displayed in the new hero.
- Sections and Projects: editable headings, navigation labels and anchors, visibility, order, layout, description, tags, biography and entry title/date/text/image/links. Create, duplicate, remove and reorder sections and entries.
- Buttons and Navigation: editable button labels, destinations (custom URL, email, call, CV, first visible work section), style, inline [Lucide](https://lucide.dev/) SVG arrow direction/icons and visibility; header, hero, footer, navigation, brand and contact dock.
- Contact and Links: email, request-a-call text, contact copy, social links and footer display.
- Site Settings: title, description, favicon, sharing image and copyright. Canonical/Studio origin are fixed server-side deployment settings; editable content cannot inject arbitrary scripts or HTML.
- Drafts and Backup: local autosave, checkpoint, JSON import/export, clear/reload, staged assets, stale-version protection. Drafts are local to this browser and not committed until publication. Backups may contain unpublished data; store privately.
- Preview: desktop/mobile draft rendering using the same public-site renderer, sandboxed from session data. Preview changes are never pushed to GitHub.
- Uploads: optimize JPEG/PNG/WebP images locally; stage WebP or PDF uploads under unique public file paths; 1.2 MB individual and 1.8 MB total limits, up to eight staged files. File types and size are checked; uploaded PDFs are not malware scanned. Only upload your own intended public content. Removing an asset reference does not delete the committed file or remove its Git history. Removing unused staged assets does not delete public files.
- Publishing: confirm before making public, compare loaded revision against the latest branch head, validate fields/assets, then commit only content and referenced staged assets in one Git commit. The workflow publishes the public site. Deployment status separates the confirmed commit, workflow success and verified public HTML revision. If a request fails or times out, reload/review before retrying.
- Analytics: intentionally disconnected; no fake metrics or visitor tracking.

The OAuth application uses GitHub OAuth authorization-code flow with state and S256 PKCE, server-verified numeric owner identity, encrypted 4-hour HttpOnly secure session cookies, strict same-origin/CSRF checks, no caching and an explicit repository/branch/path allowlist. The OAuth `public_repo` scope is broader than this single repository; use a repository-scoped GitHub App if stricter grant-level isolation is required. The implementation only calls the specified repository. Sign-out clears the session cookie; revoke the OAuth app in GitHub if its authorization should be removed entirely.

### Tests

`npm test` runs renderer and security/HTTP-handler tests, including authorization gates, state/PKCE, rejected wrong-owner identity, session expiry, invalid origins and payloads, and stale-commit handling. `npm run build` builds the public site. `npm run build:studio` prepares the Vercel static output. Unit/integration tests use mocked GitHub requests; real Vercel deployment, OAuth and production publishing must be tested during setup.

## Search discoverability

The static build publishes a canonical homepage, robots.txt and sitemap.xml. The renderer emits ProfilePage/Person and WebSite structured data, social metadata and public profile links. Site Settings in Portfolio Studio exposes the full public name, alternate public names, current employer, title, description and optional Google Search Console verification token. Keep these values accurate and consistent with the visible biography and experience; remove or update employer details when employment changes. Private Studio responses and draft previews remain noindex.

To verify ownership in Google Search Console, add the URL-prefix property `https://maeinrahmann.github.io/`, choose HTML tag verification, copy only the token in the tag’s `content` attribute into Site Settings, publish, wait for Pages to deploy, then verify. Submit `sitemap.xml` and request indexing of the homepage via URL Inspection. Keep the verification token published after verification. Indexing and ranking are controlled by Google and are not guaranteed.
