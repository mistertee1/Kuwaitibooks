import { cpSync } from "node:fs";
for (const [name, destination] of [
  ["standard_fonts", "pdf-fonts"],
  ["cmaps", "cmaps"],
  ["LICENSE", "pdfjs-LICENSE.txt"],
]) {
  cpSync("node_modules/pdfjs-dist/" + name, "dist/" + destination, {
    recursive: true,
  });
}
