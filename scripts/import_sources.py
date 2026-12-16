#!/usr/bin/env python3
"""Importe les trois documents sources dans le site Eleventy.

Usage : python3 scripts/import_sources.py   (pandoc requis pour les .docx)

Entrées (dossier sources-originales/) :
  retrospective-2026-rapport.md        -> rapport principal  (/rapport/...)
  retrospective-2026-edition-1.docx    -> dossier A          (/dossiers/a/...)
  retrospective-2026-edition-2.docx    -> dossier B          (/dossiers/b/...)

Sorties :
  src/rapport/*.md, src/dossiers/{a,b}/*.md   une page par chapitre
  src/_data/sources.json                      sources numérotées par document
  src/_data/rapport.json                      titre, chapeau, TL;DR
Les appels de note sont normalisés en <sup>N</sup> ; ils deviennent des liens
au moment du build (filtre « citeify » dans eleventy.config.js).
Le contenu n'est pas réécrit : seules la découpe et la mise en forme changent.
"""
import json, re, subprocess, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ORIG = ROOT / "sources-originales"
SRC = ROOT / "src"
STOP = {"de", "du", "des", "et", "la", "le", "les", "l", "d", "sur", "en", "a"}


def slugify(s, max_words=6):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    words = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower().split("-")[:max_words]
    while words and words[-1] in STOP:
        words.pop()
    return "-".join(words)


def q(s):
    return json.dumps(s, ensure_ascii=False)


def write_page(path, fm, body):
    lines = ["---"] + [f"{k}: {q(v)}" for k, v in fm.items()] + ["---", ""]
    path.write_text("\n".join(lines) + body.strip() + "\n")


def reset_dir(d):
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob("*.md"):
        old.unlink()


def write_dirdata(d, data):
    (d / f"{d.name}.11tydata.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")


# --- Rapport principal (Markdown) -------------------------------------------

RAPPORT_SLUGS = {
    "1": ("geopolitique-conflits", "Géopolitique et conflits"),
    "2": ("elections-democraties", "Élections et démocraties"),
    "3": ("europe-belgique-france", "Europe, Belgique, France"),
    "4": ("economie-commerce", "Économie et commerce"),
    "5": ("climat-environnement", "Climat et environnement"),
    "6": ("science-technologie-ia-sante", "Science, tech, IA, santé"),
    "7": ("societe-culture-sport", "Société, culture, sport"),
    "8": ("disparitions", "Disparitions"),
}
RAPPORT_EXTRA = {
    "Synthèse": ("tendances", "Les grandes tendances"),
    "Questions ouvertes pour 2027": ("questions-2027", "Questions pour 2027"),
    "Mises en garde méthodologiques": ("mises-en-garde", "Mises en garde"),
}


def import_rapport():
    text = (ORIG / "retrospective-2026-rapport.md").read_text()
    text = re.sub(r"\\\[(\d+)\\\]", r"<sup>\1</sup>", text)
    body, _, srcs = text.partition("\n## Sources")
    sources = {}
    for m in re.finditer(r"^(\d+)\.\s+\[(.*)\]\((\S+)\)\s*$", srcs, re.M):
        sources[m.group(1)] = {"title": m.group(2).replace("\\$", "$").strip(), "url": m.group(3)}
    lines = body.strip().splitlines()
    title = lines[0][2:].strip()
    parts = re.split(r"^## (.+)$", "\n".join(lines[1:]), flags=re.M)
    sections = {parts[i].strip(): re.sub(r"\n-{3,}\s*$", "", parts[i + 1].strip()) for i in range(1, len(parts), 2)}
    main_t, _, sub = title.partition(" : ")
    meta = {
        "title": title, "kicker": main_t, "headline": sub,
        "lede": parts[0].strip(),
        "tldr": sections.pop("TL;DR"),
        "chronologie": sections.pop("Chronologie synthétique des moments clés"),
    }
    d = SRC / "rapport"
    reset_dir(d)
    chapters = []
    order = 0
    for heading, content in sections.items():
        m = re.match(r"(\d+)\. (.+)", heading)
        if m:
            slug, short = RAPPORT_SLUGS[m.group(1)]
            num = int(m.group(1))
            full = m.group(2)
        else:
            key = heading.split(" :")[0]
            slug, short = RAPPORT_EXTRA[key]
            num = None
            full = heading
        order += 1
        fm = {"title": full, "short": short, "order": order, "permalink": f"/rapport/{slug}/"}
        if num:
            fm["number"] = num
        content = re.sub(r"^### ", "## ", content, flags=re.M)
        write_page(d / f"{order:02d}-{slug}.md", fm, content)
        chapters.append({"slug": slug, "short": short, "title": full, "number": num})
    meta["chapters"] = chapters
    write_dirdata(d, {"doc": "rapport", "layout": "chapter.njk", "tags": ["rapport"]})
    print(f"rapport : {len(chapters)} pages, {len(sources)} sources", file=sys.stderr)
    return meta, sources


# --- Dossiers complémentaires (.docx) ---------------------------------------

def import_dossier(n, letter):
    md = subprocess.run(
        ["pandoc", str(ORIG / f"retrospective-2026-edition-{n}.docx"), "-t", "gfm", "--wrap=none"],
        check=True, capture_output=True, text=True).stdout
    body, _, srcs = md.partition("#### Sources des citations")
    sources = {}
    for m in re.finditer(r"^(\d+)\.\s+(.*?),\s*\[<u>(.*?)</u>\]\((.*?)\)\s*$", srcs, re.M):
        title = m.group(2).replace("\\|", "|").replace("\\", "")
        sources[m.group(1)] = {"title": title.strip(), "url": m.group(4).strip()}
    lines = body.strip().splitlines()
    full_title = lines[0][2:].strip()
    parts = re.split(r"^## (.+)$", "\n".join(lines[1:]), flags=re.M)
    chapters = [("Introduction", parts[0])] + [(parts[i].strip(), parts[i + 1]) for i in range(1, len(parts), 2)]
    d = SRC / "dossiers" / letter
    reset_dir(d)
    out = []
    for i, (title, text) in enumerate(chapters):
        short, _, sub = title.partition(" : ")
        slug = "introduction" if i == 0 else slugify(short)
        fm = {"title": title, "short": short, "order": i, "permalink": f"/dossiers/{letter}/{slug}/"}
        write_page(d / f"{i:02d}-{slug}.md", fm, text)
        out.append({"slug": slug, "short": short, "title": title})
    main_t, _, sub = full_title.partition(" : ")
    meta = {"letter": letter, "title": full_title, "headline": sub or full_title,
            "file": f"retrospective-2026-edition-{n}.docx", "chapters": out}
    write_dirdata(d, {"doc": f"dossier-{letter}", "layout": "chapter.njk", "tags": [f"dossier-{letter}"]})
    print(f"dossier {letter} : {len(out)} pages, {len(sources)} sources", file=sys.stderr)
    return meta, sources


def main():
    rapport, s_rapport = import_rapport()
    da, s_a = import_dossier(1, "a")
    db, s_b = import_dossier(2, "b")
    data = SRC / "_data"
    data.mkdir(parents=True, exist_ok=True)
    (data / "sources.json").write_text(json.dumps(
        {"rapport": s_rapport, "dossier-a": s_a, "dossier-b": s_b}, ensure_ascii=False, indent=1) + "\n")
    (data / "rapport.json").write_text(json.dumps(rapport, ensure_ascii=False, indent=1) + "\n")
    (data / "dossiers.json").write_text(json.dumps({"a": da, "b": db}, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
