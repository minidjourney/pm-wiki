/** One validated source for model page, structured data, and sitemap dates. */
export function modelModified(value: unknown): string | undefined {
  if(typeof value!=="string") return undefined;
  const m=value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2}))?$/);
  if(!m) return undefined;
  const [,y,mo,d,h,min,s,zone]=m;
  const day=`${y}-${mo}-${d}`;
  const midnight=Date.parse(`${day}T00:00:00Z`);
  if(!Number.isFinite(midnight)||new Date(midnight).toISOString().slice(0,10)!==day) return undefined;
  if(h!==undefined&&(Number(h)>23||Number(min)>59||Number(s)>59)) return undefined;
  if(zone&&zone!=="Z"&&(Number(zone.slice(1,3))>23||Number(zone.slice(4))>59)) return undefined;
  const time=Date.parse(h===undefined?`${day}T00:00:00Z`:value);
  return Number.isFinite(time)?new Date(time).toISOString():undefined;
}
export function modelDay(value:unknown):string|undefined {
  const iso=modelModified(value);
  return iso?new Date(Date.parse(iso)+9*3600*1000).toISOString().slice(0,10):undefined;
}
