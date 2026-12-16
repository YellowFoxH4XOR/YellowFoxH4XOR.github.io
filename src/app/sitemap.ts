import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
import { getAllPosts } from "@/lib/blog";

// Generated at /sitemap.xml. Lists every primary static route plus one entry
// per original blog post so search engines focus crawl budget and authority on
// first-party content rather than paginated external feed pages.
export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();
  const latestPostDate = posts[0]?.date;

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: site.url, ...(latestPostDate ? { lastModified: latestPostDate } : {}), changeFrequency: "weekly", priority: 1 },
    { url: `${site.url}/blog`, ...(latestPostDate ? { lastModified: latestPostDate } : {}), changeFrequency: "weekly", priority: 0.9 },
    { url: `${site.url}/tech-blogs`, changeFrequency: "daily", priority: 0.8 },
    { url: `${site.url}/bookshelf`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${site.url}/resume`, changeFrequency: "monthly", priority: 0.7 },
  ];

  const postRoutes: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${site.url}/blog/${post.slug}`,
    lastModified: post.date,
    changeFrequency: "yearly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...postRoutes];
}
