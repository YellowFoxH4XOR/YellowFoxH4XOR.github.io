---
title: "Next.js and Astro on Coolify Behind Cloudflare, with 301s at the Edge"
date: "2026-12-16"
excerpt: "Next.js standalone and Astro on nginx via Coolify, with 301 redirects answered at Cloudflare's edge and no secrets in either repo."
tags: ["systems", "backend", "devops", "coolify", "cloudflare", "nextjs", "astro"]
---

Two small sites of mine deploy through [Coolify](https://coolify.io/docs), with Cloudflare in
front of both: this one, [akshatkatiyar.com](https://akshatkatiyar.com) (Next.js), and
[kelvanic.com](https://kelvanic.com/products/deckle/) (Astro, static output served by nginx).
They are different enough — a Node server versus a folder of files — that the contrast is the
useful part. This post covers what each container does, what Coolify needs from it, which
redirects Cloudflare answers and why, and how to keep both repos free of secrets.

I'm writing from the two repositories' Dockerfiles and READMEs, the vendors' documentation,
and `curl -I` checks I ran against the public sites on 16 December 2026. Anything that
describes behaviour I haven't observed, I've marked as reading the config rather than
testing it. No server addresses, tokens or dashboard screenshots appear here, and none are
needed to follow along.

```text
visitor ──▶ Cloudflare (DNS proxied, TLS, redirect rules)
              │
              ▼
        Coolify proxy (TLS, hostname routing)
          ├──▶ container A: Next.js standalone, :3000   (akshatkatiyar.com)
          └──▶ container B: nginx serving dist/, :80    (kelvanic.com)
```

## Site A: Next.js `output: "standalone"`

The app sets `output: "standalone"` in `next.config.ts`. Per the
[Next.js docs](https://nextjs.org/docs/app/api-reference/config/next-config-js/output), that
makes `next build` trace what the server needs and emit a self-contained `.next/standalone`
folder, with a minimal `server.js` you can run instead of `next start`. Three behaviours from
those docs explain most of the Dockerfile:

- **The standalone folder doesn't include `public/` or `.next/static`.** The docs say these
  should ideally be served by a CDN, but you can copy them in so `server.js` serves them.
  The runner stage does exactly that.
- **`PORT` and `HOSTNAME` are environment variables.** The image sets `PORT=3000` and
  `HOSTNAME=0.0.0.0`.
- **Request-time files must be in the trace or copied.** This site's global search reads a
  committed JSON snapshot at request time. A comment in the Dockerfile explains the explicit
  `COPY` of that folder into the runner, so no network fetch is added to the server.

The Dockerfile is three stages — install dependencies, build, run — and the final image runs
as a non-root user. It ends with a health check that requests `http://127.0.0.1:3000/` with
`wget`, which is present in Alpine's busybox.

### What Coolify needs from it

Coolify's [Dockerfile build pack](https://coolify.io/docs/applications/build-packs/dockerfile)
builds the image from the repo and then wraps the container with domains, environment
variables and health checks. Its documented requirements line up with the image:

- Set **Ports Exposes** to the internal port (3000). The process **must listen on `0.0.0.0`**,
  not only `127.0.0.1`, for the proxy to reach it. That's why `HOSTNAME=0.0.0.0` matters;
  bound to loopback, the container is healthy from inside and unreachable from outside.
- **Health checks have precedence rules.** If the dashboard Healthcheck is enabled, it replaces
  the image's Dockerfile `HEALTHCHECK`; to use the Dockerfile's, disable the dashboard one and
  redeploy. With Traefik as the proxy, an unhealthy container is removed from routing and
  requests can return `404 Not Found` or `No available server`
  ([health checks](https://coolify.io/docs/knowledge-base/health-checks)). Either way the final
  image needs `curl` or `wget` inside it, because the check runs inside the container.
- **Build-time variables.** The one variable this site needs, `NEXT_PUBLIC_SITE_URL`, is a
  *build argument*: Next.js inlines `NEXT_PUBLIC_` variables into the bundle at `next build`
  time, and the docs warn they stay frozen to the build's value
  ([environment variables](https://nextjs.org/docs/app/guides/environment-variables)). A
  runtime-only variable won't update prerendered pages, which is why the README says to mark it
  as build-time in Coolify and the Dockerfile declares the `ARG`.

## Site B: Astro static output on nginx

The Astro site has no server. `npm run build` writes `dist/`, and the second Docker stage
copies it into `nginx:1.27-alpine`. This is close to the pattern in
[Astro's own Docker recipe](https://docs.astro.build/en/recipes/docker/) (build in Node, serve
from nginx on port 80), plus a hand-written `nginx.conf`:

```nginx
location /_astro/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}
location ~* \.html$ {
    add_header Cache-Control "no-cache";
}
location / {
    try_files $uri $uri/ =404;
}
```

Reading that config, a few things are worth knowing.

**Fingerprinted assets can be cached forever; HTML can't.** Astro's bundled assets under
`/_astro/` carry content hashes in their names (for example `schema.B2HLy8LW.css` in the live
page), so a changed file gets a new URL and `immutable` is safe. HTML keeps the same URL across
deploys, so it needs revalidation.

**The `.html` rule also catches directory URLs.** A request for `/products/deckle/` doesn't
end in `.html`. But nginx documents that using an index file causes an internal redirect, and
that the request can be processed in a different location
([`index`](http://nginx.org/en/docs/http/ngx_http_index_module.html)): the request becomes
`/products/deckle/index.html`, and the regex location matches it. Without that detail the
`no-cache` rule looks like it would miss every pretty URL.

**`add_header` has inheritance rules.** Headers are inherited from an outer level only if the
current level defines none ([`add_header`](http://nginx.org/en/docs/http/ngx_http_headers_module.html)).
That's harmless here because nothing is set at the `server` level, but it bites the moment you
add a security header at `server` level and a `Cache-Control` in a `location`.

**Two small config details.** `gzip_types` doesn't need `text/html`: nginx always compresses
it when gzip is on. And the health check hits `127.0.0.1` rather than `localhost`. The server
has `listen 80;`, which nginx treats as an IPv4 wildcard (IPv6 would need `listen [::]:80;`), so
addressing IPv4 explicitly avoids depending on how `localhost` resolves. That last point is my
reading of the config, not something I tested.

On the Coolify side it's the same Dockerfile build pack with the exposed port set to 80. Coolify
also has a separate Static build pack, but a Dockerfile gives control over the nginx config.

## 301s belong at the edge

Several redirects exist because of how these sites changed shape: `www` variants, an old
`projects.` subdomain, an old product path. Where should they live? Here's what I observed on
16 December 2026:

| Request | Result |
| --- | --- |
| `http://akshatkatiyar.com/` | `301` → `https://akshatkatiyar.com/` |
| `https://www.akshatkatiyar.com/blog/` | `301` → `https://akshatkatiyar.com/blog/` |
| `https://www.kelvanic.com/products/deckle/` | `301` → `https://kelvanic.com/products/deckle/` |
| `https://projects.akshatkatiyar.com/` | `301` → `https://kelvanic.com/` |
| `https://kelvanic.com/projects/deckle` | `301` → `https://kelvanic.com/products/deckle/` |
| `https://akshatkatiyar.com/tech-blogs/page/1` | **`308`** → `/tech-blogs` |

The last row is the interesting one, and it's a Next.js redirect declared in `next.config.ts`.
Next.js's `redirects()` uses 308 for `permanent: true` and 307 for temporary
([docs](https://nextjs.org/docs/app/api-reference/config/next-config-js/redirects)), because
the older 301 and 302 let some clients change a `POST` into a `GET`. For navigation links that
distinction doesn't matter to Google, which lists both 301 and 308 as permanent redirects
([Google's redirect guide](https://developers.google.com/search/docs/crawling-indexing/301-redirects)).
But if you're asked for "301s", you need to know which layer is answering.

Why I put host and path moves at Cloudflare rather than in either app:

1. **Neither app can answer for the old hostnames.** A container never sees a request for a
   hostname that isn't routed to it. The first five rows look Cloudflare-generated rather than
   origin-generated: the Next site's 200 responses carry `x-powered-by: Next.js` and
   `content-type: text/html; charset=utf-8`, the Astro site's carry a bare `text/html`, and the
   redirect responses have neither (they say `text/html; charset=UTF-8`). That's an inference
   from headers, but it matches the Astro site's README, which says the old hosts and paths are
   301-redirected by Cloudflare redirect rules.
2. **Astro's configured redirects aren't HTTP redirects for static builds.** The Astro docs say
   that `astro build` outputs HTML files with a meta refresh tag by default, and that "if
   building to HTML files the status code is not used by the server". Google lists a 0-second
   meta refresh as a permanent signal, but server-side redirects are the form it's most likely
   to interpret correctly, and HTTP clients such as `curl` don't follow meta refresh. The Astro
   config still has a `redirects` entry for the old product path; on a static build that yields
   a page, and the Cloudflare rule is what produces the 301.
3. **A changed canonical tag is not a redirect.** The Next site's README makes the same point
   for the `www` host.

In Cloudflare, these are [Single Redirects](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/)
(shown as Redirect Rules in the dashboard). Two details from the docs matter. Rules apply only
to traffic for hostnames that are **proxied** through Cloudflare, and Cloudflare **evaluates
rules in order and applies the first match**, so specific rules must sit above general ones.
Cloudflare's own example for `www` → apex is a wildcard rule: request URL `https://www.*`,
target `https://${1}`, status `301`, "Preserve query string" on.

## What Cloudflare does to the responses

Two header observations from the same day, because the edge can change what your origin said:

- **The Next site's HTML** comes back with `cache-control: s-maxage=31536000` and
  `cf-cache-status: DYNAMIC`. Cloudflare's [default caching](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/)
  is by file extension and doesn't cache HTML by default, so each page request goes to the
  origin, where Next's own prerender cache answers (`x-nextjs-cache: HIT`).
- **The Astro site's HTML** returned `cache-control: max-age=3600` and
  `cf-cache-status: HIT` even though `nginx.conf` set `no-cache` for HTML. A Cloudflare rule
  allowed a day at the edge and an hour in the browser. A new container could be healthy while
  readers still saw yesterday's page. The homepage and product page now have a two-minute
  edge TTL and respect the origin's browser policy. The hashed assets keep their separate rule.

The general lesson: **the `curl -I` against the public hostname is the ground truth**, not the
`add_header` lines in your repo.

## Keeping secrets out of both repos

Both sites serve public content with nothing to log into, so most of the discipline is about
not letting convenience leak things.

- **`NEXT_PUBLIC_*` is public by design.** It gets inlined into JavaScript sent to browsers.
  The site's only such value is its canonical URL.
- **Don't put credentials in the Dockerfile or image layers.** Coolify's Dockerfile docs say
  exactly that, and recommend Docker BuildKit secrets for sensitive build-time values such as a
  private-package token. Neither Dockerfile here needs one.
- **Standalone output copies some env files.** The Next.js docs say a build that loads `.env`
  or `.env.production` puts a copy in `.next/standalone`, where `server.js` reads it as
  defaults, and advise keeping only non-secret defaults there. This repo's `.dockerignore`
  excludes `.env*.local` but not plain `.env` files. There's no `.env` in the repo, so nothing
  leaks today, but excluding `.env*` outright is the safer rule.
- **Infrastructure identifiers stay out of the docs.** The READMEs say "point DNS at the
  server" without naming an address. API tokens for Cloudflare or Coolify, if you use them,
  belong in a secret manager scoped to the minimum zone and permission, not in the repo.
- **Redirect rules are configuration, not secrets.** They're safe to describe publicly, as above.

## A short verification checklist

After any change to DNS, Coolify domains, redirect rules or nginx config:

```sh
curl -sI http://example.com/                  # expect 301 to https, answered by the edge
curl -sI https://www.example.com/some/path    # expect 301 to the apex, path preserved
curl -sI https://example.com/old-path         # expect the redirect you wrote, with the right status
curl -sI https://example.com/ | grep -i -E 'cache-control|cf-cache-status|server'
```

and in Coolify, confirm the container is healthy and listens on `0.0.0.0` on the port you
exposed.

## Takeaways

- Match the image to the artifact: a Node server needs its static assets copied in and its bind
  address set; a static site needs a tiny web server and a cache policy.
- Put hostname and path redirects where they can be answered before the origin, and check which
  status code each layer emits: Next.js sends 308, Astro static builds don't send HTTP redirects
  at all, and Cloudflare Redirect Rules let you choose.
- Trust the response headers at the public hostname over the origin's config.
- Treat "no secrets" as a build-pipeline property: check what `COPY`, `.dockerignore` and
  framework output copy, not just what the code references.

The Astro site is the product page for [Deckle](https://kelvanic.com/products/deckle/), a macOS
app I write about in [how its paper grain is rendered](/blog/rendering-deckle-paper-grain) and
[lessons from shipping it](/blog/lessons-shipping-native-macos-app-deckle).
