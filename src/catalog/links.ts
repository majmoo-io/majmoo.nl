import { z } from 'zod';

const text = z.string().refine(value => value.isWellFormed() && !value.includes('\0'), 'Ongeldig teken in de tekst.');
export const labelledLink = z.strictObject({
  label: text.trim().regex(/[^\p{C}\p{Z}\p{M}\p{Default_Ignorable_Code_Point}\u2800]/u, 'Vul een zichtbare naam in.'),
  url: text.regex(/^https:\/\/[^\s\\]+$/i, 'Gebruik een volledige HTTPS-link.')
    .pipe(z.url({ protocol: /^https$/, normalize: true }))
    .refine(value => {
      const url = URL.parse(value);
      return url !== null && !url.username && !url.password;
    }, 'Gebruik een link zonder inloggegevens.'),
});

export type LabelledLink = z.infer<typeof labelledLink>;
export const livestreams = z.array(labelledLink).refine(
  links => new Set(links.map(link => link.url)).size === links.length,
  'Geef elke livestreamlink maar één keer op.',
).optional();

export function sameLivestreams(a: LabelledLink[] = [], b: LabelledLink[] = []) {
  return a.length === b.length && a.every(({ label, url }, i) => label === b[i].label && url === b[i].url);
}
