# 0017: Assess open-source readiness

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Git identity](0016-move-local-repository.md), [setup](../../README.md)

Assess what publishing the current Git branch would expose and what needs attention before release.

## Remaining

- [x] Check reachable history, Git identity, tracked files and local exclusions.
- [x] Check for secrets, private data and private dependencies in the release snapshot.
- [x] Review licensing, bundled assets and release guidance; report the findings.

## Scratchpad

- GPT-6.3 Astra Fast: Found a single commit on `main` (`9707b52`), no other refs or remotes, and an untracked local move record. The assessment concerns a normal push of `main`.
- GPT-6.3 Astra Fast: A fresh, non-local Git transport clone contained 147 files and neither amended-away commit object. Both identities use `majmoo-dev` with the same brand email. No ignored files tracked. The first template check omitted digits in placeholder names; corrected it for S3, confirming seven placeholder fields.
- GPT-6.3 Astra Fast: Compared committed content to the seven private local values and checked for previous identity, credentials and contact information. Gitleaks 8.30.1 reported two matches: a placeholder (`.env.example:14`) and sample event key (`README.md:300`). No actual secrets identified. Checked the four PNGs and their metadata; examples are documented as fictional.
- GPT-6.3 Astra Fast: All resolved package URLs use the public npm registry. Lockfile audit: nine moderate findings including five in the production dependency tree, zero high or critical. The production reports trace to `css-what` via Astro's SVG tooling.
- GPT-6.3 Astra Fast: Verified the two Manrope OFL copies and the three UI sources against shadcn's base-nova registry and upstream MIT terms. Only the font licenses are tracked. Recommend a project license, explicit brand scope and the shadcn notice before release. A normal push also shares the brand commit email and internal project records. No release or dependency changes made.
