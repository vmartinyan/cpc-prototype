/**
 * Ցանկերի ֆիլտրերի պահպանում (COM-22). ֆիլտրերը ցանկի հասցեի պարամետրերն են (#/gifts?year=2025), ուստի բրաուզերի «Հետ»-ը
 * վերադարձնում է դրանցով, և հիշվում են sessionStorage-ում՝ մանրամասների էջի վերադարձի հղման համար (listLink)
 */
import { useEffect, useState } from 'react';

const storageKey = (path) => `cpc-list-filters:${path}`;

/** Ֆիլտրեր → հասցեի պարամետրեր. միայն լռելյայնից տարբերվողները */
export function filtersToQuery(filters, defaults) {
  const p = new URLSearchParams();
  for (const k of Object.keys(defaults)) if (String(filters[k]) !== String(defaults[k])) p.set(k, String(filters[k]));
  return p.toString();
}

/** Հասցեի պարամետրեր → ֆիլտրեր. ցուցակները (կանոններ)՝ ստորակետով */
export function queryToFilters(query, defaults) {
  const p = new URLSearchParams(query);
  return Object.fromEntries(Object.entries(defaults).map(([k, d]) => {
    const v = p.get(k);
    if (v === null) return [k, d];
    return [k, Array.isArray(d) ? v.split(',').filter(Boolean) : v];
  }));
}

/** Ցանկի հասցեն հիշված ֆիլտրերով. եթե ցանկն ունի մի քանի տեսք (view), հիշվածը կիրառվում է միայն նույն տեսքի համար */
export function withRemembered(to, remembered) {
  const [path, query = ''] = to.split('?');
  const view = (q) => new URLSearchParams(q).get('view');
  return remembered && view(remembered) === view(query) ? `${path}?${remembered}` : to;
}

export const listLink = (to) => withRemembered(to, sessionStorage.getItem(storageKey(to.split('?')[0])));

/** useState ցանկի ֆիլտրերի համար. սկզբնական արժեքը՝ հասցեից, յուրաքանչյուր փոփոխություն գրվում է հասցեում և հիշվում է */
export function useListFilters(path, initial) {
  const [defaults] = useState(initial);
  const [filters, setFilters] = useState(() => queryToFilters(window.location.hash.split('?')[1], defaults));
  useEffect(() => {
    const query = filtersToQuery(filters, defaults);
    sessionStorage.setItem(storageKey(path), query);
    window.history.replaceState(null, '', `#${path}${query ? `?${query}` : ''}`); // hashchange չի առաջացնում
  }, [path, filters, defaults]);
  return [filters, setFilters];
}
