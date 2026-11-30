# Disclosures

AI-assisted development is welcome. This document exists so reviewers can
confirm that your tool's code, models, services, and dependencies are compatible
with the challenge's open-source and downstream-use requirements. Disclose
material use; incidental use of a general coding assistant is lower risk but
should still be noted if its terms affect your submission.

# AI-Assisted Code Generation

| Tool | Used for |
| ---- | -------- |
| Claude Code | Restructuring the model so each county's rules and assumptions live in a config file (`src/core/`, `src/localities/`) instead of the calculation code; porting the team's later model changes from `@uhero/feasim` 0.2.1; writing the tests that check the config against the original model (`test/honolulu-config.test.ts`, `test/schedule.test.ts`, `test/zoning.test.ts`, `test/parking.test.ts`, `test/fees.test.ts`, `test/market.test.ts`, `test/locality.test.ts`); drafting documentation |
| Claude (Anthropic) | The probability-of-development analysis in `pdev/`: assembling the data, writing the Python research scripts, fitting and testing the curves, and drafting its documentation, under Patrick Spence's direction and review. Every number in `pdev/pdev_params.json` traces to a script in `pdev/code` and a dataset in `pdev/DATA_SOURCES.md` |

# Pretrained Models, Weights, and Embeddings

[List any pretrained models, model weights, embeddings, or model libraries your
tool incorporates or requires. For each, give the name, source, and the license
or terms that govern it. Flag any noncommercial, field-of-use, or
acceptable-use restrictions.]

| Model / asset | Source | License / terms | Restrictions |
| ------------- | ------ | --------------- | ------------ |
| [name] | [URL] | [license] | [none / noncommercial / etc.] |

# External APIs and Hosted Services

[List any API or hosted service your tool needs to function. Note whether there
is a free tier, whether access could lapse, and any terms limiting commercial,
government, or downstream use. Reviewers prioritize tools whose data and services
remain freely available to end users.]

# Dependency Licenses

[Confirm that your runtime dependencies are permissively licensed and compatible with closed-source downstream integration. Copyleft (GPL, AGPL, LGPL, MPL, EUPL), source-available-but-not-open-source, noncommercial, or unknown-license dependencies must be flagged here and resolved. Your SBOM (exported from GitHub's dependency graph) is the source of truth; summarize any exceptions.]

| Dependency | License | Runtime or dev-only | Notes |
| ---------- | ------- | ------------------- | ----- |
| Next.js 16.4.5, React 19.3.0, Leaflet 1.9.4, Tailwind CSS 3.4.19 and the rest of the npm tree | MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0, CC0-1.0, Python-2.0, CC-BY-4.0 | Runtime and dev | ok: permissive |
| `sharp` 0.35.5 | Apache-2.0 | Runtime, optional | ok |
| `@img/sharp-libvips-*` 1.3.4, and the libvips binaries bundled in `@img/sharp-win32-*` and `@img/sharp-wasm32` 0.35.5 | LGPL-3.0-or-later | Runtime, optional | Flagged, resolved; see below |
| `lightningcss` 1.33.0 and its platform binaries | MPL-2.0 | Dev only | Flagged, resolved; see below |
| `axe-core` 4.14.0 | MPL-2.0 | Dev only | Flagged, resolved; see below |
| `feasim-challenge` (repo root) and `feasim-web` (`web/`) | No `license` field in `package.json`; covered by the repository's Apache-2.0 [LICENSE](../LICENSE) | Runtime | ok: this repository's own packages, which the SBOM may list as unknown |
| [Rubik](https://fonts.google.com/specimen/Rubik) (the tool's font) | SIL Open Font License 1.1 | Runtime | ok: OSI-approved and can be bundled. `next/font` downloads it from Google Fonts when the tool is built and serves it with the tool, so it isn't in the repository and browsers don't call Google |
| Python data scripts (`scripts/requirements.txt`): pandas, geopandas, shapely, numpy | BSD-3-Clause | Data build only | ok: permissive |
| pyogrio, pyproj, GDAL (`libgdal-core`) | MIT | Data build only | ok: permissive |

The license scan read every package in `package-lock.json` (Nov. 10, 2026). Only the packages flagged above aren't permissive:

- **libvips (LGPL-3.0-or-later).** `sharp` is an optional dependency of Next.js, which uses it only to optimize images served through `next/image`. The tool doesn't use `next/image`, so it never loads sharp. When sharp is installed, libvips is a separate, unmodified prebuilt library that sharp links dynamically, which the LGPL permits in closed-source software as long as the library can be replaced. No LGPL code is copied into this repository or into the built pages.
- **lightningcss (MPL-2.0).** A CSS tool that Vite, under the test runner Vitest, can use. It is a dev dependency only, used to run tests, and isn't part of the built tool.
- **axe-core (MPL-2.0).** The accessibility rules behind `eslint-plugin-jsx-a11y`, which `eslint-config-next` uses for linting. It is a dev dependency only and isn't part of the built tool.

The MPL-2.0 is a file-level copyleft: it would apply only to changes made to those packages' own files, and none have been changed.

# Generated or Copied Code

[Note any code copied or adapted from external sources, and the license it came under. Ensure attribution requirements (e.g., an entry in NOTICE) are met.]

## Important Notice (WIP) 
Note: imported unchanged in commit `b29c53c` this is from @uhero/policy-simulator which is OSI compliant.

Model changes made later by a team member (Sakura Takahashi) during the Coding Period, first in UHERO's package and released as `@uhero/feasim` 0.2.1, were ported into this repository: commits `059c4ef`, `69b85fa`, `91255fe`, `01544aa` and `27716f3` of UHERO/policy-simulator-package (Bill 7 grant sizing and prevailing wages, RLV detail, rent escalation, one permitting and construction time for every zone). The package's other changes after `6e75844` (renaming, publishing, release automation and version bumps, by non-team UHERO staff) were not ported.

Her later changes, released in `@uhero/feasim` 0.3.0 and on the package's `minor-fixes` branch, were ported the same way:
- **Code:** commits `46046a0` (no Bill 7 height cap), `9c153ee` (parking and unit mix defaults), `a1c3f57` (built height and floors), `ef4aa9f` (Bill 7 built to its unit caps), `5f7f1a3` (no Bill 7 height step-backs), `43ecb49` (HHFDC 2026 income limits and sale prices), `e7bc18c` (conveyance tax) and `c1e767b` (comments).
- **Documentation:** the package's `docs/` folder, at `minor-fixes`, is in `docs/model/`, without its developer guide.
- **Adapted, not copied:** Honolulu's income limits are in its county config, and the conveyance tax schedule is in the state config. The neighbor-island counties' current-zoning runs keep their own parking minimums.
- **Checked:** Honolulu's results match the package's snapshot tests at `minor-fixes`, at the package's $130 land cost (Honolulu's own default is now $170).

Her changes after that, released in `@uhero/feasim` 0.5.0 (`main`) and on the package's `business-districts` branch (at `7314cba`, not yet merged there), were ported the same way:
- **Code, from `main`:** commits `7493e23` (parking defaults), `e045c30` (IRR solver), `aae7764` (exit cap spread), `17e7bdc` (rents age with the building) and `2fb484e` (open-space bonus toggle).
- **Code, from `business-districts`:** commits `bbf49e1` (ground-floor retail in B-1 and B-2), `f2fd0e6` (loading and bicycle parking sized for the units built; 8-year fallback hold), `3d36e15` (business district rules), `5216c3c` (no housing on IPD-T industrial lots that can't be approved), `9502d00` (PD-T: 10-unit cap on every IMX-1 lot, and no State urban check for minor and major permits), `05bf135` (nonresidential space required with housing in B-1 and B-2, ROH § 21-5.50-1(c)), `49672cb` (BMX-4's 350 ft rule in TOD), `6724020` (joint-use parking only for required stalls; no housing on industrial lots outside the TOD districts) and `7314cba` (market rents age 0.5 points a year instead of 1, from Bokhari & Geltner's land-scarce coastal metros).
- **Documentation and tests:** the package's `docs/` pages and their snapshot tests at `7314cba`.
- **Adapted, not copied:** the business district rules are in Honolulu's zoning config, and the hold-period changes use each county's own rent growth.
- **Not ported:** the refactors that merged the pathways into a shared pipeline (`97ad9dc`, `edd8544`, `433334a`), and the dev-flip and first IRR test blocks (`e5004d2`), by a UHERO staff member who is not on the team. One test case from that commit, "flip at completion (0-year hold)", is kept so the snapshots match.
- **Checked:** every parcel in the Honolulu map files, in every pathway, gives the same result as the package at `7314cba`, at $130 land, at the defaults and (on one parcel in four) with seven sets of lever changes. The package's snapshots pass unchanged.
