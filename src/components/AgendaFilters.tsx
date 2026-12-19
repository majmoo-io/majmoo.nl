import { MapPin, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { agendaPath } from '@/lib/agenda-path';

interface Props {
  past: boolean;
  params: URLSearchParams;
  cities: string[];
}

export default function AgendaFilters({ past, params, cities }: Props) {
  const q = params.get('q') ?? '';
  const city = params.get('stad') ?? '';

  return (
    <form id="filters" action={agendaPath(past)} method="get" aria-label="Agenda filteren">
      <header className="agenda-heading">
        <h1>Agenda</h1>
        <Button type="button" size="icon" variant="outline" hidden
          className="search-toggle" aria-label="Zoeken" aria-controls="querybar">
          <Search className="size-5" strokeWidth={1.8} aria-hidden="true" />
          <X className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </Button>
      </header>
      <div className="agenda-tools">
        <nav aria-label="Periode">
          <a href={agendaPath(false, params)} aria-current={!past ? 'page' : undefined}>Aankomend</a>
          <a href={agendaPath(true, params)} aria-current={past ? 'page' : undefined}>Afgelopen</a>
        </nav>
        <div className="city-filter">
          <MapPin size={16} strokeWidth={1.8} aria-hidden="true" />
          <NativeSelect name="stad" aria-label="Kies een stad" defaultValue={city} dir="auto">
            <NativeSelectOption value="">Alle steden</NativeSelectOption>
            {city && !cities.includes(city) && <NativeSelectOption value={city} dir="auto">{city}</NativeSelectOption>}
            {cities.map(name => <NativeSelectOption key={name} value={name} dir="auto">{name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </div>
      <div id="querybar" role="search">
        <Input type="search" name="q" dir="auto" defaultValue={q} aria-label="Zoek in de agenda"
          placeholder="Zoek op onderwerp, spreker of plaats" />
        <Button type="submit" className="h-11 rounded-full px-4">Zoeken</Button>
      </div>
    </form>
  );
}
