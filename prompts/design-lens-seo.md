# Design Lens: SEO and Meta

Check how the surface presents itself to search engines and link previews. In a review, check the diff and whatever it affects; in an audit, the built output and, when the spec gives a live URL, the live site with `curl`. Report as `prompts/design-lens-findings.md` says.

- **Head:** `<html lang>`; a `<title>` of about 60 characters or fewer that names the product and what it does; a meta description of about 120 to 160 characters; viewport; a `rel="canonical"` to the one canonical host.
- **Sharing:** Open Graph (`og:title`, `og:description`, `og:url`, `og:image` with its size) and Twitter card tags; a missing share image is a finding with its expected size (1200 x 630).
- **Hosts and status codes:** one canonical host; the other (www or apex) and `http://` redirect to it with a permanent 301 or 308 that keeps path and query; an unknown path answers 404, not a soft 200.
- **Crawling:** `robots.txt` allows the pages meant to be indexed; a `sitemap.xml` exists when the site has more than one page, or is reported as optional for one page.
- **Rendering:** when the served HTML has an empty app root and the content exists only after JavaScript, report it: Google renders it, but other crawlers and link-preview bots see an empty page. The fix (pre-rendering at build time) is a build change and is reported as needing the user's decision.
- **Measures:** when Lighthouse is already installed, run its SEO and performance categories on the built output or the live URL and quote the scores and failing audits; do not download it.

Each finding quotes the tag, header or status code observed and the command that showed it.
