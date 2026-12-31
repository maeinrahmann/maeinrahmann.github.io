# Portfolio

Technical scaffold for the owner's portfolio project. The portfolio is not yet deployed; the owner must approve its intended public content before the personalized data and images are committed.

## Structure

- `content/portfolio.json`: temporary non-personal placeholder content.
- `site/render.mjs`: shared static HTML renderer.
- `site/styles.css` and `site/main.js`: responsive styling and interactions.
- `site/build.mjs`: builds the public files into `dist/`.
- `tests/`: checks renderer behavior and safe rendering.

Use Node.js 22 or later:

```sh
npm test
npm run build
```

Open `dist/index.html` for local preview.

The personalized portfolio and GitHub Pages workflow will follow after content approval. No user credentials are stored here. The future administration dashboard will be separately secured with server-side authentication and remain independent of the public site.
