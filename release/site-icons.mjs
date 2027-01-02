// Stable same-origin paths for both the public site and the protected console.
// Declare the large square PNG first. Keep the existing ICO for legacy clients.
export const siteIcons = [
  { rel: "icon", href: "/favicon.png", sizes: "192x192", type: "image/png" },
  {
    rel: "icon",
    href: "/favicon-96x96.png",
    sizes: "96x96",
    type: "image/png",
  },
  {
    rel: "shortcut icon",
    href: "/favicon.ico",
    sizes: "16x16 32x32 48x48",
    type: "image/x-icon",
  },
  {
    rel: "apple-touch-icon",
    href: "/apple-touch-icon.png",
    sizes: "180x180",
    type: "image/png",
  },
];

export const iconLinks = siteIcons
  .map(
    ({ rel, href, sizes, type }) =>
      `<link rel="${rel}" href="${href}" sizes="${sizes}" type="${type}">`,
  )
  .join("");
