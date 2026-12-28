import type { Book } from "./common.ts";

// Only call for an eligible title or a non-empty home, on the configured public origin.
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function metadata(origin: string, book?: Book) {
  const brand = "كويتي بوكس",
    root = origin + "/";
  const url = book ? root + "books/" + book.id + "/" : root;
  const title = book
    ? book.title + " | " + brand
    : "كتب المنهج الكويتي | " + brand;
  const summary = book
    ? book.title +
      " للصف " +
      book.grade +
      "، الفصل " +
      book.semester +
      "، طبعة " +
      book.edition
    : "تصفّح الكتب حسب الصف والمادة والفصل واقرأها أو نزّلها دون إنشاء حساب.";
  const graph = book
    ? [
        {
          "@type": "Book",
          name: book.title,
          bookEdition: book.edition,
          numberOfPages: book.pages,
          url,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: brand, item: root },
            { "@type": "ListItem", position: 2, name: book.title, item: url },
          ],
        },
      ]
    : [
        {
          "@type": "WebSite",
          name: brand,
          alternateName: "Kuwaiti Books",
          inLanguage: "ar-KW",
          url,
        },
      ];
  const og = {
    type: book ? "book" : "website",
    title,
    description: summary,
    site_name: brand,
    locale: "ar_KW",
    url,
    image: root + "brand/icon-512.png",
    "image:alt": brand,
  };
  // JSON in raw-text script elements must never contain the start of a closing tag.
  const json = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  })
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026");
  return (
    '<link rel="canonical" href="' +
    escape(url) +
    '">' +
    Object.entries(og)
      .map(
        ([k, v]) =>
          '<meta property="og:' + k + '" content="' + escape(v) + '">',
      )
      .join("") +
    '<script type="application/ld+json">' +
    json +
    "</script>"
  );
}
