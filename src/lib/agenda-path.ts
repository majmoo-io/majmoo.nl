export function agendaPath(past: boolean, params?: URLSearchParams) {
  const path = past ? '/afgelopen' : '/';
  const filters = new URLSearchParams();
  for (const key of ['q', 'stad', 'taal']) {
    const value = params?.get(key);
    if (value) filters.set(key, value);
  }
  return filters.size ? `${path}?${filters}` : path;
}
