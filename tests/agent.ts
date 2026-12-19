import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { EventInput } from '../src/catalog/event.ts';
import type { Receipt } from '../src/server/events.ts';

export function agent(
  request: APIRequestContext,
  method: string,
  path: string,
  data?: unknown,
): Promise<APIResponse> {
  return request.fetch(`/api/private/${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.PUBLISH_TOKEN}` },
    data,
  });
}

export async function organisation(request: APIRequestContext, name: string, fields: object = {}) {
  const response = await agent(request, 'POST', 'organisations', { name, ...fields });
  expect(response.status()).toBe(201);
  return await response.json() as { id: string; slug: string };
}

export async function createEvent(
  request: APIRequestContext,
  overrides: Partial<EventInput> = {},
): Promise<Receipt> {
  const response = await agent(request, 'POST', 'events', {
    key: randomUUID(), title: 'De rust van het gebed', kind: 'Lezing', date: '2026-12-18',
    ...overrides,
  });
  expect(response.ok(), `POST events returned ${response.status()}`).toBe(true);
  return response.json();
}
