import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@/app/globals.css";
import { Header } from "@/components/layout/Header";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { CompareBar } from "@/components/layout/CompareBar";
import { AdSenseScript } from "@/components/ads/AdSenseScript";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/site";
import type { LocaleCode } from "@/lib/locale";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteDescription =
  "킥보드·전기자전거·외발휠 중고 적정가, 스펙, 고질병, 직거래 체크리스트를 한곳에서. 퍼모위키.";

export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "퍼모위키 | 퍼스널 모빌리티 중고 시세·스펙",
    template: "%s | 퍼모위키",
  },
  description: siteDescription,
  applicationName: "퍼모위키",
  keywords: [
    "퍼스널 모빌리티",
    "전동킥보드 중고",
    "전기자전거 중고",
    "중고 시세",
    "고질병",
    "퍼모위키",
  ],
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "퍼모위키",
    title: "퍼모위키 | 퍼스널 모빌리티 중고 시세·스펙",
    description: siteDescription,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "퍼모위키 | 퍼스널 모빌리티 중고 시세·스펙",
    description: siteDescription,
    images: [DEFAULT_OG_IMAGE.url],
  },
  verification: {
    google: "OMiYAuXHSu_D00cqwCqpxUGrS6UCgfhnA_B7z9MU95A",
    other: {
      "naver-site-verification": ["157fb14cd8ec9a9a55cd63e06182cf172969eabc", "7de0a98e0c939113a690db67b8075814a6c8f6be"],
    },
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "퍼모위키",
      alternateName: "Pumo Wiki",
      url: SITE_URL,
      description: siteDescription,
      // Tells this site apart from the unrelated wiki software of a similar name.
      disambiguatingDescription:
        "전동킥보드·전기자전거·전동스쿠터·전동 외발휠의 중고 시세와 스펙을 정리한 한국어 참고 사이트. 위키 소프트웨어 PmWiki와는 관계가 없다.",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
      // How the data is gathered and how the price bands are estimated.
      publishingPrinciples: `${SITE_URL}/about`,
      knowsAbout: ["전동킥보드", "전기자전거", "전동스쿠터", "전동 외발휠", "퍼스널 모빌리티 중고 시세"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "퍼모위키",
      alternateName: "Pumo Wiki",
      description: siteDescription,
      // One site in two languages (KO pages and /en pages share this node by @id).
      inLanguage: ["ko-KR", "en-US"],
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

export function SiteDocument({
  children,
  lang,
}: Readonly<{
  children: React.ReactNode;
  lang: LocaleCode;
}>) {
  return (
    <html lang={lang}>
      <head>
        {/* RSS discovery link (Naver Search Advisor RSS submission). It stays in the layout, not in
            metadata alternates.types: a page's own alternates (canonical/languages) replace the whole
            alternates object, which would drop a types entry set here. */}
        <link rel="alternate" type="application/rss+xml" title="퍼모위키" href={`${SITE_URL}/rss.xml`} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AdSenseScript />
        <GoogleAnalytics />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c") }}
        />
        <Header />
        {children}
        <CompareBar />
        <SiteFooter />
      </body>
    </html>
  );
}
