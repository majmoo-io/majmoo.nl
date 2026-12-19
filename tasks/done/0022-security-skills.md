# 0022: Install container security skills

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [OpenCode skills](https://opencode.ai/docs/skills/)

Set up existing skills for future image security work. Keep the [local audit](0021-container-security-review.md) paused during installation.

## Remaining

- [x] Identify relevant existing skills and confirm their scope and sources.
- [x] Check GitHub repository star counts for the requested shortlist.
- [x] Select the skill set and installation scope.
- [x] Install the selected skills and verify their files without running checks on project artifacts.

## Scratchpad

- GPT-6.3 Astra Fast: Checked OpenCode discovery locations and upstream sources. Docker supplies build and Compose skills, TerminalSkills supplies a Trivy guide and Trail of Bits provides an optional supply-chain skill.
- GPT-6.3 Astra Fast: User requested only a list with stars. Verified repository counts through the GitHub API and relevant skill names upstream. Installation is paused; no skills installed.
- GPT-6.3 Astra Fast: User then chose all of `github/awesome-copilot` plus the broader defensive set from `mukul975/Anthropic-Cybersecurity-Skills`, for all OpenCode projects. Resumed skill setup only. Pinned upstream revisions `ccf3a00b8ff9e1f885aa0b6d6599d04ec11d226b` and `87435c9b130524649ac81fbc06a886d074600ba5`. Verified 477 top-level Copilot folders against the Git tree in temporary staging. OpenCode v2.6.3 uses the user config's `skills/` directory.
- GPT-6.3 Astra Fast: Installed `awesome-copilot/` and `anthropic-cybersecurity-skills/` under `~/.config/opencode/skills/`. Matched all 1,676 files to the pinned upstream trees. The live `opencode api skill.list` registered 477 Copilot and 12 defensive security skills, plus all 97 pre-existing IDs (586 total). The project audit is still paused.
