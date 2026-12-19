import { z } from 'zod';

const names = new Intl.DisplayNames('nl-NL', { type: 'language', fallback: 'none' });
const list = new Intl.ListFormat('nl-NL');

// Intl expands these aliases to regional or script tags. Keep a short code
// so the stored list can be submitted again without losing e.g. Dari.
const shortCodes: Record<string, string> = {
  'fa-AF': 'prs', 'sr-Latn': 'sh', 'sr-ME': 'cnr', 'sw-CD': 'swc',
};

export function languageCode(value: string) {
  if (!/^[a-z]{2,3}$/i.test(value)) return;
  const canonical = new Intl.Locale(value).baseName;
  if (['und', 'mul', 'mis', 'zxx'].includes(canonical) || !names.of(canonical)) return;
  return shortCodes[canonical] ?? canonical;
}

const code = z.string().transform((value, ctx) => {
  const result = languageCode(value);
  if (result) return result;
  ctx.addIssue({ code: 'custom', message: 'Gebruik een bekende taalcode van twee of drie letters.' });
  return z.NEVER;
});

export const spokenLanguages = z.array(code).min(1)
  .refine(values => new Set(values).size === values.length, 'Geef elke voertaal maar één keer op.')
  .nullish();

export function sameLanguages(a?: string[] | null, b?: string[] | null) {
  return a?.length === b?.length && (!a || a.every((value, i) => value === b?.[i]));
}

export function languageName(code: string) {
  return names.of(code) ?? 'Onbekende taal';
}

export function languageList(codes?: string[]) {
  return codes?.length ? list.format(codes.map(languageName)) : 'Onbekend';
}

export function languageLabel(codes?: string[]) {
  return codes && codes.length > 1 ? 'Voertalen' : 'Voertaal';
}
