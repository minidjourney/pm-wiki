import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SRC, registerAliases, srcUrl } from '../p3-rss/helpers/env.mjs';
registerAliases();
const read=p=>readFileSync(join(SRC,p),'utf8');
const catalog=()=>import(srcUrl('lib/catalog.ts'));
const rows=Array.from({length:1365},(_,i)=>({id:String(i+1).padStart(5,'0'),slug:`model-${i}`,manufacturer:'Brand',model_name:`Model ${i}`,model_name_en:`Model ${i}`,category:'ebike',sub_model:null,release_year:2023,used_price_min:100000,chronic_defects:[]}));
function client(dataset,cap=1000,{fail=false,countDelta=0}={}) {
 return { calls:[], from(table){ const owner=this; let filtered=dataset[table]||[], count=false, limit=1000, after=null,select=''; const q={select(s,o){select=s;count=o?.count==='exact';return q},eq(k,v){filtered=filtered.filter(x=>x[k]===v);return q},gt(k,v){after=v;return q},order(k,o){assert.equal(k,'id');assert.equal(o.ascending,true);return q},limit(n){limit=n; owner.calls.push({table,count,after,n,select});return q},then(resolve,reject){return Promise.resolve(fail?{error:{message:'unavailable'}}:count?{count:filtered.length+countDelta,error:null}:{data:filtered.filter(x=>after===null||x.id>after).slice(0,Math.min(cap,limit)),error:null}).then(resolve,reject)}};return q;}};
}
const published=rows.map(x=>({...x,status:'published'}));
test('all searchable published records past row cap, no drafts; search filters before limiting',async()=>{
 const {loadSearchCatalog,selectSearchResults}=await catalog(); const c=client({pm_models:[...published,{...rows[0],id:'99999',slug:'draft',status:'draft'}]},137); const all=await loadSearchCatalog(c); assert.equal(all.length,1365); assert.equal(selectSearchResults(all,'Model 1364')[0].slug,'model-1364'); assert.equal(selectSearchResults(all,'').length,1365); assert.equal(selectSearchResults(all,'not a model').length,0); assert.equal(c.calls[0].count,true); assert.ok(c.calls.some(x=>x.after));
});
test('Korean, English, model variants, defect terms and spacing match; limit is applied after matching',async()=>{
 const {selectSearchResults}=await catalog(); const all=[...rows,{...rows[0],id:'other',slug:'g2-special',manufacturer:'세그웨이 나인봇',model_name:'맥스 G2',model_name_en:'Ninebot MAX G2',sub_model:'Special',chronic_defects:[{issue:'브레이크 소음'}]}]; for(const query of ['maxg2','맥스 G2','Ninebot special','브레이크 소음','ＭＡＸ Ｇ２']) assert.equal(selectSearchResults(all,query)[0]?.slug,'g2-special',query);
});
test('errors, count mismatch, duplicate ids/slugs fail rather than return potentially incomplete catalog',async()=>{
 const {loadSearchCatalog}=await catalog(); await assert.rejects(loadSearchCatalog(client({pm_models:published},1000,{fail:true}))); await assert.rejects(loadSearchCatalog(client({pm_models:published},1000,{countDelta:1}))); await assert.rejects(loadSearchCatalog(client({pm_models:[published[0],{...published[1],slug:published[0].slug}]}))); await assert.rejects(loadSearchCatalog(client({pm_models:[]})));
});
test('home uses full publication set and full locale ranking inputs, preserving sort order',async()=>{
 const {loadHomeCatalog}=await catalog(); const models=published.map((r,i)=>({...r,release_year:i===1364?2025:2024,used_price_min:i===4?50000:100000})); const sig=published.map((r,i)=>({id:r.id,locale:'ko',model_id:r.id,marketplace_score:i})); const c=client({pm_models:models,ranking_signals:[...sig,{id:'99999',locale:'en',model_id:'x'}]},1000); const o=await loadHomeCatalog(c,'ko'); assert.equal(o.models.length,1365); assert.equal(o.models[0].slug,'model-1364'); assert.equal(o.models[1].slug,'model-4'); assert.equal(o.signals.length,1365); assert.equal(o.signals.at(-1).model_id,models.at(-1).id); assert.ok(c.calls.every(x=>x.select!=='*'));
});
test('both homes and modal use the complete reader, and home grid is not hidden behind outer Suspense',()=>{ const m=read('components/layout/SearchModal.tsx'); assert.match(m,/loadSearchCatalog/); assert.match(m,/selectSearchResults/); assert.match(m,/shouldFilter=\{false\}/); assert.doesNotMatch(m,/models\.slice\(0, 30\)/); for(const path of ['app/(ko)/page.tsx','app/en/page.tsx']){const s=read(path); assert.match(s,/loadHomeCatalog/); assert.doesNotMatch(s,/<Suspense fallback=\{<ModelGridFallback/); } });

test('home selects the published official range field, not the legacy nonexistent field',async()=>{const {HOME_SELECT}=await catalog();assert.ok(HOME_SELECT.split(',').includes('range_official'));assert.ok(!HOME_SELECT.split(',').includes('range_real_80kg'));assert.match(read('components/home/ModelCard.tsx'),/model\.range_official/);});

test('search also matches translated issue text',async()=>{const {selectSearchResults}=await catalog();assert.equal(selectSearchResults([{...rows[0],chronic_defects_en:[{issue:'Brake noise'}]}],'brake noise')[0].slug,'model-0');});

test('broad brand query keeps every matching row, including position 31 and later',async()=>{const {selectSearchResults}=await catalog();const result=selectSearchResults(rows,'Brand');assert.equal(result.length,1365);assert.equal(result[30].slug,'model-30');assert.equal(new Set(result.map(x=>x.slug)).size,result.length);assert.match(read('components/layout/SearchModal.tsx'),/matches\.slice\(0, visibleCount\)/);});

test('home keeps published models when optional ranking read fails',async()=>{const {loadHomeCatalog}=await catalog();const good=client({pm_models:published});const bad=client({ranking_signals:[]},1000,{fail:true});const c={from(table){return table==='ranking_signals'?bad.from(table):good.from(table)}};const data=await loadHomeCatalog(c,'en');assert.equal(data.models.length,1365);assert.deepEqual(data.signals,[]);});

test('same-count replacement between pages must not return a mixed publication set',async()=>{const {loadSearchCatalog}=await catalog();const before=published.slice(0,4);const after=[before[0],{...before[1],slug:'replacement-new'},before[2],before[3]];let dataPages=0;const c={from(table){const counting=client({pm_models:before},2).from(table);return {select(columns,opts){if(opts?.count==='exact')return counting.select(columns,opts);const current=dataPages++===0?before:after;return client({pm_models:current},2).from(table).select(columns,opts)}}}};const result=await loadSearchCatalog(c);assert.deepEqual(result.map(x=>x.slug),after.map(x=>x.slug));});

test('catalog refuses two divergent membership observations instead of caching partial results',async()=>{const {loadSearchCatalog}=await catalog();const rowsA=published.slice(0,4),rowsB=rowsA.map((r,i)=>i===1?{...r,slug:'changed'}:r);const c={from(table){return {select(cols,opts){return client({pm_models:cols==='id,slug'?rowsB:rowsA},2).from(table).select(cols,opts)}}}};await assert.rejects(loadSearchCatalog(c),/changed during read/);});

test('search pagination is in the dialog footer outside the command key handler',()=>{const dlg=read('components/ui/command.tsx');assert.match(dlg,/<\/Command>\s*\{footer\}\s*<\/DialogContent>/);assert.match(read('components/layout/SearchModal.tsx'),/footer=\{matches.length>0/);});

test('same-size different-ID replacement across pages retries to an observed consistent set',async()=>{const {loadSearchCatalog}=await catalog();const before=published.slice(0,4),after=[{...before[0],id:'00000',slug:'replacement-before'},before[1],before[3],{...before[2],id:'00005',slug:'replacement-after'}];let page=0;const c={from(table){return{select(columns,opts){const data=opts?.count==='exact'?before:page++===0?before:after;return client({pm_models:data},2).from(table).select(columns,opts)}}}};const result=await loadSearchCatalog(c);assert.deepEqual(result.map(x=>x.id),after.map(x=>x.id));});
