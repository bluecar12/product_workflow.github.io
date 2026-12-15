# Product Workflow

A private, local-first app for linked documents. Data you enter in one document flows automatically into every document linked to it. Rendering and export to Markdown, Word (.docx), PDF, HTML or JSON all happen in your browser.

- **No server and no cloud.** The app is plain static files. Your documents never leave your computer.
- **No external requests.** It uses no CDNs, web fonts or analytics, and has no dependencies. A strict Content Security Policy (`connect-src 'none'`) stops the page from opening any network connection at all.
- **Works offline.** A small service worker caches the app after your first visit.
- **Plain files.** Each document is a readable JSON file in a folder you choose.

## Using it

1. Open the site and pick where to keep your data:
   - **A folder on this computer.** This is recommended and works in desktop Chrome, Edge, Opera and other Chromium browsers. It uses the File System Access API.
   - **Browser storage.** This uses IndexedDB and works in every modern browser, including Firefox and iOS/iPadOS Safari. Use **Export backup** regularly, because clearing site data deletes it.
2. Create documents from the sidebar, or add a **linked starter set**:
   - **Product idea evaluation:** Idea brief → 5–7 day pressure test → validation (landing page, ads, signups) → first customers and signals (on track, PMF, kill signal) → pricing (cost + markup, open-source AI savings) → go/no-go decision. Thresholds such as "5 days", "$50/day for 72 h", "10 customers", "100 retained after 3 months" and "+20%" are editable fields, and the verdicts recalculate as you fill things in.
   - **Client → Engagement → Invoice:** a simple business example.
3. Export from the preview pane with **Markdown**, **Word**, **PDF** (print dialog → *Save as PDF*), **HTML** or **JSON**. In folder mode, **Save to output/** writes rendered Markdown next to your data.

### Linking documents

| Concept | Example |
|---|---|
| **Link** another document under an alias | `client` → *Client profile* |
| **Manual** field | you type the value |
| **Linked** field | copies `client.legal_name` and stays in sync |
| **Formula** field | `round(rate * hours * (1 + tax_rate / 100), 2)` |
| Chained links | `{{engagement.client.legal_name}}` |
| Template variables | `{{field}}`, `{{alias.field}}`, `{{today}}`, `{{doc.title}}` |
| Filters | `upper` `lower` `title` `trim` `date` `number:2` `money` `currency:"EUR"` `percent` `yesno:"Pass|Fail"` `default:"—"` |
| Conditions | `{{#if field}}…{{else}}…{{/if}}`, `{{#unless field}}…{{/unless}}` |

Formula functions are `round`, `floor`, `ceil`, `abs`, `min`, `max`, `sum`, `if(test, a, b)`, `and`, `or` and `not`. Comparisons (`>=`, `<`, `==`, `!=`) return 1 or 0. Fields are evaluated top to bottom. Circular links are detected and flagged. If you rename a field key or link alias, every template and formula that uses it is updated.

### Folder layout (folder mode)

```
your-folder/
├── workspace.json        format marker (no personal data)
├── documents/
│   └── doc-xxxxxxxxxxxx.json   one file per document
└── output/
    └── invoice.md        rendered output (when you save or export)
```

Backups (**Export backup** / **Import backup**) are a single JSON file and work in both storage modes. They are also how you move data between browsers or between folder mode and browser storage.

## Deploying to GitHub Pages

1. Push this folder to a GitHub repository.
2. On GitHub, open **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, select your default branch and the `/ (root)` folder, then save.
3. The site appears at `https://<your-username>.github.io/<repository-name>/` after a minute or so. All paths are relative, so the app also works from the root of a `<username>.github.io` repository.

No build step is needed. `.nojekyll` tells GitHub Pages to serve the files as-is.

### Updating

When you change any file, bump `VERSION` in `sw.js` (for example `pw-v2` → `pw-v3`). Returning visitors then get the new files instead of the cached ones. If you add a new file, also add it to the `ASSETS` list in `sw.js`.

## Privacy and security notes

### Where your data could still leave your computer

The app never sends your data anywhere, and the browser enforces that. A few things outside the app can still move it:

1. **Your data folder inside this repo.** If you pushed it, your documents would become public. Keep your data folder **outside** this repository. As a safety net, `.gitignore` excludes `documents/`, `output/`, `workspace.json` and backup files, and the app warns you if the folder you pick is a git repository or this app's own folder. Browsers only let the app see inside the folder you pick, so it can't detect a subfolder of a repository.
2. **Cloud-synced folders.** OneDrive, Dropbox, Google Drive and iCloud upload whatever is in their folders. Windows often syncs *Documents* to OneDrive, so pick an unsynced folder if the data must stay on this computer.
3. **Links in documents.** Links never open silently. Clicking one shows the full address first, because a template can put field values into a URL. DNS prefetching is also turned off, so the browser doesn't look up linked domains ahead of time.
4. **Visiting the site.** GitHub Pages sees normal web-server details (your IP address and which app files load), as with any website. Your documents are never part of those requests.
5. **Browser extensions** that can read web pages can see anything on screen, as on any site.

### Technical details

- **Public repo, generic code.** The repository contains no personal data, sample records or keys. Starter templates hold empty values and only generic decision thresholds.
- **CSP in `index.html`:**
  `default-src 'self'; connect-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; worker-src 'self'; manifest-src 'self'`.
  This is the required policy plus a few extra deny rules. GitHub Pages cannot send custom headers, so `frame-ancestors` (which only works as a header) is not set.
- **No `eval`.** Formulas use a small hand-written parser, and preview HTML is built from escaped text.
- **Links in documents.** Only `http(s):` and `mailto:` links are rendered as links, and clicking one asks for confirmation (showing the full address) before anything opens. Exported HTML/Word files contain normal links.
- **The service worker** only caches and serves files from this same site.

## Browser support

| Feature | Chromium (desktop) | Firefox | Safari (macOS/iOS) |
|---|---|---|---|
| Folder storage | ✔ | – (uses browser storage) | – (uses browser storage) |
| Browser storage + backup | ✔ | ✔ | ✔ |
| Offline | ✔ | ✔ | ✔ |
| Word / Markdown / HTML / JSON export | ✔ | ✔ | ✔ |
| PDF (via print) | ✔ | ✔ | ✔ |

## Project structure

```
index.html              app shell + CSP
sw.js                   offline cache
manifest.webmanifest    installable app metadata
css/app.css
icons/
js/app.js               UI
js/util.js
js/starter.js           starter document sets (no personal data)
js/engine/model.js      document schema, validation, link resolution
js/engine/template.js   {{ }} template engine + filters
js/engine/formula.js    safe formula evaluator
js/render/markdown.js   Markdown parser
js/render/html.js       preview / HTML export
js/render/docx.js       .docx writer
js/render/zip.js        ZIP writer (used by .docx and "Download all")
js/storage/idb.js       IndexedDB helper
js/storage/stores.js    folder + browser storage adapters
```

## License

Add a license of your choice (for example MIT) before sharing.
