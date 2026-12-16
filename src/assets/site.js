// Amélioration progressive : le site reste lisible sans JavaScript.
(() => {
  // Marqueurs : ouverture au toucher (mobile) et fermeture avec Échap.
  document.addEventListener("click", (ev) => {
    const flag = ev.target.closest("mark.flag");
    document.querySelectorAll("mark.flag.is-open").forEach((m) => { if (m !== flag) m.classList.remove("is-open"); });
    if (flag && !ev.target.closest("a")) flag.classList.toggle("is-open");
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") document.querySelectorAll("mark.flag.is-open").forEach((m) => m.classList.remove("is-open"));
  });

  // Sommaire latéral replié sur petit écran.
  if (window.matchMedia("(max-width: 960px)").matches) {
    document.querySelectorAll("details.side-nav[open]").forEach((d) => d.removeAttribute("open"));
  }

  // Chronologie : filtres par thème, document, marqueurs et recherche.
  const form = document.getElementById("chrono-controls");
  if (!form) return;
  form.hidden = false;
  const chips = [...form.querySelectorAll(".chip")];
  const showDossiers = document.getElementById("show-dossiers");
  const onlyFlags = document.getElementById("only-flags");
  const q = document.getElementById("chrono-q");
  const count = document.getElementById("chrono-count");
  const events = [...document.querySelectorAll(".tl-ev")];
  const months = [...document.querySelectorAll(".tl-month")];
  const monthLinks = [...document.querySelectorAll(".month-nav a")];
  const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  events.forEach((e) => { e.dataset.search = norm(e.textContent); });

  const params = new URLSearchParams(location.search);
  if (params.has("theme")) {
    const only = params.get("theme").split(",");
    chips.forEach((c) => c.setAttribute("aria-pressed", String(only.includes(c.dataset.theme))));
  }
  if (params.has("q")) q.value = params.get("q");

  function apply() {
    const active = new Set(chips.filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => c.dataset.theme));
    const needle = norm(q.value.trim());
    let shown = 0;
    events.forEach((e) => {
      const ok =
        active.has(e.dataset.theme) &&
        (showDossiers.checked || e.dataset.doc === "rapport") &&
        (!onlyFlags.checked || e.dataset.flag) &&
        (!needle || e.dataset.search.includes(needle));
      e.hidden = !ok;
      if (ok) shown++;
    });
    months.forEach((m, i) => {
      const n = m.querySelectorAll(".tl-ev:not([hidden])").length;
      m.hidden = n === 0;
      const link = monthLinks[i];
      if (link) {
        link.classList.toggle("is-empty", n === 0);
        link.querySelector(".mn-count").textContent = n;
      }
    });
    count.textContent = `${shown} événement${shown > 1 ? "s" : ""} affiché${shown > 1 ? "s" : ""} sur ${events.length}`;
  }

  chips.forEach((c) => c.addEventListener("click", (ev) => {
    // Alt/Option-clic : n'afficher que ce thème.
    if (ev.altKey) chips.forEach((o) => o.setAttribute("aria-pressed", String(o === c)));
    else c.setAttribute("aria-pressed", String(c.getAttribute("aria-pressed") !== "true"));
    apply();
  }));
  [showDossiers, onlyFlags].forEach((el) => el.addEventListener("change", apply));
  q.addEventListener("input", apply);
  form.addEventListener("submit", (ev) => ev.preventDefault());

  // Mois courant mis en évidence pendant le défilement.
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const i = +en.target.dataset.month;
        monthLinks.forEach((l, j) => l.classList.toggle("is-active", i === j));
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    months.forEach((m) => io.observe(m));
  }

  apply();
})();
