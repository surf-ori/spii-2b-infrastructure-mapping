# CLAUDE.md

Agent context for working on the `spii-2b-infrastructure-mapping` repository.

## What this repo is

The feedback and issue tracker for SPII deliverable 2B, Mapping of Infrastructures & Infrastructure development projects —
and, since 2026-09-23, also the home of an inventory dataset: `data/OpenScienceNL_components.xlsx`
(original) and `data/open-science-nl-components.csv` (converted), 112 Open Science infrastructure
components and agreements in the Netherlands digital research ecosystem, sourced from Bey, T.
(2026), *Open Science components in the Netherlands digital research ecosystem* (Version 0.1)
[Dataset], Zenodo, [doi.org/10.5281/zenodo.20509748](https://doi.org/10.5281/zenodo.20509748) —
see `data/README.md` for the columns and full provenance. It otherwise holds no application code:
its content is community feedback issues, this tracker's own configuration, and these context
files. The deliverable's broader content and status live in the reference-model source document
and on the [spii-overview](https://github.com/surf-ori/spii-overview) page, not here.

## Issue template

`.github/ISSUE_TEMPLATE/feedback.yml` collects name, organisation, role, and "representing
infrastructure" alongside the feedback itself, so the origin of each issue stays traceable. See
`AGENTS.md` for how to process incoming issues.

## Way of working

See the "Way of working" section on
[spii-overview](https://surf-ori.github.io/spii-overview/#way-of-working) for the full process: a
curator triages each issue and records the outcome (accepted, rejected, or already covered)
directly on the issue with a short rationale before closing it. Curators are not yet assigned for
this deliverable. Until one is, leave issues open for a human curator rather than closing them on
your own judgement.

## AI-generated content

If an agent drafts a closing comment or decision on an issue here, that comment is
public-interest text about a policy deliverable. Follow the `eu-ai-act-transparency-label-for-ai-generated-content` skill:
say plainly in the comment that it was drafted with AI assistance, mirroring the disclosure
already on the spii-overview page.

## The tool: the SPII jacket of the service catalogue (2026-12-15)

`index.html` is the tool: the app of the SURF EOSC Node service catalogue
([eosc-services-catalog](https://github.com/surf-ori/eosc-services-catalog), `app/catalogue.js`,
`app/catalogue.html`, `app/catalogue.css`) in an SPII jacket. One code, two jackets: the catalogue's own
`index.html` is the SURF jacket. This page only:
- loads the design systems (the SURF components, coloured with SPII tokens: see the mapping in its `<style>`;
  Oat and SPII share names such as `--accent`, so inside `#catalogue-app` Oat's meaning holds);
- has the 2B header with its own views (`data-view` links: Landscape, Describe your infrastructure);
- sets `window.CATALOGUE.texts` (the texts marked `data-text` in `app/catalogue.html`).

The SPII journey (`spii-journey.js` of the design system): the bar under the top bar takes one infrastructure (as a service) through Describe and Map (here), Principles (1B) and Interoperability (3B), in any order; every tool keeps its own saving (1B its Word report) and its own overview. "Assess this infrastructure" in a service's detail, or saving a description, starts it. The bar also has Export and Import of the joint summary (`spii-export.js` of the design system), the same in 1B and 3B. `test/journey.mjs` walks the whole journey, exports the summary in every format from each tool, imports it in a fresh browser and checks a hostile summary in Chromium, with the other sites served from checkouts next to this repository.

Change the app in the catalogue repository, not here. The data are one: descriptions, the issue form and its
review are the catalogue's, so a description added here is in both jackets. `.github/workflows/test.yml` runs
the catalogue's page test with hostile data in this jacket (`JACKET_DIR`); the catalogue's tests run it too.

## Conventions

- English throughout.
- Code here is the jacket only (`index.html`); the app lives in the catalogue repository.

## Look and navigation

`index.html` loads the [SPII design system](https://surf-ori.github.io/spii-design-system/) (`spii.css`, `spii-nav.js`): the shared top bar with the menu to the other SPII sites and the theme choice, the floating Feedback button (it opens `.github/ISSUE_TEMPLATE/feedback.yml` with the text in the `feedback` field), the favicon and this deliverable's hexagon and accent colour (`data-accent` on `<html>`). Colours follow light, dark and system through SPII's `light-dark()` tokens, onto which the jacket maps SURF's. The page needs the design systems and the catalogue's app online.
