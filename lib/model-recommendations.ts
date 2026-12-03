import type { PmModel, RankingSignalScores } from "@/types/database";
import { pickSimilarModels } from "@/lib/retention";

// Only fields used by the scoring function and related-model cards. No editorial bodies.
export const PEER_SELECT = "id,slug,status,category,manufacturer,model_name,model_name_en,sub_model,image_url,original_price,used_price_min,used_price_max,original_price_usd,used_price_min_usd,used_price_max_usd,battery_voltage,nominal_voltage,battery_capacity,battery_wh,pm_score,one_line_summary,one_line_summary_en";
const SIGNAL_SELECT = "id,model_id,marketplace_score,demand_score,pv_score,ctr_score,as_bonus,review_score";
type Client = { from(table:string):any };
type Row = {id:string};
type Signal = RankingSignalScores & Row & { model_id:string };

// Advisory, not a transactional snapshot. Read the exact count on the first page,
// handle a lower server cap, refuse incomplete or malformed results, and cap requests.
async function optionalRows<T extends Row>(client:Client,table:string,select:string,filters:[string,string][],signal:AbortSignal):Promise<T[]> {
  let total:number|null=null,cursor:string|null=null;
  const rows:T[]=[];
  for(let page=0;page<100;page++) {
    signal.throwIfAborted();
    let query=client.from(table).select(select,page===0?{count:"exact"}:undefined);
    for(const [key,value] of filters) query=query.eq(key,value);
    if(cursor!==null) query=query.gt("id",cursor);
    const {data,error,count}=await query.order("id",{ascending:true}).limit(1000).abortSignal(signal);
    signal.throwIfAborted();
    if(error||!Array.isArray(data)||data.length>1000) throw new Error("Related data unavailable");
    if(page===0) {
      if(!Number.isSafeInteger(count)||count<0) throw new Error("Related count unavailable");
      total=count;
    }
    for(const row of data){
      if(!row||typeof row.id!=="string"||!row.id||(cursor!==null&&row.id.toLowerCase()<=cursor)) throw new Error("Related row order invalid");
      cursor=row.id.toLowerCase();rows.push(row);
    }
    if(rows.length===total) return rows;
    if(!data.length||total===null||rows.length>total) throw new Error("Incomplete related data");
  }
  throw new Error("Related page cap exceeded");
}

// One shared budget across every page and both optional queries. Race also protects the
// document if a transport fails to settle promptly after cancellation.
const RELATED_TIMEOUT_MS=1500;
export async function loadRelatedModels(client:Client,current:PmModel,locale:"ko"|"en",options:{timeoutMs?:number}={}):Promise<PmModel[]> {
  const controller=new AbortController();const signal=controller.signal;
  let fallback:PmModel[]=[];
  let timer:ReturnType<typeof setTimeout>|undefined;
  const timeout=options.timeoutMs??RELATED_TIMEOUT_MS;
  const deadline=new Promise<PmModel[]>(resolve=>{timer=setTimeout(()=>{controller.abort();resolve(fallback);},timeout);});
  const pending=(async()=>{
    try {
      const peers=await optionalRows<PmModel>(client,"pm_models",PEER_SELECT,[["status","published"],["category",current.category]],signal);
      signal.throwIfAborted();if(peers.length<2)return [];
      fallback=pickSimilarModels(current,peers,{locale,limit:5});
      const signals=await optionalRows<Signal>(client,"ranking_signals",SIGNAL_SELECT,[["locale",locale]],signal).catch(()=>[]);
      if(signal.aborted)return fallback;
      const byId:Record<string,RankingSignalScores>=Object.create(null);
      for(const row of signals)if(typeof row.model_id==="string")byId[row.model_id]=row;
      return pickSimilarModels(current,peers,{locale,limit:5,signalsByModelId:byId});
    }catch{return fallback;}
  })();
  try{return await Promise.race([pending,deadline]);}
  finally{if(timer!==undefined)clearTimeout(timer);controller.abort();}
}
