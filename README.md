# drkharal.github.io

Research showcase and Progressive Web App (PWA) for **Anish Kharal, B. Optom., Ph.D.** (University of Houston) — Visual Neuroscience, Ocular Imaging, and Glaucoma.

Built with **Jekyll** and **Google Material Design 3**, accented with Nepal-flag colors (`#003893`, `#DC143C`) and subtle Palpali Dhaka woven card borders.

## Pages
- `/` — Research overview, interactive **AK** eye logo (right-to-left sideways blink on hover), interactive ocular visualizer, **Eye & ONH Lab**, 4 latest publications, biography & timeline.
- `/publications.html` — Full searchable, filterable publication archive grouped by year.
- `/offline.html` — Offline interactive eye vision test (**Tumbling-E** acuity chart, **Amsler grid**, and 3-plate **Ishihara-style color quiz**).

## Daily Google Scholar Sync
- `.github/workflows/update-scholar.yml` runs `scripts/fetch_scholar.py` daily at `06:00 UTC` (and via manual `workflow_dispatch`).
- Writes both `_data/publications.json` (Jekyll build-time data) and `data/publications.json` (client-side & offline feed).

## Local Development
```bash
bundle install
bundle exec jekyll serve
```
