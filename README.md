# Rétrospective critique 2026

Site statique (Jamstack) de la rétrospective critique mondiale 2026, généré avec [Eleventy](https://www.11ty.dev/) et déployé sur GitHub Pages.

## Contenu

| Document d'origine | Rôle sur le site | URL |
|---|---|---|
| `sources-originales/retrospective-2026-rapport.md` | Rapport principal : TL;DR, 8 chapitres (faits / lecture critique), tendances, questions 2027, mises en garde | `/`, `/rapport/…` |
| `sources-originales/retrospective-2026-edition-1.docx` | Dossier A, « l'an I du choc des réalités matérielles » | `/dossiers/a/…` |
| `sources-originales/retrospective-2026-edition-2.docx` | Dossier B, « l'année où les amortisseurs du système mondial ont cédé » | `/dossiers/b/…` |

Autres pages :

- `/classement/` : « Le pire de 2026 », classement argumenté des dix pires faits de l'année (critères explicites, bilans sourcés, candidats écartés, limites). Source : `src/classement.md`, mise en page `src/_includes/article.njk`.
- `/chronologie/` : chronologie navigable (mois, thèmes, recherche, filtre « chiffres signalés »), construite à partir du tableau du rapport et complétée par les dossiers. Données : `src/_data/chronologie.json`.
- `/methode/` : tous les passages marqués **à vérifier**, **provisoire** ou **écart** entre documents, avec lien vers le passage. Données : `src/_data/annotations.json`.
- `/sources/` : les sources numérotées des trois documents. Dans le texte, chaque appel de note pointe directement vers sa source.

Les textes ne sont pas réécrits : le script d'import découpe les documents en chapitres et normalise les appels de note.

## Développement

```bash
npm install
npm start          # serveur local sur http://localhost:8080
npm run build      # génère _site/
```

Après modification d'un document d'origine, régénérer les pages (pandoc requis) :

```bash
npm run import     # python3 scripts/import_sources.py
```

Le build échoue si un passage de `annotations.json` n'est plus trouvé dans le texte ou si un lien de la chronologie pointe vers une page absente.

### Marquer un chiffre

Ajouter une entrée dans `src/_data/annotations.json` :

```json
{ "doc": "rapport", "type": "verify", "text": "extrait exact du texte", "note": "Pourquoi le chiffre est fragile." }
```

`doc` vaut `rapport`, `dossier-a` ou `dossier-b` ; `type` vaut `verify`, `provisional` ou `divergent`.

## Déploiement

Le workflow `.github/workflows/deploy.yml` construit le site à chaque push sur `main` et le publie sur GitHub Pages. À activer une fois dans **Settings → Pages → Build and deployment → Source : GitHub Actions**. Le site est alors servi sur `https://ouaisfieu.github.io/2026/`.
