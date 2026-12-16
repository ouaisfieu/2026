// Associe chaque marqueur (annotations.json) à la page qui contient le passage.
import fs from "node:fs";
import path from "node:path";

const DIRS = { rapport: "src/rapport", "dossier-a": "src/dossiers/a", "dossier-b": "src/dossiers/b" };

export default function () {
  const { items } = JSON.parse(fs.readFileSync("src/_data/annotations.json", "utf8"));
  const pages = {};
  for (const [doc, dir] of Object.entries(DIRS)) {
    pages[doc] = fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => {
      const text = fs.readFileSync(path.join(dir, f), "utf8");
      const fm = text.match(/^permalink: "?([^"\n]+)"?$/m);
      const title = text.match(/^title: "?([^"\n]+)"?$/m);
      return { url: fm && fm[1], title: title && title[1], text };
    });
  }
  return items.map((it, i) => {
    const p = pages[it.doc].find((pg) => pg.text.includes(it.text));
    return { ...it, id: `flag-${i}`, url: p ? `${p.url}#flag-${i}` : null, pageTitle: p ? p.title : null };
  });
}
