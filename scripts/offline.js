// Дополнительная автономная копия. dist для Pages остаётся неизменным.
import { readFileSync, writeFileSync } from "node:fs";
import { flowers } from "../src/catalog.js";
const read = (path) => readFileSync("dist/" + path, "utf8");
const data = (path, type) =>
  "data:" + type + ";base64," + readFileSync("dist/" + path).toString("base64");
const images = Object.fromEntries(
  flowers.map((f) => [f.id, data(f.image, "image/webp")]),
);
for (const key of ["planet", "bouquet", "water"])
  images[key] = data("flowers/" + key + ".webp", "image/webp");
let html = read("index.html");
html = html.replace("./flowers/planet.webp", () => images.planet);
html = html.replace(
  /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,
  (_, path) => {
    const css = read(path).replace(
      /url\(\.?\/?([^()]+\.woff2)\)/g,
      (_, name) => "url(" + data("assets/" + name, "font/woff2") + ")",
    );
    return "<style>" + css + "</style>";
  },
);
html = html.replace(
  /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,
  (_, path) => {
    const js = read(path);
    if (/import\.meta|<\/script/i.test(js))
      throw Error("Проверьте автономную сборку");
    return (
      '<script type="module">globalThis.plannerImages=' +
      JSON.stringify(images) +
      ";\n" +
      js +
      "</script>"
    );
  },
);
if (
  html.includes("./assets/") ||
  !html.includes("data:font/woff2") ||
  !html.includes("globalThis.plannerImages=")
)
  throw Error("Не все ресурсы встроены");
writeFileSync(
  "Petit-Planet.html",
  html.replace(
    "</html>",
    "<!--" + read("NOTICE.txt").replaceAll("--", "—") + "--></html>",
  ),
);
