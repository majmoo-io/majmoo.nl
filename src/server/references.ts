import type { APIRoute } from 'astro';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './db.ts';
import { privateError, privateRoute } from './private.ts';
import { organisations, speakers } from './schema.ts';

const text = z.string().refine(value => !value.includes('\0'), 'Ongeldig teken in de tekst.');
const name = text.regex(/\S/, 'Vul een naam in.');
const speakerFields = z.strictObject({
  name,
  aliases: z.array(name).optional(),
});
const socialLink = z.strictObject({
  label: name.trim(),
  url: text.regex(/^https:\/\/[^\s\\]+$/i, 'Gebruik een volledige HTTPS-link.')
    .pipe(z.url({ protocol: /^https$/, normalize: true }))
    .refine(value => {
      const url = URL.parse(value);
      return url !== null && !url.username && !url.password;
    }, 'Gebruik een link zonder inloggegevens.'),
});
const organisationFields = speakerFields.extend({
  address: name.nullish(),
  postalCode: name.nullish(),
  city: name.nullish(),
  description: text.nullish(),
  socials: z.array(socialLink).optional(),
});

function notFound() {
  return privateError(404, 'not_found', 'Deze verwijzing bestaat niet.');
}

async function readFields<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T> | Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateError(400, 'invalid_json', 'Stuur geldige JSON.');
  }
  const result = schema.safeParse(body, { error: z.locales.nl().localeError });
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const field = issue.path.length ? issue.path.join('.') : undefined;
  return privateError(422, 'invalid_reference', issue.message, field);
}

export function referenceRoutes(kind: 'speakers' | 'organisations'): { GET: APIRoute; POST: APIRoute; PATCH: APIRoute } {
  const table = kind === 'speakers' ? speakers : organisations;
  const fields = kind === 'speakers' ? speakerFields : organisationFields;
  const changes = fields.partial().refine(data => Object.keys(data).length > 0, 'Geef een wijziging op.');

  const GET = privateRoute(async ({ params, url }) => {
    if (params.id) return notFound();
    const q = url.searchParams.get('q') ?? '';
    if (q.includes('\0')) return privateError(400, 'invalid_query', 'Ongeldige zoekterm.', 'q');
    const matches = await db.select().from(table).where(sql`
      strpos(lower(${table.name}), lower(${q})) > 0 OR EXISTS (
        SELECT 1 FROM unnest(${table.aliases}) AS a(alias)
        WHERE strpos(lower(a.alias), lower(${q})) > 0
      )
    `).orderBy(table.name, table.id);
    return Response.json(matches);
  });

  const POST = privateRoute(async ({ request, params }) => {
    if (params.id) return notFound();
    const data = await readFields(request, fields);
    if (data instanceof Response) return data;
    if (kind === 'speakers') {
      const [speaker] = await db.insert(speakers).values(data).returning();
      return Response.json(speaker, { status: 201 });
    }
    // A competing creation can claim the candidate before this insert.
    for (;;) {
      const [org] = await db.insert(organisations)
        .values({ ...data, slug: sql`next_organisation_slug(${data.name})` })
        .onConflictDoNothing({ target: organisations.slug }).returning();
      if (org) return Response.json(org, { status: 201 });
    }
  });

  const PATCH = privateRoute(async ({ request, params }) => {
    const id = z.uuid().safeParse(params.id);
    if (!id.success) return privateError(400, 'invalid_id', 'Gebruik een geldige UUID.', 'id');
    const data = await readFields(request, changes);
    if (data instanceof Response) return data;
    const [updated] = await db.update(table).set(data).where(eq(table.id, id.data)).returning();
    return updated ? Response.json(updated) : notFound();
  });

  return { GET, POST, PATCH };
}
