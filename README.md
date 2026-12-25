# Dawn Chorus

A quiet listening room for comparing the **same bird species** in Pacific and Atlantic Canada. Built as a static CoolCode tool at [coolcode.ca/dawnchorus/](https://coolcode.ca/dawnchorus/).

The arrows next to the bird picker step through the filtered species and wrap at each end. The Pacific and Atlantic buttons use the same players as the recording cards below. Switching coasts pauses the other player. Selecting another bird or recording leaves both paused until you press play again. Each button shows the XC number for its current recording. When a clip cannot play here, follow its source link or choose another clip.

<!-- coolcode:guide -->
In B.C. and Nova Scotia, Black-capped Chickadees and White-throated Sparrows show opposite long-term trends. Switch to 2014–2024 to see how many directions are still clear. Choose Find recordings to hear either species or compare recent sightings in Hotspot Ledger.
<!-- /coolcode:guide -->

A [Common Loon comparison](https://coolcode.ca/dawnchorus/?bird=Gavia+immer&both=0#comparison-heading) opens directly at the players. The link uses the published scientific name and optionally carries the two public hotspot keys `a` and `b` back to Hotspot Ledger. Local imports disable the link. Each build publishes a lightweight `data/species.json` index of scientific names with an audio URL and the source check time. Audio stays at xeno-canto and the original per-recording credits and terms apply.

## Which bird gained ground?

[Open the two coasts](https://coolcode.ca/dawnchorus/?turn=BC.NS.BCCH.WTSP&period=long#opposites). In 1970–2024 the survey estimated annual changes of −1.04% in B.C. and +2.46% in Nova Scotia for Black-capped Chickadee. White-throated Sparrow went the other way, +2.48% and −2.43%. Only the sparrow in B.C. has an interval clear of zero in the shorter comparison. **Find recordings** takes you back to the listening room for that species. The recordings are separate evidence.

For each pair of provinces or territories and two distinct species, we require four matching long-term periods, Medium or High survey reliability and 95% credible intervals with opposite signs across both rows and columns. This selects 40 interesting examples in the 2024 extract. It cannot tell you how often reversals occur in other species. Short-term estimates are displayed without this selection. No formal difference test is implied. In the linked CSV use the four rows for the species codes BCCH and WTSP in Species_ID_en, those two regions in region_en and the matching trend_period_en. Read trend_tendence and its 0.025 and 0.975 quantiles. Interval endpoints are included when checking whether zero is covered.

### Expand or customize

To add a bird follow the survey refresh below and maintain the recording roster separately. For a new region, update REGIONS in scripts/survey.py and regionCodes in web/crossings.mjs. After rebuilding the survey, choose a link from the pair selector, use its turn parameter as coastPair if changing the example, update the invitation, docs and tests, and run the development checks below. Keep previous editions available when publishing a new one.

## Birds over time

The independent [survey extract](data/survey-2024.json) contains 1,116 regional and national estimates for the 30 roster species. It covers Canada, ten provinces, Yukon and the Northwest Territories. A missing estimate supplies no evidence of absence. The survey has no Nunavut series here. Recordings are individual examples and recent eBird reports in Hotspot Ledger are checklist observations. Neither measures a long-term population change.

Each dot is the published annualized percent change in relative abundance over the selected dates. Bars show the 2.5th and 97.5th percentiles, the 95% Bayesian credible interval. If zero is included the direction is marked uncertain. ECCC's reliability label and contributing route count accompany each estimate. The three-generation period depends on the species. Comparing two estimates side by side is not a statistical test of a regional difference.

[BirdNET Analyzer CSV](https://birdnet-team.github.io/BirdNET-Analyzer/v3.0.0/usage/gui.html) import uses only Scientific name and Confidence. Names match the scientific roster after case and whitespace normalization. Unknown names and partial names require manual review. Detections are grouped by scientific name with the full range of scores from 0 to 1. A correction applies to that name only. These model scores are independent of survey uncertainty. Import supports comma, semicolon or tab separators, up to 5 MB, 50,000 rows, 128 columns and 1,000 names. Invalid rows are counted separately. The file, paths, coordinates and scores stay in the tab. Clear detections to discard the review. **Show recordings** clears the listening filters and places the selected public scientific name in the address for a published collection. No clip plays automatically.

### Survey source and refresh

Smith, A.C., Hudson, M-A., English, W.B., and Francis, C.M. (2026). [North American Breeding Bird Survey – Canadian Trends Website](https://wildlife-species.canada.ca/breeding-bird-survey-results), version 2024. Environment and Climate Change Canada, Gatineau, Quebec. We thank the skilled Canadian volunteer observers and the provincial and territorial coordinators. Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). [Source dataset and documentation](https://doi.org/10.18164/2422905c-2d82-4035-8217-252f62823a6e), retrieved 2026-12-21.

Run `python3 scripts/survey.py` to regenerate the fixed 2024 extract from ECCC or use `--csv /path/to/All_Toutes_Tendance_BBS_Trends_2024.csv --retrieved YYYY-MM-DD` for a saved original. The script stores the source URL and SHA-256, filters explicitly to Canadian geography and crosswalks exact ECCC English names to the scientific roster. It normalizes apostrophes and explicitly selects all forms of Northern Flicker, Yellow-rumped Warbler and Dark-eyed Junco. Ambiguous codes, duplicate estimates, missing national matches or invalid intervals halt the import. When adding a bird verify its taxonomy and ECCC species code and regenerate the extract. For a new edition, check the source schema, dates, citation and region coverage, then update the script, versioned references, text and tests. Survey data are independent of weekly xeno-canto collection.

## Coverage and interpretation

The weekly collector searches the 30 scientific names in [the shared roster](web/species.mjs) through xeno-canto API v3. The browser displays familiar Canadian names and also searches the original source names. To add a bird, append its scientific and common name to that JSON object inside the module, update the query count test and review the collection size and workflow duration. A push recollects if the saved species and province pairs differ from the configured scope.

For each species it requests `cnt:Canada grp:birds id?:no` and a quoted locality match for British Columbia, Nova Scotia, New Brunswick, Prince Edward Island or Newfoundland. Pacific means British Columbia, including inland locations. Atlantic combines the other four province queries. The Newfoundland locality match includes the wording “Newfoundland and Labrador” but can miss recordings labelled only “Labrador.” Free-text locality matching is imperfect; this is a documented sample, not a provincial boundary inventory. No coordinates or restricted-species records are published.

There are **150 first-page metadata queries per weekly refresh**, each with `per_page=100`. At most 15,000 metadata rows are considered; duplicates are removed by XC catalogue number. Every query retains received, retained and source-reported total counts, query text, truncation flag and SHA-256 of the response. If a query reports additional pages, the UI says so. There is a one-second pause between queries and at most three attempts for transient failures. The official v3 documentation says the previous strict rate limiter was lifted; the terms still discourage indiscriminate automated downloads. This collector does not download audio in bulk.

Only recordings identified by the source, with an explicit supported Creative Commons licence and matching Canadian locality are retained. Source-redacted records are skipped. Original source audio is requested only when the visitor uses the audio control (`preload="none"`). Playback pauses the other coast's player. If playback is blocked by the source or the recording disappears, a source link remains and an error message directs the visitor to it.

Quality is the source's A–E rating, with A highest. Quality, then recording date, orders choices; it is not a claim that a selected bird is representative. Shared species are grouped by scientific name, never common name alone. A filter can remove one coast's recordings; an empty match does not establish species absence. “Recorded month” uses the recording date, not upload or collection date. Please avoid playing calls near wild birds.

## Sources and reuse

Primary source documentation checked 2026-11-22:

- [API v3](https://xeno-canto.org/explore/api): endpoint, credentials, tagged queries, page sizes, source fields and restricted-species redactions.
- [Search tips](https://xeno-canto.org/help/search): locality text matching, quality, sound types and recording versus upload dates.
- [Terms of use](https://xeno-canto.org/about/terms): per-recording Creative Commons licences, attribution, permitted embedding and considerate server use.
- [Creative Commons BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): one common licence, not a blanket licence for every recording.

The official pages were fetched directly over HTTPS during implementation; the web search renderer's copy was blocked. No account or key was used for documentation requests. An unauthenticated v3 request returned HTTP 401, so **the authenticated workflow collects the inventory**.

Every recording links to its exact source and licence and credits the recordist and XC number. Audio streams unchanged from xeno-canto; no clips are cropped, remixed or relicensed. Source remarks retain any recordist description of their own edits. Noncommercial and no-derivatives conditions apply where specified. Follow the individual licence when reusing or adapting a recording. Software licence terms do not apply to source audio or source data.

## Collection, retention and deployment

Set the repository Actions secret **`XENO_CANTO_API_KEY`** to a verified xeno-canto account's API key. The [official documentation](https://xeno-canto.org/explore/api) recommends an app key for apps. Keys are read only from the collector environment, never printed, saved, or sent to the browser. Query provenance deliberately omits the credential. The public UI never asks for a key.

The `Browser tool · Check and publish` workflow runs on pushes to `main`, PRs, manual dispatch and **Mondays at 08:23 UTC** (`23 8 * * 1`). Pushes reuse a ready snapshot with matching query scope. Collection requires at least seven shared species before replacing the previous snapshot. If the first push has no secret, the explicit pending state may deploy and visitors can use local snapshot import. Manual and scheduled runs attempt a fresh collection and fail clearly when credentials are missing or invalid. PRs test and build offline. A manual workflow dispatch after adding the secret starts the first collection immediately.

Any authenticated request failure or invalid response fails the workflow before deployment and before replacing the last successful dataset. A partially collected run is not saved. Empty result sets across the entire scope also fail. The last good Pages deployment remains available, showing its source check date. Schedules in inactive public GitHub repositories can stop after 60 days; source freshness remains visible.

`data/current.json` is the normalized current view. `data/index.json` is a compact status, count, coverage and timestamp manifest for the CoolCode hub. `data/history.json` lists immutable compressed snapshots in `archive/YYYY-MM/`. A changed recording set creates a new snapshot with SHA-256 and added/removed counts; an unchanged successful check updates only the current check timestamp and query provenance. Absence on a later bounded page is not treated as a deletion from xeno-canto or ecological disappearance. Nothing is pruned automatically. CI commits validated snapshots only after model, build and browser checks pass.

Build output includes source data, archive links and `data/build.json` with the build time. The build does not fetch source data. Source capture, last check, recording, upload and build dates have distinct meanings in the interface.

## Local use, export and privacy

The browser supports a JSON snapshot exported from this app (schema 1, up to 64 MB and 15,000 records). It validates identities, coast/species scope and allowed HTTPS source/licence/audio hosts. Imports and filters stay in the tab; no local storage is used. Use **Return to published collection** to restore the bundled view. Gzip archives can be decompressed and opened as JSON. CSV exports include every filtered recording, including single-coast recordings even while the species navigator is showing only shared species; spreadsheet formula-like strings are escaped.

Playing audio contacts xeno-canto. Opening links contacts the chosen source or Creative Commons. A CoolCode counter records aggregate page opens without filters or imported files. API credentials are never available to page JavaScript.

## Development and checks

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Use `python3 scripts/collect.py` with the API key already present in the environment for an explicit refresh, or `--if-missing` to refresh only a pending state. No production dependencies are needed. CI installs the test-only Playwright requirement and exercises project-subpath loading, source selection, paired/unpaired filters, quality and recording-date behaviour, local imports, hostile source strings, exports, reset and the mobile layout. Test fixtures are labelled and never appear in published datasets. `dist/` and browser screenshots are not committed.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/dawnchorus/actions) with the [published freshness data](https://coolcode.ca/dawnchorus/data/index.json).
<!-- /schedule-reliability -->
