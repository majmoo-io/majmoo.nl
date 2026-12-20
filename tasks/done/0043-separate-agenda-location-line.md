# 0043: Separate speakers and location in agenda rows

Created by: GPT-6.2 Sol Fast
Date: 2026-12-20
Context: [Event row](../../src/components/EventRow.astro), [Organiser display](../done/0038-show-organisers-in-agenda.md)

Put the organiser and location together on their own line below the speakers. Omit empty lines and keep the existing organiser visibility rules.

## Remaining

- [x] Update the shared row and verify layout and behaviour at desktop and mobile widths.
- [x] Release the change and verify the live agenda.

## Scratchpad

- GPT-6.2 Sol Fast: The row currently puts all names and the city in one paragraph separated by a slash. Long rows wrap the location away from its organiser.
- GPT-6.2 Sol Fast: Reproduced the single paragraph on the live agenda. Split the shared component into separate paragraphs and updated the existing organiser browser test to cover the new structure in both opt-in states. Type checking, build and 110 unit tests passed. Chromium rendered the updated component with both metadata lines, absent speakers and absent location, without overflow at 320, 390, 900, 1024 and 1440 px. The local database-backed run was blocked by the unavailable Docker daemon.
- GPT-6.2 Sol Fast: Pushed `ab440f5` to `main`; the [Docker release](https://github.com/majmoo-io/majmoo.nl/actions/runs/50656825937) runs the full browser suite before publishing. Verified the signed production baseline.
- GPT-6.3 Astra Fast: Docker Desktop restart timed out waiting for its own processes to stop. Used the CI run for the database-backed checks. The production baseline remained unchanged.
- GPT-6.3 Astra Fast: CI passed 110 unit and 87 browser tests. Both platform revisions and the registry index matched CI. The single-image manifest change passed server-side dry run. Signing failed twice and no deployment commit was written. Held the layout for the preview release.
- GPT-6.3 Astra Fast: Included the layout in the [preview release](https://github.com/majmoo-io/majmoo.nl/actions/runs/50661969217) at `1c193d3`. All 91 browser tests now pass against the standalone app with temporary local services. Check the Amsterdam listing at 320, 390 and 1440 px once Flux applies the signed image change.
- GPT-6.3 Astra Fast: The user revised the preview details before rollout. The [replacement release](https://github.com/majmoo-io/majmoo.nl/actions/runs/50663078166) at `cea758a` passed all 92 browser tests and both container checks. Updated the pending deployment pin to this release.
- GPT-6.3 Astra Fast: Flux verified and applied the signed deployment for the tested `cea758a` image. Verified the live [agenda](https://majmoo.nl/) in Chromium with JavaScript off at 320, 390 and 1440 px. Both speakers appear above “Moskee Arrabitha Al-Islamia - Amsterdam” in separate paragraphs, without overlap or horizontal overflow.
