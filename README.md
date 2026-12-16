# Product Workflow

A private workflow for taking product ideas from *choose the industry* to *grow*, one step and one gate at a time. It follows the New Product Playbook and runs entirely in your browser, so your ideas never leave your device.

**The output is a spreadsheet of your product ideas**, one row per idea. Each row shows the idea's status, its current step, which gates it has passed, its forks (motion, funding, public/private), its key answers and its scorecard results.

## How it works

1. **Landing page** (`index.html`): choose where your ideas are saved.
   - **A folder on this computer.** Recommended, and works in desktop Chrome and Edge. Each idea is saved as a JSON file in `ideas/`, and **`product-ideas.xlsx`** in the folder updates automatically as you work.
   - **This browser.** Works everywhere, including Firefox, iPhone and iPad. Ideas are saved in the browser's own storage (IndexedDB). Download the spreadsheet from *All ideas*, and use *Export all ideas* now and then as a backup.
2. **Workflow** (`questionnaire.html`):
   - **Overview:** name the idea, write your end state (Z) and the next problem (A → B), and see your forks and progress. You can also kill an idea here; the reason is recorded in the spreadsheet.
   - **Steps 1–10:** each step's prompts, ending with its gate checklist. A step's gate is passed when every item is ticked. You can move ahead early, but the app reminds you which gate is still open.
   - **Forks:** your go-to-market motion (chosen in Step 5) decides whether Steps 3, 4, 5, 7, 8 and 9 show Track A (sales-led) or Track B (marketing-led) advice. Product-led, partner-led and hybrid motions map onto those tracks with an extra note. Your funding choice in Step 4 shows the matching funding-track advice.
   - **Industry scorecard:** the appendix questions. Gate questions are pass/fail and the rest are scored 1–5, with totals.
   - **All ideas:** a table of every idea, plus the **Download spreadsheet (.xlsx)** button.

The spreadsheet has three sheets:
- **Product ideas:** one summary row per idea.
- **All answers:** every answer and ticked gate item, one row each.
- **Scorecard:** every scorecard rating.

It opens in Excel, Google Sheets, LibreOffice and Numbers.

## Changing the playbook

The steps, prompts, gates, track advice, scorecard and truisms all live in **`js/workflow.js`**. Edit the text freely. Keep each `id` unchanged once you have saved ideas, because the ids are how answers are stored. After any change, bump `VERSION` in `sw.js` (for example `pw-v4` → `pw-v5`) so returning visitors get the update.

## Privacy

- **No servers, accounts, tracking or outside files.** Everything, including the spreadsheet writer, is bundled in this repo.
- **The browser blocks sending.** Both pages carry a Content Security Policy (`connect-src 'none'` and others) that stops them from sending data anywhere. DNS prefetching is turned off as well.
- **Works offline.** A small service worker (`sw.js`) caches the app after your first visit. It only handles files from this same site.
- **Public repo, no personal data.** `.gitignore` keeps `ideas/`, `product-ideas*.xlsx` and backups out of git, as a safety net.
- **Watch where you save.** Keep your data folder **outside this repository**, and outside OneDrive or Dropbox if it should stay on this computer. The app warns you if the folder you pick is a git repository.

## Publishing on GitHub Pages

1. Commit and push this folder.
2. On GitHub, go to **Settings → Pages**, set *Source* to **Deploy from a branch**, choose `main` and `/ (root)`, then click **Save**.
3. The app is live at `https://<username>.github.io/<repository>/` a minute or two later.

To try it locally, run `python -m http.server` in this folder and open `http://localhost:8000`. Double-clicking `index.html` won't work, because browsers block this kind of app from local files.

## Files

```
index.html           landing page (storage setup)
questionnaire.html   the workflow
js/workflow.js       ← the playbook: steps, gates, tracks, scorecard (edit me)
js/questionnaire.js  workflow page: steps, gates, forks, scorecard, autosave
js/ideas.js          progress calculations + the product-ideas spreadsheet
js/xlsx.js, js/zip.js  in-browser .xlsx writer (no libraries)
js/landing.js        landing page
js/storage/          folder + browser storage
js/util.js, js/sw-register.js
css/app.css
sw.js                offline cache
manifest.webmanifest, icons/
```
