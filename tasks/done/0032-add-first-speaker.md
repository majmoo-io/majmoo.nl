# 0032: Add Sh Mes’oed Abu Mu’awiyyah to production

Created by: GPT-6.2 Sol Fast
Date: 2026-12-20
Context: [Publishing over HTTP](../../README.md#publishing-over-http)

Register Sh Mes’oed Abu Mu’awiyyah as a speaker on majmoo.nl using the spelling provided.

## Remaining

- [x] Check the production catalogue for a matching speaker.
- [x] Save the speaker and verify the resulting production record.

## Scratchpad

- GPT-6.2 Sol Fast: Confirmed that the existing speaker endpoint accepts a name without aliases.
- GPT-6.2 Sol Fast: The authenticated production HTTPS lookup found no match before creation. The API returned 201, and a fresh lookup found one match with the exact requested name and the ID returned on creation.
