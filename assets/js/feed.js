/* ==========================================================================
   Shared Dynamic Google Scholar Feed Loader (index.html & publications.html)
   Reads /data/publications.json (updated daily by GitHub Actions)
   ========================================================================== */

(function () {
  const themeParam = new URLSearchParams(window.location.search).get("theme");
  if (themeParam === "dark") {
    document.documentElement.removeAttribute("data-theme");
  } else if (themeParam === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  }

  const pubList = document.getElementById("pubList");
  const pubFilters = document.getElementById("pubFilters");
  const pubSearch = document.getElementById("pubSearch");
  const scholarStatsBar = document.getElementById("scholarStatsBar");
  const toast = document.getElementById("toast");

  const limitAttr = pubList ? parseInt(pubList.dataset.limit || "0", 10) : 0;
  const groupByYear = pubList ? pubList.dataset.groupByYear === "true" : false;

  let loadedPublications = [];
  let activeTopicFilter = "all";
  let searchQuery = "";
  let toastTimer = null;

  const topicMeta = {
    rnfl: { label: "RNFL & Glaucoma", color: "#8FB0FF" },
    vascular: { label: "Vascular & IOP", color: "#FF4A68" },
    transcriptomics: { label: "Transcriptomics", color: "#F4EFE6" },
    clinical: { label: "Myopia, Choroid & VEP", color: "#6F95EA" }
  };

  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function formatCitation(pub) {
    const yearPart = pub.year ? ` (${pub.year}).` : ".";
    const venuePart = pub.venue ? ` ${pub.venue}.` : "";
    return `${pub.authors || "Kharal, A."}${yearPart} ${pub.title}.${venuePart}`.trim();
  }

  function updateGlobalMetrics(payload) {
    const total = payload.count ?? loadedPublications.length;
    document.querySelectorAll(".js-pub-count").forEach((el) => {
      el.textContent = String(total);
    });

    const statCites = document.getElementById("statCites");
    if (statCites && payload.stats && typeof payload.stats.totalCitations === "number") {
      statCites.textContent = String(payload.stats.totalCitations);
    }

    const statH = document.getElementById("statH");
    if (statH && payload.stats && typeof payload.stats.hIndex === "number") {
      statH.textContent = String(payload.stats.hIndex);
    }

    const years = loadedPublications.map((p) => p.year).filter((y) => typeof y === "number");
    const statYears = document.getElementById("statYears");
    if (statYears && years.length) {
      statYears.textContent = `${Math.min(...years)}–${Math.max(...years)}`;
    }

    if (scholarStatsBar) {
      scholarStatsBar.innerHTML = "";
      const chips = [`${total} Publications`];
      if (payload.stats && typeof payload.stats.totalCitations === "number") {
        chips.push(`${payload.stats.totalCitations} Total Citations`);
        chips.push(`h-index ${payload.stats.hIndex}`);
        chips.push(`i10-index ${payload.stats.i10Index}`);
      }
      if (payload.updatedAt) {
        chips.push(`Synced ${payload.updatedAt.slice(0, 10)}`);
      }
      chips.forEach((text) => {
        const span = document.createElement("span");
        span.className = "stat-chip";
        span.textContent = text;
        scholarStatsBar.appendChild(span);
      });
    }
  }

  function updateFilterCounts() {
    if (!pubFilters) return;
    const counts = { all: loadedPublications.length, rnfl: 0, vascular: 0, transcriptomics: 0, clinical: 0 };
    loadedPublications.forEach((p) => {
      if (counts[p.topic] !== undefined) counts[p.topic] += 1;
    });
    pubFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      const key = pill.dataset.filter;
      const baseLabel = key === "all" ? "All" : (topicMeta[key]?.label || key);
      pill.textContent = `${baseLabel} (${counts[key] ?? 0})`;
    });
  }

  function buildPubCard(pub) {
    const meta = topicMeta[pub.topic] || topicMeta.rnfl;
    const card = document.createElement("article");
    card.className = "pub-card";
    card.dataset.topic = pub.topic;

    const main = document.createElement("div");
    main.className = "pub-main";

    const metaRow = document.createElement("div");
    metaRow.className = "pub-meta";

    const badge = document.createElement("span");
    badge.className = "topic-badge";
    badge.style.setProperty("--badge", meta.color);
    badge.textContent = meta.label;
    metaRow.appendChild(badge);

    const yearVenue = document.createElement("span");
    yearVenue.className = "pub-year";
    const parts = [];
    if (pub.year) parts.push(String(pub.year));
    if (pub.venue) parts.push(pub.venue);
    else parts.push("Doctoral / Google Scholar Entry");
    yearVenue.textContent = parts.join(" • ");
    metaRow.appendChild(yearVenue);

    if (pub.citations > 0) {
      const citePill = document.createElement("span");
      citePill.className = "cite-pill";
      citePill.textContent = `Cited by ${pub.citations}`;
      metaRow.appendChild(citePill);
    }

    const h3 = document.createElement("h3");
    h3.textContent = pub.title;

    const authors = document.createElement("p");
    authors.className = "pub-authors";
    authors.textContent = pub.authors || "Anish Kharal";

    main.appendChild(metaRow);
    main.appendChild(h3);
    main.appendChild(authors);

    const actions = document.createElement("div");
    actions.className = "pub-actions";

    if (pub.url) {
      const link = document.createElement("a");
      link.className = "btn-mini";
      link.href = pub.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Scholar ↗";
      actions.appendChild(link);
    }

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn-mini copy-cite";
    copyBtn.textContent = "Copy Citation";
    copyBtn.addEventListener("click", () => {
      const cite = formatCitation(pub);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(cite).then(() => {
          showToast("Citation copied to clipboard");
        }).catch(() => {
          showToast("Citation ready");
        });
      } else {
        showToast("Citation ready");
      }
    });
    actions.appendChild(copyBtn);

    card.appendChild(main);
    card.appendChild(actions);
    return card;
  }

  function renderPublications() {
    if (!pubList) return;
    pubList.innerHTML = "";

    const q = searchQuery.trim().toLowerCase();
    let list = loadedPublications.filter((p) => {
      const topicOk = activeTopicFilter === "all" || p.topic === activeTopicFilter;
      if (!topicOk) return false;
      if (!q) return true;
      const hay = `${p.title} ${p.authors} ${p.venue} ${p.year || ""}`.toLowerCase();
      return hay.includes(q);
    });

    if (limitAttr > 0) {
      list = list.slice(0, limitAttr);
    }

    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "pub-card";
      empty.textContent = "No matching publications found.";
      pubList.appendChild(empty);
      return;
    }

    if (groupByYear) {
      let currentYear = null;
      list.forEach((pub) => {
        const y = pub.year ? String(pub.year) : "Other";
        if (y !== currentYear) {
          currentYear = y;
          const heading = document.createElement("h2");
          heading.className = "year-heading";
          heading.textContent = y;
          pubList.appendChild(heading);
        }
        pubList.appendChild(buildPubCard(pub));
      });
    } else {
      list.forEach((pub) => pubList.appendChild(buildPubCard(pub)));
    }
  }

  async function loadFeed() {
    const todayStamp = new Date().toISOString().slice(0, 10);
    try {
      const res = await fetch(`/data/publications.json?v=${todayStamp}`, { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      loadedPublications = Array.isArray(payload.publications) ? payload.publications : [];
      updateGlobalMetrics(payload);
      updateFilterCounts();
      renderPublications();
    } catch (_err) {
      if (pubList) {
        pubList.innerHTML = "";
        const note = document.createElement("div");
        note.className = "pub-card";
        note.textContent = "Publications load from /data/publications.json when served over HTTP (e.g., drkharal.github.io or a local server).";
        pubList.appendChild(note);
      }
    }
  }

  if (pubFilters) {
    pubFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        activeTopicFilter = pill.dataset.filter;
        pubFilters.querySelectorAll(".filter-pill").forEach((p) => p.classList.toggle("active", p === pill));
        renderPublications();
      });
    });
  }

  if (pubSearch) {
    pubSearch.addEventListener("input", () => {
      searchQuery = pubSearch.value;
      renderPublications();
    });
  }

  // Material 3 Top App Bar scroll elevation & linear progress indicator
  const scrollSpectrum = document.getElementById("scrollSpectrum");
  const siteHeader = document.querySelector(".site-header");
  function updateScrollChrome() {
    if (scrollSpectrum) {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - doc.clientHeight;
      const pct = maxScroll > 0 ? (doc.scrollTop / maxScroll) * 100 : 0;
      scrollSpectrum.style.width = `${pct.toFixed(1)}%`;
    }
    if (siteHeader) {
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 8);
    }
  }
  window.addEventListener("scroll", updateScrollChrome, { passive: true });
  updateScrollChrome();

  // Material 3 Ripple effect on interactive controls
  document.addEventListener("pointerdown", (e) => {
    const target = e.target.closest(".btn, .btn-mini, .filter-pill, .lab-tab, .eye-mode-btn, .aud-btn, .cone-btn, .fact-next-btn, .blink-pill, .contact-card");
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement("span");
    ripple.className = "md-ripple";
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
    target.appendChild(ripple);
    ripple.addEventListener("animationend", () => ripple.remove());
  });

  // Register PWA Service Worker (enables install & offline /offline.html eye test)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }

  loadFeed();
})();
