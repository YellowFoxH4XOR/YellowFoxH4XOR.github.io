import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { navLinks } from "@/lib/site";

export default function NotFound() {
  return (
    <div>
      <PageHeader
        title="Page not found"
        deck={<p>This address doesn’t exist, or the page has moved. Try one of these instead.</p>}
        action={<Link href="/" className="primary-link">Go to the homepage</Link>}
      />
      <nav aria-label="Everywhere else">
        <ul>
          {navLinks.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="link-sweep inline-flex min-h-12 items-center text-title font-semibold">{link.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
