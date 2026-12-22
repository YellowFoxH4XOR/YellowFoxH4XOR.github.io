import { site, socialLinks } from "@/lib/site";

export function Footer() {
  return (
    <footer className="site-footer" data-print-hide>
      <div className="site-wrap">
      <section
        className="contact"
        id="contact"
        data-od-id="contact"
        aria-labelledby="contact-heading"
      >
        <h2 id="contact-heading">Let’s compare notes</h2>
        <p>Email me about platforms, a tricky systems problem, or something you’re building.</p>
        <a className="email-link" href={`mailto:${site.email}`}>{site.email}</a>
      </section>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {site.name}</span>
        <nav className="contact-social" aria-label="Elsewhere">
          {socialLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              {...(link.href.startsWith("http")
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
            >
              {link.icon === "newsletter" ? "RSS" : link.label}
            </a>
          ))}
        </nav>
      </div>
      </div>
    </footer>
  );
}
