# 0018: License the application under AGPL version 3

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [License decision](../../decisions/accepted/0008-application-license.md), [third-party notices](../../THIRD_PARTY_NOTICES.md)

Apply the selected software license and explain which rights are separate.

## Remaining

- [x] Record the decision, install the unmodified AGPLv3 text and set the npm license identifier.
- [x] Document the brand, artwork and event content boundaries and include third-party notices.
- [x] Check the license text, metadata, notices and links.

## Scratchpad

- GPT-6.3 Astra Fast: User selected AGPLv3 after comparing it with MIT. The checkout already contains the Manrope OFL; the project license and shadcn notice are missing.
- GPT-6.3 Astra Fast: Recorded decision 0008, downloaded the GNU text from `https://www.gnu.org/licenses/agpl-3.0.txt` and set `AGPL-3.0-only` in the manifest and lockfile root.
- GPT-6.3 Astra Fast: Added README guidance for hosting a modified version, using independent branding and handling organiser content. Included shadcn's MIT notice and linked both bundled copies of the Manrope OFL.
- GPT-6.3 Astra Fast: Compared `LICENSE` byte for byte with GNU's text and the MIT notice with both upstream and the installed package. The OFL copies match, all 15 local references in the notices, README and decision resolve, and npm's offline install dry run passed. Verified only the root license changed in each npm file.
