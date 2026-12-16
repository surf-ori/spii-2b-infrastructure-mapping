# SPII 2B: Tool for: Mapping of Infrastructures & Infrastructure development projects

Feedback and issue tracker for SPII deliverable 2B, Mapping of Infrastructures & Infrastructure development projects, part of the [SPII overview](https://surf-ori.github.io/spii-overview/).

[`data/`](https://github.com/surf-ori/spii-2b-infrastructure-mapping/tree/main/data) holds an
inventory of 112 Open Science infrastructure components and agreements in the Netherlands digital
research ecosystem — see
[`data/README.md`](https://github.com/surf-ori/spii-2b-infrastructure-mapping/blob/main/data/README.md)
for the columns and provenance. Source: Bey, T. (2026). *Open Science components in the
Netherlands digital research ecosystem* (Version 0.1) [Dataset]. Zenodo.
[doi.org/10.5281/zenodo.20509748](https://doi.org/10.5281/zenodo.20509748).

**[Open the tool](https://surf-ori.github.io/spii-2b-infrastructure-mapping/)**: describe an Open Science infrastructure, place it on the research landscape of [SPII 2A](https://surf-ori.github.io/spii-2a-landscape-researcher-journey/), and go on to the principles ([1B](https://surf-ori.github.io/spii-1b-principles-alignment-tool/)) and interoperability ([3B](https://surf-ori.github.io/spii-3b-toolbox-shared-tools/)). It is the SPII jacket of the [SURF EOSC Node service catalogue](https://github.com/surf-ori/eosc-services-catalog): one code and one set of descriptions, two jackets.

**The assessment journey.** Open a service and choose "Assess this infrastructure" (or save your own description): a bar under the top bar then takes it through Describe and Map (here), Principles ([1B](https://surf-ori.github.io/spii-1b-principles-alignment-tool/), with the Word report at any moment) and Interoperability ([3B](https://surf-ori.github.io/spii-3b-toolbox-shared-tools/)), in any order. It lives in your browser only. Each tool keeps its own overview of the other services. **Export** in the bar (or "Export the summary" in a service's detail) saves the joint summary, the description, place on the landscape, principles and interoperability together, as Word, PDF, JSON or Markdown; **Import** takes such a JSON file back, in any of the three tools, and each part goes to its tool.

Open an issue to propose a correction, flag a gap, or suggest an addition. See the [way of working](https://surf-ori.github.io/spii-overview/#way-of-working) for how a curator reviews issues and records the outcome (accepted, rejected, or already covered) directly on the issue.

The page uses the shared [SPII design system](https://surf-ori.github.io/spii-design-system/): the top bar with the menu to the other SPII sites and the theme choice, and the floating Feedback button.

## Two routes

The catalogue ([the site](https://surf-ori.github.io/spii-2b-infrastructure-mapping/)) is the route for researchers: find services along the stages of research. [`providers/`](https://surf-ori.github.io/spii-2b-infrastructure-mapping/providers/) is the route for infrastructure providers, in three steps, each with its GORC elements (from the design system's `spii-deliverables.json`). Since December 2026 the three steps are one app, [SPII's one app](https://surf-ori.github.io/spii-1b-principles-alignment-tool/#add) (1B's page, also at 3B's address): its Overview is the same catalogue, "+ Add infrastructure" these three steps, and each infrastructure opened there has them as its own tabs. This site's links for providers go there:

1. **Describe your infrastructure** (make it visible in EOSC), here in 2B: services & tools, ICT infrastructure (compute, storage, AAI), research objects.
2. **Align your infrastructure to POSI** (make it governed and sustainable), in [1B](https://surf-ori.github.io/spii-1b-principles-alignment-tool/): governance, engagement (researcher-centric), human capacity, rules of participation & access, sustainability.
3. **Assess your infrastructure to the interoperability guidelines** (make it frictionless), in [3B](https://surf-ori.github.io/spii-3b-toolbox-shared-tools/): interoperability and standards, about research objects, services & tools and ICT.

With an infrastructure on its way (the journey bar), the steps link to it and show what is done. `test/providers.mjs` checks the page.
