import type { PmModel, RankingSignalScores } from "@/types/database";
import { displayManufacturer } from "@/lib/locale";
import { MODEL_INDEX_SELECT } from "@/lib/model-index";

// Bounded public reads. Counts before and after detect size changes, not a transactional snapshot.
type CatalogClient = { from(table: string): any };
type Identified = { id: string };
export type SearchModel = Pick<PmModel, "id" | "slug" | "category" | "manufacturer" | "model_name" | "model_name_en" | "sub_model"> & { pm_score?: number | null; chronic_defects?: unknown; chronic_defects_en?: unknown };
type Signal = RankingSignalScores & { id: string; model_id: string };
export const SEARCH_SELECT = `${MODEL_INDEX_SELECT},pm_score,chronic_defects,chronic_defects_en`;
export const HOME_SELECT = "id,slug,status,category,manufacturer,model_name,model_name_en,sub_model,original_price,used_price_min,used_price_max,original_price_usd,used_price_min_usd,used_price_max_usd,range_official,weight,motor_power_peak,max_speed,battery_capacity,is_discontinued,release_year,one_line_summary,one_line_summary_en,battery_wh,nominal_voltage,pm_score";
const SIGNAL_SELECT = "id,model_id,marketplace_score,demand_score,pv_score,ctr_score,as_bonus,review_score";

// Exported for lib/hub-reader.ts (kept out of this file so the browser search bundle stays small).
export async function readCatalog<T extends Identified>(client: CatalogClient, table: "pm_models" | "ranking_signals", columns: string, filter: [string,string], allowEmpty = false): Promise<T[]> {
  const count = async () => {
    const { count, error } = await client.from(table).select("id", {count:"exact"}).eq(...filter).limit(1);
    if (error || !Number.isSafeInteger(count) || count < 0) throw new Error("Catalogue count unavailable");
    return count as number;
  };
  const readPages = async (select:string):Promise<T[]> => {
    const result:T[]=[];
    const slugs=new Set<string>();
    let cursor:string|null=null;
    for (let page=0;page<100;page++) {
      let q=client.from(table).select(select).eq(...filter);
      if(cursor!==null) q=q.gt("id",cursor);
      const {data,error,status}=await q.order("id",{ascending:true}).limit(1000);
      if(error || !Array.isArray(data) || data.length>1000) throw new Error(`Catalogue page unavailable (${table}, HTTP ${Number.isInteger(status)?status:"unknown"})`);
      if(!data.length) return result;
      for(const row of data) {
        if (!row || typeof row.id!=="string" || !row.id || (cursor!==null && row.id.toLowerCase()<=cursor)) throw new Error("Catalogue order invalid");
        if(table==="pm_models") {
          if(typeof row.slug!=="string" || !row.slug.trim() || slugs.has(row.slug)) throw new Error("Catalogue slug invalid");
          slugs.add(row.slug);
        }
        cursor=row.id.toLowerCase(); result.push(row as T);
      }
    }
    throw new Error("Catalogue page limit exceeded");
  };
  for (let attempt=0; attempt<2; attempt++) {
    const before=await count();
    const result=await readPages(columns);
    if(result.length!==before) continue;
    // Check the membership again even if the count stayed equal. This catches observed
    // same-size replacements, but cannot certify a transaction snapshot or exclude ABA.
    const ids=table==="pm_models"?await readPages("id,slug"):null;
    if(ids && (ids.length!==result.length || ids.some((row,i)=>row.id!==result[i].id || (row as T & {slug:string}).slug!==(result[i] as T & {slug:string}).slug))) continue;
    const after=await count();
    if(result.length!==after) continue;
    if(!allowEmpty && !result.length) throw new Error("Catalogue is empty");
    return result;
  }
  throw new Error("Catalogue changed during read");
}

export async function loadSearchCatalog(client:CatalogClient):Promise<SearchModel[]> {
  return readCatalog<SearchModel>(client,"pm_models",SEARCH_SELECT,["status","published"]);
}
const normalized=(value:unknown)=>typeof value==="string"?value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim():"";
const compact=(value:string)=>value.replace(/ /g,"");
export function selectSearchResults(rows:readonly SearchModel[],query:string,limit=rows.length):SearchModel[] {
  const text=normalized(query); if(!text) return rows.slice(0,limit);
  const tokens=text.split(" ");
  return rows.map(row=>{
    const defects=[row.chronic_defects,row.chronic_defects_en].flatMap(v=>Array.isArray(v)?v.map(d=>d && typeof d==="object"?d.issue:d):[]);
    const names=[row.model_name,row.model_name_en,row.manufacturer,displayManufacturer(row.manufacturer,"en"),row.sub_model,row.slug].map(normalized);
    const primary=names.join(" "); const all=[primary,...defects.map(normalized)].join(" ");
    const match=(hay:string)=>tokens.every(word=>hay.includes(word)) || compact(hay).includes(compact(text));
    const rank=names.some(n=>n===text)?0:match(primary)?1:match(all)?2:3;
    return {row,rank};
  }).filter(x=>x.rank<3).sort((a,b)=>a.rank-b.rank).slice(0,limit).map(x=>x.row);
}
function numberOrNull(v:unknown):number|null { return typeof v==="number"&&Number.isFinite(v)?v:null; }
function nullableCompare(a:unknown,b:unknown,desc=false):number {const x=numberOrNull(a),y=numberOrNull(b);return x===null?(y===null?0:1):y===null?-1:desc?y-x:x-y;}
/** Every published model in the home grid's order (newest year, then lowest used price, then id). */
export async function loadHomeModels(client:CatalogClient):Promise<PmModel[]> {
  // Read only fields consumed by home cards and the existing ranking formula.
  const models=await readCatalog<PmModel>(client,"pm_models",HOME_SELECT,["status","published"]);
  models.sort((a,b)=>nullableCompare(a.release_year,b.release_year,true)||nullableCompare(a.used_price_min,b.used_price_min)||a.id.localeCompare(b.id));
  return models;
}
export async function loadHomeCatalog(client:CatalogClient,locale:"ko"|"en") {
  const models=await loadHomeModels(client);
  // Optional ranking inputs must not make the entire catalogue unavailable.
  const signals=await readCatalog<Signal>(client,"ranking_signals",SIGNAL_SELECT,["locale",locale],true).catch(()=>[]);
  return {models,signals};
}
