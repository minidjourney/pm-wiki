import type { Metadata } from "next";
import { SITE_URL, DEFAULT_OG_IMAGE } from "@/lib/site";
import { hreflangLanguages } from "@/lib/locale";
import { AboutSite } from "@/components/layout/AboutSite";
const title="퍼모위키 소개·자료 및 시세 기준", description="퍼모위키의 모델 정보 수집 기준과 중고 시세 추정 방식, 미확인 자료 및 갱신일 안내.", url=`${SITE_URL}/about`;
export const metadata:Metadata={ title, description, alternates:{canonical:url,languages:hreflangLanguages("/about","/en/about")}, openGraph: {type:"website",title,description,url,images: [DEFAULT_OG_IMAGE]}, twitter: {card:"summary_large_image",title,description,images: [DEFAULT_OG_IMAGE.url]} };
export default function Page(){return <AboutSite locale="ko" />;}
