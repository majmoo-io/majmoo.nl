import type { Details } from './recurrence.ts';

export function onlineOnly(item: Details) {
  return item.online === true && item.womenInPerson === false && item.menInPerson === false;
}

export function street(item: Details) {
  const place = [item.postalCode, item.city].filter(Boolean).join(' ');
  return [item.address, place].filter(Boolean).join(', ');
}

export function location(item: Details) {
  if (onlineOnly(item)) return 'Alleen online';
  return [item.locationName, street(item)].filter(Boolean).join(', ');
}
