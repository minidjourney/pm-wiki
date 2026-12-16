import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/url";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { BlogPost } from "@/types/database";
import { RelatedModels } from "@/components/blog/RelatedModels";
import { createClient as createStaticClient } from "@supabase/supabase-js";
import { absoluteUrl } from "@/lib/seo";
import { DEFAULT_OG_IMAGE } from "@/lib/site";
import { decodeSlugParam } from "@/lib/locale-routing";
import { BLOG_PAGE_ROBOTS } from "@/lib/search-scope";

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeSlugParam(rawSlug);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("blog_posts")
    .select("title")
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw new Error(`[blog post] query failed: ${error.message}`);
  if (!data) return { title: "글 없음", robots: { index: false, follow: true } };
  const title = (data as { title: string }).title;
  const url = absoluteUrl(`/blog/${encodeURIComponent(slug)}`);
  return {
    title,
    description: (data as { title: string }).title,
    // Without this the root layout's canonical (home) applied to every post.
    alternates: { canonical: url },
    // Own share object: the layout's would point og:url at the home page.
    openGraph: {
      type: "article",
      locale: "ko_KR",
      url,
      siteName: "퍼모위키",
      title,
      description: title,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title, description: title, images: [DEFAULT_OG_IMAGE.url] },
    // Kept out of search while the blog is unlisted (lib/search-scope.ts BLOG_LISTED).
    ...(BLOG_PAGE_ROBOTS ? { robots: BLOG_PAGE_ROBOTS } : {}),
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlugParam(rawSlug);
  const supabase = await createClient();
  const { data: post, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw new Error(`[blog post] query failed: ${error.message}`);
  if (!post) notFound();

  const typedPost = post as BlogPost;
  const relatedSlugs = typedPost.related_models ?? [];

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8">
      <article>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          {typedPost.title}
        </h1>
        {typedPost.created_at && (
          <p className="mt-2 text-sm text-muted-foreground">
            {new Date(typedPost.created_at).toLocaleDateString("ko-KR", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        )}
        <div
          className="prose prose-slate mt-8 dark:prose-invert prose-headings:font-semibold prose-p:leading-relaxed prose-a:text-primary prose-a:no-underline hover:prose-a:underline"
          dangerouslySetInnerHTML={{ __html: typedPost.content ?? "" }}
        />
        <RelatedModels slugs={relatedSlugs} />
      </article>
    </main>
  );
}

export async function generateStaticParams() {
  // 1. 빌드용(쿠키 안 보는) 정적 클라이언트 생성
  const supabase = createStaticClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );

  // 2. 블로그 글의 slug만 빠르게 가져오기 (테이블명이 다를 경우 blog_posts 부분을 수정하세요)
  const { data } = await supabase.from("blog_posts").select("slug");
  
  return (data ?? []).map((row) => ({ slug: row.slug }));
}