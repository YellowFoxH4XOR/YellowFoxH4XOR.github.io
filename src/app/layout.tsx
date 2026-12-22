import type { Metadata, Viewport } from "next";
import { Familjen_Grotesk, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { ScrollToTop } from "@/components/scroll-to-top";
import { site } from "@/lib/site";
import { pageAlternates } from "@/lib/page-metadata";

// Headings and body text.
const familjen = Familjen_Grotesk({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Code only.
const splineMono = Spline_Sans_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} | ${site.role}`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  keywords: [...site.keywords],
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  publisher: site.name,
  alternates: pageAlternates("/"),
  openGraph: {
    title: `${site.name} | ${site.role}`,
    description: site.description,
    url: site.url,
    siteName: site.name,
    locale: site.locale,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} | ${site.role}`,
    description: site.description,
    creator: site.twitterHandle,
  },
  // Encourage rich snippets / large image previews in search and AI cards.
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    // Explicit SVG preference plus Next's fingerprinted app/favicon.ico fallback.
    // Version the replacement assets so cached older icons are not reused.
    icon: [{ url: "/icon.svg?v=yellow-fox", type: "image/svg+xml", sizes: "any" }],
    apple: "/favicon/apple-touch-icon.png?v=yellow-fox",
  },
  manifest: "/favicon/site.webmanifest",
};

// Tints mobile browser chrome (address bar) to the signal yellow. Matches the
// PWA manifest theme_color and the homepage opening in both themes.
export const viewport: Viewport = {
  themeColor: "#f8c20d",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${familjen.variable} ${splineMono.variable} h-full antialiased`}
    >
      <body className="relative flex min-h-full flex-col bg-background text-foreground">
        {/* Keyboard skip link — hidden until focused. */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:border focus:border-border focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg"
        >
          Skip to content
        </a>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Navbar />
          <main
            id="main-content"
            tabIndex={-1}
            className="site-main site-wrap flex-1"
          >
            {children}
          </main>
          <Footer />
          <ScrollToTop />
        </ThemeProvider>
      </body>
    </html>
  );
}
