# Product Workflow

A private questionnaire to help you decide what to build. It runs entirely in your browser, so your answers never leave your device.

**Two pages:**

1. **Landing page** (`index.html`): choose where your answers are saved.
   - **A folder on this computer.** Recommended, and works in desktop Chrome and Edge. Answers are saved as plain files in an `explorations/` subfolder: one `.json` file per exploration plus a readable `.md` copy.
   - **This browser.** Works everywhere, including Firefox, iPhone and iPad. Answers are saved in the browser's own storage (IndexedDB). Use *Export all answers* now and then as a backup.
2. **Questionnaire** (`questionnaire.html`): answer the questions. Answers save automatically as you type. You can keep several explorations, switch between them, download one as Markdown or save it as a PDF.

## Changing the questions

All questions live in **`js/questions.js`**. Each question has a title, a short guidance text and one or more fields:

| Field type | What it shows |
|---|---|
| `long` | multi-line text box |
| `short` | one-line text box |
| `choice` | pick one option (`options: [...]`, optional `warnIf` + `warning`) |
| `scale` | 1–5 rating (`low` / `high` labels) |

To add a question, copy one of the existing blocks, give it a new `id` and edit the text. Then bump `VERSION` in `sw.js` (for example `pw-v3` → `pw-v4`) so returning visitors get the update.

## Privacy

- **No servers, accounts, tracking or outside files.** Everything is bundled in this repo.
- **The browser blocks sending.** Both pages carry a Content Security Policy (`connect-src 'none'` and others) that stops them from sending data anywhere. DNS prefetching is turned off as well.
- **Works offline.** A small service worker (`sw.js`) caches the app after your first visit. It only handles files from this same site.
- **Public repo, no personal data.** The code contains nothing personal. `.gitignore` keeps `explorations/` and downloaded answers or backups out of git, as a safety net.
- **Watch where you save.** Keep your answers folder **outside this repository** and outside OneDrive or Dropbox if they should stay on this computer. The app warns you if the folder you pick is a git repository.

## Publishing on GitHub Pages

1. Commit and push this folder.
2. On GitHub, go to **Settings → Pages**, set *Source* to **Deploy from a branch**, choose `main` and `/ (root)`, then click **Save**.
3. After a minute or two the app is live at `https://<username>.github.io/<repository>/`.

The repository must be public on the free GitHub plan. No build step is needed; `.nojekyll` makes GitHub serve the files as they are.

To try it on your own computer first, run `python -m http.server` in this folder and open `http://localhost:8000`. Opening `index.html` by double-clicking won't work, because browsers block this kind of app from local files.

## Files

```
index.html           landing page (storage setup)
questionnaire.html   the questionnaire
js/questions.js      ← the questions (edit me)
js/landing.js        landing page logic
js/questionnaire.js  questionnaire logic, autosave, export, backup
js/storage/          folder + browser storage
js/util.js, js/sw-register.js
css/app.css
sw.js                offline cache
manifest.webmanifest, icons/
```
