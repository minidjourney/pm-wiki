import type { Metadata } from "next";
import { SITE_URL, DEFAULT_OG_IMAGE_EN } from "@/lib/site";
import { hreflangLanguages } from "@/lib/locale";
import { AboutSite } from "@/components/layout/AboutSite";
const title="About Pumo Wiki & data methodology", description="How Pumo Wiki gathers model information, estimates prices, and marks missing data.", url=`${SITE_URL}/en/about`;
export const metadata:Metadata={ title, description, alternates:{canonical:url,languages:hreflangLanguages("/about","/en/about")}, openGraph: {type:"website",title,description,url,images: [DEFAULT_OG_IMAGE_EN]}, twitter: {card:"summary_large_image",title,description,images: [DEFAULT_OG_IMAGE_EN.url]} };
export default function Page(){return <AboutSite locale="en" />;}
