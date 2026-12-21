# Majmoo.nl: pageviews and visitor privacy

The owner wants pageview totals in the existing Umami Cloud dashboard for **every public page**, including `/`, `/afgelopen`, each lecture, `/privacy` and future pages. Visitors should be able to read the agenda immediately and opt out from any page. There is no need to identify returning visitors.

## Approaches

- **Umami from the server (chosen).** Keep the dashboard and report a public path once per page load. Umami sees the time of each report and the server's connection. Visitor counts, journeys, device and location reports describe the server and cannot measure the audience.
- **Local daily totals.** Keep counts in PostgreSQL and read them through the private API. This avoids external reporting but loses the existing dashboard.
- **Umami in the browser.** This makes visitor estimates possible. It also exposes visitor network and device information to Umami and requires a separate assessment of the need for consent. Those metrics are outside the requested scope.

## Visitor experience

Place **Privacy** directly below **Volg ons** on both agendas, outside the social navigation and without another divider. On lecture pages keep **Terug naar de agenda** in the header and **Privacy** in the shared footer after the article. Future pages inherit the footer by default. Keep the link visible on empty agendas and reachable without JavaScript.

At `/privacy`, reuse the reader's masthead, 700px column, phone gutters, type and mint focus. Lead with the choice. No pop-up, overlay or extra artwork. Proposed copy when counting is active:

> **Privacy**
>
> We tellen hoe vaak elke pagina wordt bekeken. Zo zien we welke lessen en lezingen veel belangstelling krijgen.
>
> **Jouw keuze**
>
> Je paginaweergaven tellen mee in deze browser.
>
> **Niet meer meetellen**
>
> **Wat krijgt Umami?**
>
> Onze server geeft het openbare paginapad door aan Umami. Umami ziet wanneer dat gebeurt. We sturen je IP-adres, browsergegevens en zoekopdrachten niet mee.

After opting out, show **Je paginaweergaven tellen niet mee in deze browser.** and **Weer meetellen**. The first view of `/privacy` may already have counted. State that the choice applies to future views. Explain that only opting out sets a first-party preference cookie with the same value for everyone, expiring after one year or when cleared. Opting back in removes it.

Use a same-origin form that works with JavaScript off. Provide one 44px or taller action, visible focus, and clear feedback. Confirm the saved state from the browser cookie. If saving fails, explain that the preference could not be saved and offer a retry. If collection is disabled site-wide, say **We tellen op dit moment geen paginaweergaven.** Preserve any existing opt-out and let visitors set one in advance.

## What counts

Use shared Astro middleware after a successful public HTML GET. Default to the public pathname for new pages. Use the canonical public path for events, so co-organiser links share one total; dated archive pages keep their date. A reload or a filter submission that loads HTML counts again. For example, `/?q=voorbeeld#vandaag` contributes one view to `/`. Count the destination of redirects once.

Exclude errors, redirects themselves, non-page requests, API routes, calendars, assets, flyers, known crawlers, link previews and prefetches. Keep private routes and sensitive dynamic values out of analytics. Future pages served from a static cache outside Astro need equivalent coverage before release.

Replace the browser script with [server-side pageviews](https://docs.umami.is/docs/api/sending-stats) to the existing property. Build a fresh request with just the website ID, fixed hostname, public path and a fixed server User-Agent. Never copy visitor headers, IP, cookies, identifiers, page titles, referrers, queries or fragments. Skip opted-out requests, previews and nonproduction hosts. Use a short timeout and bounded work; a reporting failure must never block the page. Counts are approximate: some automated visits can slip through, and failed reports and browser cache restores may be missed.

## Before release

Keep the production switch off until the owner confirms the notice, operator and contact, retention, processing arrangements and basis for default counting with an easy objection. Include accurate information on these points, rights and complaints on the page. [Decision 0014](../../../decisions/accepted/0014-server-side-pageviews.md) supersedes [decision 0012](../../../decisions/superseded/0012-use-umami-cloud.md).

Verify the shared rule on the homepage, archive, a lecture and a new page. Check aliases, filters, disabled mode, opt-out and reversal, blocked cookies, keyboard access, mobile and desktop, and reporting failures. Inspect intercepted outbound requests with synthetic data. Never send test visits to the live property.
