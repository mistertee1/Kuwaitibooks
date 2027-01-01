// All bytes are assembled locally. Keep a printable copy of the exact preview
// (JPEG pages) and a separate editable Word document using Unicode runs.
const enc = (s) => new TextEncoder().encode(s);
const bytes = (part) => (typeof part === "string" ? enc(part) : part);
const join = (parts) => {
  let i = 0;
  const out = new Uint8Array(parts.reduce((n, a) => n + a.length, 0));
  for (const a of parts) {
    out.set(a, i);
    i += a.length;
  }
  return out;
};
export function pdf(count, draw) {
  const parts = [],
    offsets = [0];
  let pos = 0;
  function push(v) {
    const b = bytes(v);
    parts.push(b);
    pos += b.length;
  }
  function object(...values) {
    offsets.push(pos);
    push(offsets.length - 1 + " 0 obj\n");
    values.forEach(push);
    push("\nendobj\n");
  }
  push("%PDF-1.4\n%âãÏÓ\n");
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object(
    "<< /Type /Pages /Count " +
      count +
      " /Kids [" +
      Array.from({ length: count }, (_, i) => 3 + i * 3 + " 0 R").join(" ") +
      "] >>",
  );
  for (let i = 0; i < count; i++) {
    const canvas = draw(i),
      jpg = Uint8Array.from(
        atob(canvas.toDataURL("image/jpeg", 0.94).split(",")[1]),
        (c) => c.charCodeAt(0),
      );
    const ref = 4 + i * 3,
      op = "q 595 0 0 842 0 0 cm /Im Do Q";
    object(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im " +
        ref +
        " 0 R >> >> /Contents " +
        (ref + 1) +
        " 0 R >>",
    );
    object(
      "<< /Type /XObject /Subtype /Image /Width " +
        canvas.width +
        " /Height " +
        canvas.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        jpg.length +
        " >>\nstream\n",
      jpg,
      "\nendstream",
    );
    object("<< /Length " + op.length + " >>\nstream\n", op, "\nendstream");
  }
  const end = pos;
  push("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  offsets
    .slice(1)
    .forEach((n) => push(String(n).padStart(10, "0") + " 00000 n \n"));
  push(
    "trailer\n<< /Size " +
      offsets.length +
      " /Root 1 0 R >>\nstartxref\n" +
      end +
      "\n%%EOF\n",
  );
  return new Blob(parts, { type: "application/pdf" });
}
const u16 = (x) => new Uint8Array([x, x >>> 8]),
  u32 = (x) => join([u16(x), u16(x >>> 16)]);
function zip(files) {
  const blocks = [],
    index = [];
  let offset = 0;
  for (const [file, contents] of Object.entries(files)) {
    const data = bytes(contents),
      name = enc(file);
    let crc = -1;
    for (const b of data) {
      crc ^= b;
      for (let i = 0; i < 8; i++)
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const hdr = join([
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(33),
      u32(~crc),
      u32(data.length),
      u32(data.length),
      u16(name.length),
      u16(0),
    ]);
    const local = join([u32(0x04034b50), hdr, name, data]);
    blocks.push(local);
    index.push(
      join([
        u32(0x02014b50),
        u16(20),
        hdr,
        new Uint8Array(10),
        u32(offset),
        name,
      ]),
    );
    offset += local.length;
  }
  const central = join(index);
  return new Blob(
    [
      ...blocks,
      central,
      u32(0x06054b50),
      u32(0),
      u16(index.length),
      u16(index.length),
      u32(central.length),
      u32(offset),
      u16(0),
    ],
    {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    },
  );
}
const xml = (t) =>
  t
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export function word(pages, en, color, png, dimensions) {
  const base = "http://schemas.openxmlformats.org/",
    rel = base + "officeDocument/2006/relationships",
    wrap = (t) =>
      '<Relationships xmlns="' +
      base +
      'package/2006/relationships">' +
      t +
      "</Relationships>";
  const file = {
    "[Content_Types].xml":
      '<Types xmlns="' +
      base +
      'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    "_rels/.rels": wrap(
      '<Relationship Id="rId1" Type="' +
        rel +
        '/officeDocument" Target="word/document.xml"/>',
    ),
  };
  if (png) {
    file["word/media/picture.png"] = png;
    file["word/_rels/document.xml.rels"] = wrap(
      '<Relationship Id="rPic" Type="' +
        rel +
        '/image" Target="media/picture.png"/>',
    );
  }
  const width = dimensions?.width || 3900000,
    height = Math.round(width * (dimensions?.ratio || 380 / 960));
  const picture =
    '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="' +
    width +
    '" cy="' +
    height +
    '"/><wp:docPr id="1" name="Illustration"/><a:graphic><a:graphicData uri="' +
    base +
    'drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="picture.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rPic"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' +
    width +
    '" cy="' +
    height +
    '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  const body = pages
    .map((rows) =>
      rows
        .map(({ text, heading, image, center }) =>
          image
            ? picture
            : "<w:p><w:pPr>" +
              (en ? "" : "<w:bidi/>") +
              '<w:spacing w:after="105"/><w:jc w:val="' +
              (center ? "center" : en ? "left" : "right") +
              '"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:cs="Arial"/>' +
              (heading
                ? '<w:b/><w:bCs/><w:color w:val="' + color.slice(1) + '"/>'
                : "") +
              '<w:sz w:val="' +
              (heading ? 29 : 24) +
              '"/><w:szCs w:val="' +
              (heading ? 29 : 24) +
              '"/>' +
              (en ? "" : "<w:rtl/>") +
              '</w:rPr><w:t xml:space="preserve">' +
              xml(text) +
              "</w:t></w:r></w:p>",
        )
        .join(""),
    )
    .join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  file["word/document.xml"] =
    '<w:document xmlns:w="' +
    base +
    'wordprocessingml/2006/main" xmlns:r="' +
    rel +
    '" xmlns:wp="' +
    base +
    'drawingml/2006/wordprocessingDrawing" xmlns:a="' +
    base +
    'drawingml/2006/main" xmlns:pic="' +
    base +
    'drawingml/2006/picture"><w:body>' +
    body +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="960" w:bottom="960" w:left="1040" w:right="1040"/></w:sectPr></w:body></w:document>';
  return zip(file);
}
