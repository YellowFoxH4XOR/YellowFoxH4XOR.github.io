import Image from "next/image";
import { site } from "@/lib/site";

export function HomeHero() {
  return (
    <section className="opening on-signal" data-od-id="home-introduction" aria-labelledby="home-heading">
      <div className="opening-grid site-wrap">
        <h1 id="home-heading">
          {site.headline.map((line) => <span key={line}>{line}{" "}</span>)}
        </h1>
        <div className="opening-next">
          <p>I’m {site.name}, a senior platform engineer at Commonwealth Bank.</p>
          <a className="primary-link" href="#work">See my work</a>
        </div>
        <figure className="portrait">
          <Image
            src="/images/profile-portrait.jpg"
            width={1120}
            height={1493}
            alt={`${site.name} at night in front of the lit Eiffel Tower`}
            preload
            sizes="(max-width: 860px) 100vw, (max-width: 1440px) 36vw, 480px"
          />
        </figure>
      </div>
    </section>
  );
}
