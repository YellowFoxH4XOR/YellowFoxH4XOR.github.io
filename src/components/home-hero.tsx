import { site } from "@/lib/site";
import { GatewayScene } from "@/components/gateway-scene";

export function HomeHero() {
  return (
    <section className="opening on-signal" data-od-id="home-introduction" aria-labelledby="home-heading">
      <GatewayScene />
      <div className="opening-grid site-wrap">
        <h1 id="home-heading">
          {site.headline.map((line) => <span key={line}>{line}{" "}</span>)}
        </h1>
        <div className="opening-next">
          <p>I’m {site.name}, a senior platform engineer at Commonwealth Bank.</p>
          <a className="primary-link" href="#work">See my work</a>
        </div>
      </div>
    </section>
  );
}
