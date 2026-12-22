# 0015: Confirm WhatsApp channel posts in Telegram

Created by: GPT-6.3 Astra Fast
Date: 2026-12-22
Context: [WhatsApp drafts design](../../docs/superpowers/specs/2026-12-22-whatsapp-channel-drafts-design.md)

## Context

The editor wants consistent Dutch announcements without requesting copy for each new listing or correction. Publishing a lecture, attaching a flyer and clarifying its time can produce three revisions before anyone posts it on WhatsApp.

## Decision

Prepare the text in Telegram. The editor copies it into the WhatsApp channel and taps **Gedeeld** in Telegram after posting. Until then, refresh the same pending draft. Once shared, use the last confirmed information to explain relevant changes in a separate draft. The editor can skip a draft or open the listing.

## Alternatives considered

- Sending a separate message on each revision saves a tap but turns preparation into apparent corrections.
- A private copy page would support manual review but requires the editor to check another inbox for new work.

## Consequences

The system must remember which version the editor confirmed. Telegram delivery, opening a link and skipping a draft are insufficient evidence of sharing. WhatsApp publication stays under the editor's control. The editor needs to confirm each posted version for later updates to be accurate.
