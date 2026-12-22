import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { site } from "@/lib/site";
import { getAllPosts, type PostMeta } from "@/lib/blog";
import { getAllTechBlogs, getCompanies } from "@/lib/tech-blogs";
import { formatDate } from "@/lib/utils";
import { postCategory } from "@/lib/post-topics";
import { books, experience, projects, resumePdfUrl } from "@/lib/content";
import { JsonLd } from "@/components/json-ld";
import { HomeHero } from "@/components/home-hero";
import { PlatformMap } from "@/components/platform-map";
import { DeckleGrain } from "@/components/deckle-grain";
import { personSchema, websiteSchema } from "@/lib/seo";

function PostMetadata({ post }: { post: PostMeta }) {
  return (
    <p className="post-meta">
      <span>{postCategory(post.tags)}</span>
      <time dateTime={post.date}>{formatDate(post.date)}</time>
      <span>{post.readingTime}</span>
    </p>
  );
}

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function HomePage() {
  const posts = getAllPosts();
  const [featured, ...rest] = posts;
  const vllm = projects.find((project) => project.name === "vLLM")!;
  const omnigent = projects.find((project) => project.name === "Omnigent")!;
  const deckle = projects.find((project) => project.name === "Deckle")!;
  const grainPost = posts.find((post) => post.slug === "rendering-deckle-paper-grain");
  const articles = getAllTechBlogs();
  // One recent article per source, so a busy feed can't fill the whole list.
  const seen = new Set<string>();
  const recentReading = articles
    .filter(({ companySlug }) => !seen.has(companySlug) && seen.add(companySlug))
    .slice(0, 5);

  return (
    <div className="portfolio-home">
      <JsonLd data={personSchema()} />
      <JsonLd data={websiteSchema()} />
      <HomeHero />

      <section className="platform band" id="work" data-od-id="platform" aria-labelledby="work-heading">
        <div className="site-wrap">
          <h2 id="work-heading">The platform I built at Commonwealth Bank</h2>
          <p className="lead">
            It’s a desktop workspace that brings three coding agents together.
            More than 200 engineers use it.
          </p>
          <PlatformMap />
        </div>
      </section>

      <section className="rewrite band" data-od-id="telemetry" aria-labelledby="rewrite-heading">
        <div className="site-wrap">
          <h2 id="rewrite-heading">I replaced 45 pods with one Rust service</h2>
          <div className="rewrite-figure" role="img" aria-label="45 collector pods became one service">
            <div className="rewrite-pods">{Array.from({ length: 45 }, (_, index) => <span key={index} style={{ "--i": index } as CSSProperties} />)}</div>
            <div className="rewrite-service" />
          </div>
          <p className="lead">
            It takes in the bank’s network traffic data. The rewrite freed about
            40 CPU cores and 285 GiB of memory, and stopped data going missing
            without warning.
          </p>
          <div className="rewrite-more">
            <div>
              <h3>Encryption for Temporal</h3>
              <p>I built the Go service that encrypts every workflow before it leaves the bank. More than 750 developers use the platform.</p>
            </div>
            <div>
              <h3>AI models on the bank’s own hardware</h3>
              <p>I co-developed the Kubernetes platform for 168 GPUs. It’s a proof of concept today.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="history band" data-od-id="work-history" aria-labelledby="history-heading">
        <div className="site-wrap">
          <h2 id="history-heading">Where I’ve worked</h2>
          <ol>
            {experience.map((job) => (
              <li key={job.company}>
                <h3>{job.company}</h3>
                <p>{job.result}</p>
                <p className="history-dates">{job.period}</p>
              </li>
            ))}
          </ol>
          <div className="action-row">
            <Link className="primary-link" href="/resume">Read my resume</Link>
            <a className="text-link" href={resumePdfUrl} download>Download the PDF</a>
          </div>
        </div>
      </section>

      <section className="patch band" data-od-id="open-source" aria-labelledby="patch-heading">
        <div className="site-wrap">
          <h2 id="patch-heading">I fixed how vLLM reads image sizes</h2>
          <div className="patch-grid">
          <div className="patch-lead">
            <p className="lead">
              vLLM runs AI models. It read some 640 × 480 images as 3 pixels
              wide, so it counted the image wrong and the request failed.
            </p>
            <a className="text-link" href={vllm.url} {...external}>Read the merged fix</a>
          </div>
          <figure className="patch-figure">
            <div className="patch-before">
              <div className="patch-sliver" role="img" aria-label="A strip 3 pixels wide and 640 pixels tall" />
              <p className="patch-size">Before: <span>3 × 640</span></p>
              <code>_, h, w = image.shape</code>
            </div>
            <div className="patch-after">
              <svg className="patch-picture" viewBox="0 0 640 480" role="img" aria-label="A picture at its correct size, 640 by 480 pixels">
                <rect width="640" height="480" fill="var(--ink)" />
                <circle cx="446" cy="168" r="84" fill="var(--signal)" />
                <path d="M0 366 176 176l138 150 92-88 234 206v36H0Z" fill="oklch(0.62 0.11 262)" />
                <path d="M0 430 210 322l164 84 122-54 144 62v66H0Z" fill="oklch(0.42 0.1 266)" />
              </svg>
              <p className="patch-size">After: <span>640 × 480</span></p>
              <code>h, w = image.shape[0], image.shape[1]</code>
            </div>
            <figcaption>The same image before and after the fix, drawn to scale.</figcaption>
          </figure>
          <div className="patch-more">
            <p>I also have three merged changes in {omnigent.name}.</p>
            <ul>
              {omnigent.patches?.map((patch) => (
                <li key={patch.href}><a className="text-link" href={patch.href} {...external}>{patch.label}</a></li>
              ))}
            </ul>
          </div>
          </div>
        </div>
      </section>

      <section className="studio band on-night" id="studio" data-od-id="kelvanic-studio" aria-labelledby="studio-heading">
        <div className="studio-grid site-wrap">
          <div>
            <h2 id="studio-heading">Deckle gives your Mac a paper texture</h2>
            <p className="lead">
              I built this menu-bar app with SwiftUI and AppKit. It’s free,
              open source and notarized by Apple.
            </p>
            <DeckleGrain />
            <div className="action-row">
              <a className="primary-link" href={deckle.url} {...external}>Get Deckle</a>
              {grainPost && <Link className="text-link" href={`/blog/${grainPost.slug}`}>How the grain is made</Link>}
            </div>
            <p className="studio-note">
              Deckle is a product of{" "}
              <a className="underline underline-offset-4" href={site.studio.url} {...external}>{site.studio.name}</a>, my software studio.
            </p>
          </div>
          <ul className="studio-screens" aria-label="Deckle screens">
            <li>
              <Image
                src="/images/deckle-library.png"
                width={740}
                height={1132}
                alt="Deckle’s paper library with light and dark papers, filters and swatches"
                sizes="(max-width: 760px) 76vw, 350px"
              />
            </li>
            <li>
              <Image
                src="/images/deckle-desk.png"
                width={740}
                height={1408}
                alt="Deckle’s main window with paper intensity, matte finish and saved desk setups"
                sizes="(max-width: 760px) 76vw, 350px"
              />
            </li>
          </ul>
        </div>
      </section>

      <section className="writing-home band" data-od-id="latest-writing" aria-labelledby="writing-heading">
        <div className="site-wrap">
          <h2 id="writing-heading">Latest writing</h2>
          {featured ? (
            <>
              <article className="writing-feature">
                <Link className="post-title-link" href={`/blog/${featured.slug}`}><h3>{featured.title}</h3></Link>
                <p className="lead">{featured.excerpt}</p>
                <Link className="primary-link" href={`/blog/${featured.slug}`}>Read the essay</Link>
              </article>
              <div className="writing-more">
                {rest.slice(0, 4).map((post) => (
                  <article key={post.slug}>
                    <h3><Link href={`/blog/${post.slug}`}>{post.title}</Link></h3>
                    <PostMetadata post={post} />
                  </article>
                ))}
              </div>
              <Link className="text-link" href="/blog">See all {posts.length} essays</Link>
            </>
          ) : (
            <p>No essays yet. Check back soon.</p>
          )}
        </div>
      </section>

      <section className="books-home band" data-od-id="home-bookshelf" aria-labelledby="books-heading">
        <div className="site-wrap">
          <div className="books-intro">
            <h2 id="books-heading">Books that shaped my thinking</h2>
            <Link className="text-link" href="/bookshelf">Open the bookshelf</Link>
          </div>
          <ul className="book-row">
            {books.map((book, index) => (
              <li key={book.title}>
                <Link href={`/bookshelf#book-${index + 1}`}>
                  <Image
                    src={book.cover}
                    width={book.width}
                    height={book.height}
                    alt=""
                    sizes="(max-width: 760px) 30vw, 190px"
                  />
                  <h3>{book.title}</h3>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band" data-od-id="home-reading-room" aria-labelledby="reading-heading">
        <div className="reading-home site-wrap">
          <h2 id="reading-heading">What other teams are writing</h2>
          <p className="lead">
            I follow {getCompanies(articles).length} engineering blogs and AI
            research feeds. You can search all {articles.length.toLocaleString("en-US")} articles.
          </p>
          <ul className="reading-list">
            {recentReading.map((entry) => (
              <li key={entry.url}>
                <a href={entry.url} {...external}>
                  <span className="reading-source">{entry.company}</span>
                  <span className="reading-title">{entry.title}</span>
                </a>
              </li>
            ))}
          </ul>
          <Link className="primary-link" href="/tech-blogs">Open the reading room</Link>
        </div>
      </section>
    </div>
  );
}
