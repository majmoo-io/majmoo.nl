---
name: Majmoo.nl
description: Resonance Split, the visual system for the Majmoo.nl agenda and event pages.
colors:
  primary: "#BEF4C9"
  primary-foreground: "#152218"
  background: "#101210"
  foreground: "#EEF1EB"
  muted-foreground: "#A3A8A2"
  unavailable: "#E8A6A1"
  border: "#343934"
typography:
  display:
    fontFamily: 'Manrope, "Noto Sans Arabic", "Geeza Pro", system-ui, sans-serif'
    fontSize: 72px
    fontWeight: 560
    lineHeight: 1.08
    letterSpacing: -0.04em
  headline:
    fontFamily: 'Manrope, "Noto Sans Arabic", "Geeza Pro", system-ui, sans-serif'
    fontSize: 46px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.03em
  title:
    fontFamily: 'Manrope, "Noto Sans Arabic", "Geeza Pro", system-ui, sans-serif'
    fontSize: 27px
    fontWeight: 550
    lineHeight: 1.23
    letterSpacing: -0.025em
  body:
    fontFamily: 'Manrope, "Noto Sans Arabic", "Geeza Pro", system-ui, sans-serif'
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: 'Manrope, "Noto Sans Arabic", "Geeza Pro", system-ui, sans-serif'
    fontSize: 13px
    fontWeight: 570
    lineHeight: 1.4
    letterSpacing: 0.025em
  control:
    fontFamily: 'Manrope, "Noto Sans Arabic", "Geeza Pro", system-ui, sans-serif'
    fontSize: 14px
    fontWeight: 590
    lineHeight: 1.4
  time:
    fontFamily: 'Manrope, "Noto Sans Arabic", "Geeza Pro", system-ui, sans-serif'
    fontSize: 20px
    fontWeight: 520
    lineHeight: 1.4
  wordmark:
    fontFamily: 'Manrope, "Noto Sans Arabic", "Geeza Pro", system-ui, sans-serif'
    fontSize: 29px
    fontWeight: 700
    lineHeight: 1
    letterSpacing: -0.035em
rounded:
  lg: 0.625rem
  art: 19px
  art-small: 15px
  period: 50px
spacing:
  metadata: 5px
  icon: 8px
  compact: 12px
  fact: 13px
  rule: 16px
  column: 18px
  mobile-gutter: 19px
  section: 28px
  masthead: 32px
  page: 42px
components:
  wordmark:
    textColor: "{colors.foreground}"
    typography: "{typography.wordmark}"
  period:
    textColor: "{colors.muted-foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.period}"
    padding: 0px 17px
  period-current:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
  search-toggle:
    size: 44px
    textColor: "{colors.foreground}"
  search-toggle-hover:
    textColor: "{colors.primary}"
  search-input:
    height: 44px
    rounded: "{rounded.lg}"
    textColor: "{colors.foreground}"
    padding: 4px 10px
  search-submit:
    height: 44px
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    padding: 0px 16px
  city-select:
    height: 44px
    typography: "{typography.control}"
    rounded: "{rounded.lg}"
    padding: 0px 23px 0px 0px
  date-rule:
    typography: "{typography.label}"
    textColor: "{colors.muted-foreground}"
  event-row:
    textColor: "{colors.foreground}"
    padding: 26px 0px 40px
  event-time:
    typography: "{typography.time}"
    textColor: "{colors.primary}"
  event-title:
    typography: "{typography.title}"
    textColor: "{colors.foreground}"
  event-title-hover:
    textColor: "{colors.primary}"
  detail-fact:
    textColor: "{colors.foreground}"
---

# Design System: Majmoo.nl

## Overview

**Creative North Star: "Resonance Split"**

The moonlit mosque gives Majmoo.nl a still point. Beside it, a column of mint times lets readers scan the day before reading a single title.

The same scene becomes a narrow strip on an event page. The title, time and address sit together on the dark ground, with room for longer descriptions below.

**Key Characteristics:**
- A small mint rosette beside the full wordmark.
- Open sky around the two-line cover title.
- Aligned times and fine rules between days.

## Colors

**Primary.** Moonlit mint marks times, fact icons, focus and the rosette. Use deep pine text on mint fills for the current period and search action.

**Neutral.** Forest black carries the page. Use soft white for titles and descriptions, sage grey for supporting text and charcoal for rules. The [shadcn/ui theme](src/styles/global.css) maps accent and ring to mint, input borders to charcoal.

## Typography

Manrope uses variable weights. Keep the Arabic fallbacks for names and titles. The display, headline and title tokens give desktop ceilings: Agenda scales from 52px, event headlines from 32px and row titles from 21px. At 900px and below, Agenda steps to 40px; at 580px and below, use 35px for Agenda, 19px for row titles and 16px for times.

**The Time Column Rule.** Use tabular numerals and let long titles wrap inside their own column.

## Layout

The agenda pairs a sticky portrait with a scrolling list (0.86fr / 1.14fr, 1290px maximum). The gap contracts to 42px at 1120px. At 900px and below, stack a shallow landscape above the list. Both this stack and the event reader cap at 700px, with 19px side gutters at 700px and below. Reader paragraphs use 1.6 line height and a 72ch limit.

## Elevation & Depth

**The Day Rule.** Separate days with a muted date and a 1px line that fills the remaining width. Keep rows flat and shadowless.

## Shapes

Clip the artwork to soft corners, switching to the smaller radius at 700px. Use a circle for the search toggle and pills for period links and submit. Keep the city and language selectors and search field borderless.

## Components

- **Wordmark and scene.** Pair the rosette with Majmoo.nl, including `.nl` at the same weight. Crop the illustration at `89% bottom`. Keep the moon, mosque and path visible. Show the scene at its final size and opacity from the first frame, including on reload and navigation.
- **Volg ons.** Below the artwork on both agenda periods, extend the date rule from the muted label to the X, Instagram and WhatsApp channel icons. Use 44px targets and mint hover and keyboard focus. Let the cover scroll on short screens so the links stay reachable.
- **Privacy.** On both agendas, align the muted link directly below **Volg ons** without another rule. Keep a 44px tap target. On lecture pages, keep the link in the footer after the article and the agenda return link in the masthead. Show **Jouw keuze** first on `/privacy`, with the current setting and one mint action. Keep the action label explicit when saving fails. The form works without scripts.
- **Filters.** The active period stays filled. Pair Alle steden with Alle talen, below the period links on narrow agendas. Show active choices in mint. Search opens inline and focuses the field. Keep controls at least 44px tall and show a 2px mint focus outline with 3px offset.
- **Event row.** The whole row links to the event. Hover and keyboard focus turn the title and arrow mint. Reduced motion skips arrow movement and filter transitions.
- **Speakers.** Show every teacher in order below the title, using the space under the arrow. Use 14px Manrope at weight 570 (13px on phones), with softer leading Sheikh and Ustadh titles at weight 460. Separate names on the same line with a muted 4px dot. Wrap between teachers unless a single name needs more than a line. Keep cancelled speakers muted.
- **Geannuleerd.** Keep the row clickable. Use `#C1C6BF` for the title, `#90968E` for supporting text and a strike through the muted clock. Follow the title with the intact label in `#E8A6A1`, a transparent fill, a 1px `#BA817D` outline and 5px corners. Keep the next confirmed date at full contrast beside a mint calendar. Repeat the label with a dated explanation under the reader title. Only confirmed dates have actions. Use the first confirmed lesson as the reference for later changes.
- **Event reader.** Put supplied speaker names first, below the title and type. Group the date and address under Tijd en locatie (Datum en tijd without a location). Follow with Beschrijving when supplied, then Deelname. Reuse the date rule for section headings.
- **Voertaal.** Show confirmed languages by their Dutch names with Lucide Languages on a separate line below speaker and place. Let recurrence share that line when it fits. On details, put Voertaal or Voertalen beside the speakers, below them on a phone, before the schedule. Show Onbekend only in the reader. Under Volgende lessen, only flag differences from the displayed lesson.
- **Reader actions.** Keep Zet in agenda beside the time where space allows, below it on phones. Underline the street address and open app choices on demand. Use a 44px calendar-plus target beside each later date. Put social links under their own organiser with the platform name and an outgoing arrow.
- **Dutch time.** Use Dutch dates and times throughout. Only when online attendance is confirmed and both in-person options are explicitly ruled out, use Online on the agenda and a globe with Alleen online in the reader. Place a quiet (Nederlandse tijd) beside the time, once in the Volgende lessen heading for an online-only list, or beside just the relevant times in a mixed list. Explain a clock-change shift below that heading.
- **Volgende lessen.** Align dates and times in shared columns, stacking the time below the date on narrow screens. Only show attendance differences for exceptional dates, aligning the answers with the times.
- **Deelname.** Align the three answers in a second column. Pair Ja with a mint check, Nee with a muted red cross and Onbekend with a sage grey question mark. Keep the text visible and the icons decorative.
- **Livestreams.** Beside Online te volgen: Ja, show each supplied platform as a direct, underlined mint link with an outgoing arrow and a 44px target. Start the links one column gap after the widest attendance answer, including Nee or Onbekend. Wrap below the row on phones. Keep Ja alone without links. For later dates, show changed destinations even if only the URL differs, or Link nog niet bekend when an online date lacks the main lesson's links. Use the same neutral labels in the archive.

**Reuse.** The [archive](docs/design/resonance-split/README.md) retains the original layouts, SVGs, licensed font and [editable covers](docs/design/resonance-split/covers.html). [Social (1080 × 1350)](docs/design/resonance-split/social.png) is the source reference. The [OG example (1200 × 630)](docs/design/resonance-split/og-example.png) is a study. [Task 0002](tasks/done/0002-event-link-previews.md) documents per-event images and sharing metadata.

**Link previews.** The [1200 × 630 JPEG renderer](src/server/preview-image.ts) pairs the mint rosette with bundled Manrope and Noto Sans Arabic. Give the title the full width below the wordmark and event kind. Follow with up to two mint lines of speakers and two quieter lines of organiser names without a label. Keep **Majmoo.nl** at bottom right.

For a cancelled main slot, replace the event kind with **Geannuleerd** and show the affected date or the scope of the series cancellation in place of practical details.

Show every event's Dutch date, available time and place below a rule. Series links follow the currently displayed lesson. Dated archive links keep their own occurrence. If there is no confirmed lesson, show the place alone. Use the agenda's location order and fall back to **Online** when the location is missing. This fallback applies only to share previews. The agenda and archive have their own undated covers. Check long titles and mixed scripts at 400 × 210. Bump the layout version in [preview.ts](src/server/preview.ts) when changing the artwork or typography so chat clients receive a new image URL.

## Do's and Don'ts

- **Do** keep the illustration and text separate so each format can reflow.
- **Do** use Majmoo.nl for the brand, including the preview footer, and majmoo.nl in URLs.
- **Don't** crop the Social portrait into a landscape preview.
- **Don't** replace an organiser's original flyer with a Majmoo.nl cover.
