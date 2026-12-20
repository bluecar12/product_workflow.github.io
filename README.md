# Product Evaluation Tool

**Live at [productevaltool.com](https://productevaltool.com)**

A private workflow for **finding** new problems worth solving and **evaluating** product ideas, one step at a time. It follows the New Product Playbook and runs entirely in your browser, so your ideas never leave your device.

**The output is a spreadsheet of your product ideas**, one row per idea. Each row shows the idea's status, its current step, which gates it has passed, its forks (sales model, funding, public/private), its key answers and its scorecard results.

## How it works

1. **Landing page** (`index.html`): choose where your ideas are saved.
   - **A folder on this computer.** Recommended, and works in desktop Chrome and Edge. Each idea is saved as a JSON file in `ideas/` and each backlog problem in `problems/`, and **`product-ideas.xlsx`** in the folder updates automatically as you work.
   - **This browser.** Works everywhere, including Firefox, iPhone and iPad. Ideas are saved in the browser's own storage (IndexedDB). Download the spreadsheet from *Export to spreadsheet*, and use *Export everything* now and then as a backup.
2. **Workflow** (`questionnaire.html`), with two ways in: *Find a new problem* or *Evaluate a problem I have*.
   - **Problem backlog (Find problems):** capture problems as you notice them: who had it, what they were trying to do, their workaround, and where it came from. Includes "Tips on finding problems to work on" (day-to-day frustrations, communities you know from the inside, niche passions, gaps in a growing industry). Let problems age: a monthly review rates how often each happens and how painful it is, whether others raise it unprompted, and whether anyone already pays to solve it. Problems are sorted by that *signal* (2–12) and flagged when a review is due (every 30 days). **Evaluate this →** turns a problem into a new idea with the problem already filled in. Archive the ones that fade.
   - **Overview:** name the idea, read how to use the playbook (short tips in two groups: *come up with problems* and *come up with solutions to problems*), write your end state (Z) and the next problem (A → B), and see your forks and progress. You can also kill an idea here; the reason is recorded in the spreadsheet.
   - **Steps 1–10 (Find solutions):** Step 1 is *Choose the problem*; Step 2 is *Check the industry* (the problem decides the industry, so this step checks it's worth years of your life, with growth as the key filter). each step's prompts, ending with its gate checklist (passed when every item is ticked). It's fine to move back and forth between the early steps. **Step 6, the conviction check, is the big gate**: it also checks off Steps 1–5 automatically (it can only pass once their gates are passed). Until it's passed, Steps 7–10 are greyed out and show a reminder, because those steps spend money on validating and building. Discovery interviews and asking for commitments live in Step 7 (Validate before you build). Step 2 opens with *What industry or sector are you selling into?*, with a jump link to the 10-day learning sprint if your answer is vague.
   - **Forks:** your sales model (chosen at the top of Step 3) decides whether Steps 4, 5, 7, 8 and 9 show Track A (sales-led) or Track B (marketing-led) advice. Each sales model shows its track: sales-led and partner-led follow Track A, marketing-led and product-led follow Track B, and hybrid shows both. Your funding choice in Step 4 shows the matching funding-track advice.
   - **Product Idea Quick Scorecard (appendix):** a quick and dirty analysis of an idea, with its questions grouped in the same order as Steps 1–7. Yes/no questions are Pass or Fail; the rest are rated 1–5, with what 1 and 5 mean shown for each. Totals and per-category averages are shown at the top.
   - **Reading list (appendix):** books organized by category (understand your customer, positioning and offer, marketing foundations, channels and traction, copywriting, building in public, sales-led selling, systems and AI automation), each tied to the steps and tracks where it helps most. "Start here" marks the core five. Read status is remembered in your browser.
   - **Export to spreadsheet:** a table of every idea, plus the **Download spreadsheet (.xlsx)** button.

The spreadsheet has four sheets:
- **Product ideas:** one summary row per idea.
- **All answers:** every answer and ticked gate item, one row each.
- **Quick scorecard:** every quick scorecard answer.
- **Problem backlog:** every problem you've captured, its signal, review status and which idea it became.

It opens in Excel, Google Sheets, LibreOffice and Numbers.

## Changing the playbook

The steps, prompts, gates, track advice, quick scorecard and truisms all live in **`js/workflow.js`**. Edit the text freely. Keep each `id` unchanged once you have saved ideas, because the ids are how answers are stored. After any change, bump `VERSION` in `sw.js` (for example `pw-v84` → `pw-v85`) so returning visitors get the update.

## Privacy

- **No servers, accounts, tracking or outside files.** Everything, including the spreadsheet writer, is bundled in this repo.
- **The browser blocks sending.** Both pages carry a Content Security Policy (`connect-src 'none'` and others) that stops them from sending data anywhere. DNS prefetching is turned off as well.
- **Works offline.** A small service worker (`sw.js`) caches the app after your first visit. It only handles files from this same site.
- **Public repo, no personal data.** `.gitignore` keeps `ideas/`, `product-ideas*.xlsx` and backups out of git, as a safety net.
- **Watch where you save.** Keep your data folder **outside this repository**, and outside OneDrive or Dropbox if it should stay on this computer. The app warns you if the folder you pick is a git repository.

## Publishing on GitHub Pages

The site is served from this repository at **https://productevaltool.com**.

1. Commit and push this folder.
2. On GitHub, go to **Settings → Pages**. Set *Source* to **Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
3. Under **Custom domain**, enter `productevaltool.com` and save. The `CNAME` file in this repo holds the same domain; keep it, or GitHub Pages may drop the custom domain on the next push.
4. At your domain registrar, point the domain at GitHub Pages using the DNS records listed in GitHub's "Managing a custom domain for your GitHub Pages site" guide. When the DNS check passes, tick **Enforce HTTPS**.

The repository must be public on the free GitHub plan. No build step is needed; `.nojekyll` makes GitHub serve the files as they are. All paths are relative, so the site works on the custom domain and on its `github.io` address.

## Working on it locally

Double-click **`serve-local.bat`** (needs Python). It starts a private server on `http://localhost:8000` and opens the app. Edit any file, save, and refresh the page to see the change. Close the window to stop the server.

- On `localhost` the offline cache is switched off, so a normal refresh always shows your latest edits. The live GitHub Pages site still caches for offline use.
- `localhost` is a separate site as far as the browser is concerned. Browser-storage ideas you saved on the GitHub Pages site won't show up there, and vice versa. Folder mode works the same on both; just pick the same folder.
- Without the script: run `python -m http.server 8000 --bind 127.0.0.1` in this folder. Double-clicking `index.html` won't work, because browsers block this kind of app from local files.

## Files

```
index.html           landing page (storage setup)
questionnaire.html   the workflow
js/workflow.js       ← the playbook: steps, gates, tracks, quick scorecard (edit me)
js/questionnaire.js  workflow page: steps, gates, forks, scorecard, autosave
js/backlog.js        problem backlog page (find)
js/reading.js        appendix reading list (edit me)
js/ideas.js          progress calculations + the product-ideas spreadsheet
js/xlsx.js, js/zip.js  in-browser .xlsx writer (no libraries)
js/landing.js        landing page
js/storage/          folder + browser storage
js/util.js, js/sw-register.js
css/app.css
sw.js                offline cache (off on localhost)
CNAME                custom domain for GitHub Pages (productevaltool.com)
serve-local.bat      start a local preview server (Windows)
manifest.webmanifest, icons/
```
