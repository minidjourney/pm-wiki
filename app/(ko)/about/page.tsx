import type { Metadata } from "next";
import { SITE_URL, DEFAULT_OG_IMAGE } from "@/lib/site";
import { hreflangLanguages } from "@/lib/locale";
import { AboutSite } from "@/components/layout/AboutSite";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { categoryStats } from "@/lib/hub-catalog";
import { loadHub } from "@/lib/hub-source";
import { MODEL_CATEGORIES } from "@/lib/model-index";
const title="퍼모위키 소개·자료 및 시세 기준", description="퍼모위키의 모델 정보 수집 기준과 중고 시세 추정 방식, 미확인 자료 및 갱신일 안내.", url=`${SITE_URL}/about`;
export const metadata:Metadata={ title, description, alternates:{canonical:url,languages:hreflangLanguages("/about","/en/about")}, openGraph: {type:"website",title,description,url,images: [DEFAULT_OG_IMAGE]}, twitter: {card:"summary_large_image",title,description,images: [DEFAULT_OG_IMAGE.url]} };
// The facts table counts the published models; refreshed hourly from the shared hub list.
export const revalidate = 3600;
export default async function Page(){
  const hub=await loadHub();
  const graph:Record<string,unknown>[]=[
    {"@type":"AboutPage","@id":`${url}#webpage`,url,name:title,description,inLanguage:"ko-KR",isPartOf:{"@id":`${SITE_URL}/#website`},about:{"@id":`${SITE_URL}/#organization`},mainEntity:{"@id":`${SITE_URL}/#organization`}},
    {"@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"홈",item:SITE_URL},{"@type":"ListItem",position:2,name:"소개·시세 기준",item:url}]},
  ];
  return <><JsonLdScript graph={graph} /><AboutSite locale="ko" stats={categoryStats(hub)} byCategory={MODEL_CATEGORIES.map(category=>categoryStats(hub,category))} /></>;
}
