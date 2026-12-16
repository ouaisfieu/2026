import { HtmlBasePlugin } from "@11ty/eleventy";
import markdownIt from "markdown-it";
import fs from "node:fs";

const md = markdownIt({ html: true, linkify: false, typographer: false });

const sources = JSON.parse(fs.readFileSync("src/_data/sources.json", "utf8"));
const annotations = JSON.parse(fs.readFileSync("src/_data/annotations.json", "utf8"));
const usedAnnotations = new Set();

const escapeHtml = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const slug = (s) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 8).join("-");

const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** Transforme <sup>N</sup> en lien vers la source N du document `doc`. */
function citeify(html, doc) {
  const list = sources[doc] || {};
  // Les appels consécutifs (<sup>7</sup><sup>31</sup>) forment un seul groupe « 7, 31 ».
  return String(html).replace(/(?:<sup>\d+<\/sup>)+/g, (group) => {
    const links = [...group.matchAll(/<sup>(\d+)<\/sup>/g)].map(([m, n]) => {
      const s = list[n];
      if (!s) return n;
      return `<a href="${escapeHtml(s.url)}" title="[${n}] ${escapeHtml(s.title)}" rel="noopener noreferrer" target="_blank">${n}</a>`;
    });
    return `<sup class="cite">${links.join(", ")}</sup>`;
  });
}

/** Marque les passages signalés (à vérifier, provisoire, écart). */
function annotate(html, doc) {
  let out = String(html);
  annotations.items.forEach((it, i) => {
    if (it.doc !== doc) return;
    const idx = out.indexOf(it.text);
    if (idx === -1) return;
    usedAnnotations.add(i);
    const t = annotations.types[it.type];
    const label = `${t.title} : ${it.note}`;
    const mark =
      `<mark class="flag flag-${it.type}" id="flag-${i}" tabindex="0" aria-describedby="flag-${i}-note">` +
      `${it.text}<span class="flag-badge" aria-hidden="true">${t.label}</span>` +
      `<span class="flag-note" role="tooltip" id="flag-${i}-note">${escapeHtml(label)}</span></mark>`;
    out = out.slice(0, idx) + mark + out.slice(idx + it.text.length);
  });
  return out;
}

/** Ancres sur les h2, étiquettes « Les faits. » / « Lecture critique. », tableaux défilants. */
function decorate(html) {
  return String(html)
    .replace(/<h2>(.*?)<\/h2>/g, (m, inner) => `<h2 id="${slug(inner)}">${inner}</h2>`)
    .replace(/<p><strong>(Les faits|Lecture critique)\.<\/strong>/g, (m, k) =>
      `<p class="kicker kicker-${k === "Les faits" ? "faits" : "critique"}"><strong>${k}.</strong>`)
    .replace(/<p><strong>(Mouvements sociaux|Droits humains|Sport)\.<\/strong>/g,
      (m, k) => `<p class="kicker"><strong>${k}.</strong>`)
    .replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, "</table></div>");
}

export default function (eleventyConfig) {
  eleventyConfig.setLibrary("md", md);
  eleventyConfig.addPlugin(HtmlBasePlugin);

  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "sources-originales": "telechargements" });
  eleventyConfig.addPassthroughCopy({ "google904c7912b51bcbda.html": "google904c7912b51bcbda.html" });

  eleventyConfig.addFilter("md", (s) => md.render(String(s || "")));
  eleventyConfig.addFilter("mdInline", (s) => md.renderInline(String(s || "")));
  eleventyConfig.addFilter("citeify", citeify);
  eleventyConfig.addFilter("annotate", annotate);
  eleventyConfig.addFilter("decorate", decorate);
  eleventyConfig.addFilter("toc", (html) =>
    [...String(html).matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)].map((m) => ({ id: m[1], text: m[2].replace(/<[^>]+>/g, "") })));
  eleventyConfig.addFilter("citedSources", (html, doc) => {
    const nums = [...new Set([...String(html).matchAll(/<sup>(\d+)<\/sup>/g)].map((m) => +m[1]))].sort((a, b) => a - b);
    return nums.filter((n) => sources[doc]?.[n]).map((n) => ({ n, ...sources[doc][n] }));
  });
  eleventyConfig.addFilter("source", (n, doc) => sources[doc]?.[n]);
  eleventyConfig.addFilter("hostname", (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } });
  eleventyConfig.addFilter("monthName", (i) => MOIS[i]);
  eleventyConfig.addFilter("monthShort", (i) => MOIS_COURT[i]);
  eleventyConfig.addFilter("month", (iso) => +iso.slice(5, 7) - 1);
  eleventyConfig.addFilter("byMonth", (events) => {
    const groups = MOIS.map((name, i) => ({ i, name, events: [] }));
    events.forEach((e) => groups[+e.start.slice(5, 7) - 1].events.push(e));
    return groups;
  });
  eleventyConfig.addFilter("where", (arr, key, val) => (arr || []).filter((x) => x[key] === val));
  eleventyConfig.addFilter("countBy", (arr, key, val) => (arr || []).filter((x) => x[key] === val).length);

  eleventyConfig.addCollection("rapport", (api) => api.getFilteredByTag("rapport").sort((a, b) => a.data.order - b.data.order));
  eleventyConfig.addCollection("dossier-a", (api) => api.getFilteredByTag("dossier-a").sort((a, b) => a.data.order - b.data.order));
  eleventyConfig.addCollection("dossier-b", (api) => api.getFilteredByTag("dossier-b").sort((a, b) => a.data.order - b.data.order));

  // Contrôles de cohérence : chaque marqueur doit avoir été posé, chaque lien de la chronologie doit exister.
  eleventyConfig.on("eleventy.after", ({ results }) => {
    const missing = annotations.items.filter((_, i) => !usedAnnotations.has(i));
    if (missing.length) {
      throw new Error("Marqueurs introuvables dans le texte :\n" + missing.map((m) => ` - [${m.doc}] ${m.text}`).join("\n"));
    }
    const urls = new Set(results.map((r) => r.url));
    const chrono = JSON.parse(fs.readFileSync("src/_data/chronologie.json", "utf8"));
    const broken = chrono.events.filter((e) => e.chapter && !urls.has(e.chapter));
    if (broken.length) throw new Error("Chronologie : chapitres introuvables : " + broken.map((e) => e.chapter).join(", "));
  });

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk",
    pathPrefix: process.env.PATH_PREFIX || "/",
  };
}
