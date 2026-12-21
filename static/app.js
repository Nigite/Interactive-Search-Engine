"use strict";

const state = {
<<<<<<< HEAD
  activeView: "search",
  inResultsMode: false,
  lastSearchData: null,
  selectedSerpCategory: "All",
  activeTerms: [],
  acTarget: null,
  acIndex: -1,
  acItems: [],
  acContext: "",
  acTimer: null,
  documents: [],
  selectedCategory: "All",
  testsLoaded: false,
  labLoaded: false,
  currentModalText: "",
=======
    activeView: "search",
    inResultsMode: false,
    lastSearchData: null,
    selectedSerpCategory: "All",
    activeTerms: [],
    acTarget: null,
    acIndex: -1,
    acItems: [],
    acContext: "",
    acTimer: null,
    documents: [],
    selectedCategory: "All",
    testsLoaded: false,
    labLoaded: false,
    currentModalText: "",
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
};

const SEARCH_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>`;

function escapeHtml(text) {
<<<<<<< HEAD
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightTerms(text, terms) {
  const safe = escapeHtml(text);
  const cleanTerms = Array.from(
    new Set((terms || []).map((t) => t.toLowerCase()).filter(Boolean))
  );
  if (cleanTerms.length === 0) return safe;

  const pattern = cleanTerms
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex)
    .join("|");
  const regex = new RegExp(`\\b(${pattern})\\b`, "gi");
  return safe.replace(regex, "<mark>$1</mark>");
}

async function apiGet(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

/* THEME */

function initTheme() {
  const saved = localStorage.getItem("lexicon-theme");
  applyTheme(saved === "dark" ? "dark" : "light");

  document.getElementById("themeToggle").addEventListener("click", () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    applyTheme(isDark ? "light" : "dark");
  });
}

function applyTheme(theme) {
  if (theme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
    document.getElementById("iconMoon").hidden = true;
    document.getElementById("iconSun").hidden = false;
  } else {
    document.documentElement.removeAttribute("data-theme");
    document.getElementById("iconMoon").hidden = false;
    document.getElementById("iconSun").hidden = true;
  }
  localStorage.setItem("lexicon-theme", theme);
}

/* NAVIGATION & CHROME */

function syncHeaderChrome() {
  const topbar = document.getElementById("topbar");
  const headerForm = document.getElementById("headerSearchForm");
  const showHeaderSearch = state.activeView !== "search" || state.inResultsMode;
  headerForm.hidden = !showHeaderSearch;
  topbar.classList.toggle("bordered", showHeaderSearch);
}

function switchView(viewName) {
  state.activeView = viewName;
  document.querySelectorAll(".nav-link").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });
  document.querySelectorAll(".view").forEach((sec) => {
    sec.hidden = sec.id !== `view-${viewName}`;
  });
  hideAutocomplete();
  syncHeaderChrome();

  if (viewName === "library" && state.documents.length === 0) {
    loadLibrary();
  }
  if (viewName === "lab" && !state.labLoaded) {
    state.labLoaded = true;
    loadLabStats();
    runTrieTrace();
    runTermLookup();
    runLevMatrix();
  }
  if (viewName === "tests" && !state.testsLoaded) {
    state.testsLoaded = true;
    runStandardTests();
  }
}

function resetSearchHome() {
  state.inResultsMode = false;
  state.lastSearchData = null;
  state.selectedSerpCategory = "All";
  state.activeTerms = [];

  document.getElementById("homeSearchInput").value = "";
  document.getElementById("headerSearchInput").value = "";
  document.getElementById("homeClearBtn").hidden = true;
  document.getElementById("headerClearBtn").hidden = true;
  document.getElementById("homeKbdHint").hidden = false;

  document.getElementById("searchHome").hidden = false;
  document.getElementById("searchResultsPage").hidden = true;
  hideAutocomplete();
  switchView("search");
  document.getElementById("homeSearchInput").focus();
}

function jumpToLabTerm(term) {
  switchView("lab");
  document.querySelectorAll(".lab-subtab").forEach((b) => {
    b.classList.toggle("active", b.dataset.lab === "index");
  });
  document.querySelectorAll(".lab-panel").forEach((panel) => {
    panel.hidden = panel.id !== "lab-index";
  });
  document.getElementById("termInput").value = term;
  runTermLookup();
}

/* STATS */

async function loadStats() {
  try {
    const stats = await apiGet("/api/stats");
    document.getElementById("statDocs").textContent = stats.documents.toLocaleString();
    document.getElementById("statTokens").textContent = stats.total_tokens.toLocaleString();
    document.getElementById("statVocab").textContent = stats.unique_tokens.toLocaleString();
    document.getElementById("statBuild").textContent = `${stats.build_time_ms} ms`;
  } catch (err) {
    console.error(err);
  }O

/* AUTOCOMPLETE */

function hideAutocomplete() {
  ["homeAutocomplete", "headerAutocomplete"].forEach((id) => {
    const panel = document.getElementById(id);
    if (panel) {
      panel.hidden = true;
      panel.innerHTML = "";
    }
  });
  document.getElementById("homeSearchInput").setAttribute("aria-expanded", "false");
  document.getElementById("headerSearchInput").setAttribute("aria-expanded", "false");
  state.acTarget = null;
  state.acIndex = -1;
  state.acItems = [];
}

function renderAutocomplete(target, data) {
  const panelId = target === "home" ? "homeAutocomplete" : "headerAutocomplete";
  const inputId = target === "home" ? "homeSearchInput" : "headerSearchInput";
  const panel = document.getElementById(panelId);
  const suggestions = data.suggestions || [];

  state.acTarget = target;
  state.acItems = suggestions;
  state.acContext = data.context || "";
  state.acIndex = -1;

  if (suggestions.length === 0) {
    hideAutocomplete();
    return;
  }

  const prefix = data.prefix || "";
  const itemsHtml = suggestions
    .map((item, idx) => {
      const word = item.word;
      const typed = escapeHtml(word.slice(0, prefix.length));
      const rest = escapeHtml(word.slice(prefix.length));
      return `
=======
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightTerms(text, terms) {
    const safe = escapeHtml(text);
    const cleanTerms = Array.from(
        new Set((terms || []).map((t) => t.toLowerCase()).filter(Boolean))
    );
    if (cleanTerms.length === 0) return safe;

    const pattern = cleanTerms
        .sort((a, b) => b.length - a.length)
        .map(escapeRegex)
        .join("|");
    const regex = new RegExp(`\\b(${pattern})\\b`, "gi");
    return safe.replace(regex, "<mark>$1</mark>");
}

async function apiGet(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json();
}

/* ==================== Theme ==================== */
function initTheme() {
    const saved = localStorage.getItem("lexicon-theme");
    applyTheme(saved === "dark" ? "dark" : "light");

    document.getElementById("themeToggle").addEventListener("click", () => {
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        applyTheme(isDark ? "light" : "dark");
    });
}

function applyTheme(theme) {
    if (theme === "dark") {
        document.documentElement.setAttribute("data-theme", "dark");
        document.getElementById("iconMoon").hidden = true;
        document.getElementById("iconSun").hidden = false;
    } else {
        document.documentElement.removeAttribute("data-theme");
        document.getElementById("iconMoon").hidden = false;
        document.getElementById("iconSun").hidden = true;
    }
    localStorage.setItem("lexicon-theme", theme);
}

/* ==================== Navigation & Chrome ==================== */
function syncHeaderChrome() {
    const topbar = document.getElementById("topbar");
    const headerForm = document.getElementById("headerSearchForm");
    const showHeaderSearch = state.activeView !== "search" || state.inResultsMode;
    headerForm.hidden = !showHeaderSearch;
    topbar.classList.toggle("bordered", showHeaderSearch);
}

function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll(".nav-link").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    document.querySelectorAll(".view").forEach((sec) => {
        sec.hidden = sec.id !== `view-${viewName}`;
    });
    hideAutocomplete();
    syncHeaderChrome();

    if (viewName === "library" && state.documents.length === 0) {
        loadLibrary();
    }
    if (viewName === "lab" && !state.labLoaded) {
        state.labLoaded = true;
        loadLabStats();
        runTrieTrace();
        runTermLookup();
        runLevMatrix();
    }
    if (viewName === "tests" && !state.testsLoaded) {
        state.testsLoaded = true;
        runStandardTests();
    }
}

function resetSearchHome() {
    state.inResultsMode = false;
    state.lastSearchData = null;
    state.selectedSerpCategory = "All";
    state.activeTerms = [];

    document.getElementById("homeSearchInput").value = "";
    document.getElementById("headerSearchInput").value = "";
    document.getElementById("homeClearBtn").hidden = true;
    document.getElementById("headerClearBtn").hidden = true;
    document.getElementById("homeKbdHint").hidden = false;

    document.getElementById("searchHome").hidden = false;
    document.getElementById("searchResultsPage").hidden = true;
    hideAutocomplete();
    switchView("search");
    document.getElementById("homeSearchInput").focus();
}

function jumpToLabTerm(term) {
    switchView("lab");
    document.querySelectorAll(".lab-subtab").forEach((b) => {
        b.classList.toggle("active", b.dataset.lab === "index");
    });
    document.querySelectorAll(".lab-panel").forEach((panel) => {
        panel.hidden = panel.id !== "lab-index";
    });
    document.getElementById("termInput").value = term;
    runTermLookup();
}

/* ==================== Stats ==================== */
async function loadStats() {
    try {
        const stats = await apiGet("/api/stats");
        document.getElementById("statDocs").textContent = stats.documents.toLocaleString();
        document.getElementById("statTokens").textContent = stats.total_tokens.toLocaleString();
        document.getElementById("statVocab").textContent = stats.unique_tokens.toLocaleString();
        document.getElementById("statBuild").textContent = `${stats.build_time_ms} ms`;
    } catch (err) {
        console.error(err);
    }
}

/* ==================== Autocomplete ==================== */
function hideAutocomplete() {
    ["homeAutocomplete", "headerAutocomplete"].forEach((id) => {
        const panel = document.getElementById(id);
        if (panel) {
            panel.hidden = true;
            panel.innerHTML = "";
        }
    });
    document.getElementById("homeSearchInput").setAttribute("aria-expanded", "false");
    document.getElementById("headerSearchInput").setAttribute("aria-expanded", "false");
    state.acTarget = null;
    state.acIndex = -1;
    state.acItems = [];
}

function renderAutocomplete(target, data) {
    const panelId = target === "home" ? "homeAutocomplete" : "headerAutocomplete";
    const inputId = target === "home" ? "homeSearchInput" : "headerSearchInput";
    const panel = document.getElementById(panelId);
    const suggestions = data.suggestions || [];

    state.acTarget = target;
    state.acItems = suggestions;
    state.acContext = data.context || "";
    state.acIndex = -1;

    if (suggestions.length === 0) {
        hideAutocomplete();
        return;
    }

    const prefix = data.prefix || "";
    const itemsHtml = suggestions
        .map((item, idx) => {
            const word = item.word;
            const typed = escapeHtml(word.slice(0, prefix.length));
            const rest = escapeHtml(word.slice(prefix.length));
            return `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
        <li class="ac-item" role="option" data-index="${idx}">
          <span class="ac-item-left">
            <span class="ac-item-icon">${SEARCH_ICON_SVG}</span>
            <span><span class="ac-typed">${typed}</span><span class="ac-rest">${rest}</span></span>
          </span>
          <span class="ac-freq">${item.frequency} ${item.frequency === 1 ? "hit" : "hits"}</span>
        </li>`;
<<<<<<< HEAD
    })
    .join("");

  panel.innerHTML = `
=======
        })
        .join("");

    panel.innerHTML = `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    <ul class="ac-list">${itemsHtml}</ul>
    <div class="ac-footer">
      <span>Trie prefix match</span>
      <span>&uarr;&darr; navigate &middot; Enter search &middot; Esc close</span>
    </div>`;
<<<<<<< HEAD
  panel.hidden = false;
  document.getElementById(inputId).setAttribute("aria-expanded", "true");

  panel.querySelectorAll(".ac-item").forEach((li) => {
    li.addEventListener("mousedown", (e) => {
      e.preventDefault();
      applySuggestion(Number(li.dataset.index));
    });
  });
}

function applySuggestion(index) {
  const item = state.acItems[index];
  if (!item) return;
  const fullQuery = state.acContext ? `${state.acContext} ${item.word}` : item.word;
  hideAutocomplete();
  executeSearch(fullQuery);
}

function updateActiveSuggestion() {
  if (!state.acTarget) return;
  const panelId = state.acTarget === "home" ? "homeAutocomplete" : "headerAutocomplete";
  document.querySelectorAll(`#${panelId} .ac-item`).forEach((node, idx) => {
    node.classList.toggle("selected", idx === state.acIndex);
  });
}

function bindSearchInput(inputId, clearId, targetName, kbdHintId = null) {
  const input = document.getElementById(inputId);
  const clearBtn = document.getElementById(clearId);
  const kbdHint = kbdHintId ? document.getElementById(kbdHintId) : null;

  input.addEventListener("input", () => {
    const val = input.value;
    clearBtn.hidden = val.length === 0;
    if (kbdHint) kbdHint.hidden = val.length > 0;
    clearTimeout(state.acTimer);

    if (!val.trim() || val.endsWith(" ")) {
      hideAutocomplete();
      return;
    }

    state.acTimer = setTimeout(async () => {
      try {
        const data = await apiGet(`/api/autocomplete?q=${encodeURIComponent(val)}&limit=8`);
        if (document.activeElement === input) {
          renderAutocomplete(targetName, data);
        }
      } catch (err) {
        hideAutocomplete();
      }
    }, 80);
  });

  input.addEventListener("keydown", (e) => {
    if (state.acTarget !== targetName || state.acItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      state.acIndex = (state.acIndex + 1) % state.acItems.length;
      updateActiveSuggestion();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      state.acIndex = state.acIndex <= 0 ? state.acItems.length - 1 : state.acIndex - 1;
      updateActiveSuggestion();
    } else if (e.key === "Escape") {
      hideAutocomplete();
    } else if ((e.key === "Tab" || e.key === "Enter") && state.acIndex >= 0) {
      e.preventDefault();
      applySuggestion(state.acIndex);
    }
  });

  input.addEventListener("blur", () => {
    setTimeout(hideAutocomplete, 120);
  });

  clearBtn.addEventListener("click", () => {
    input.value = "";
    clearBtn.hidden = true;
    if (kbdHint) kbdHint.hidden = false;
    hideAutocomplete();
    input.focus();
  });
}

/* SEARCH EXECUTION & SERP */

async function executeSearch(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    resetSearchHome();
    return;
  }

  document.getElementById("homeSearchInput").value = trimmed;
  document.getElementById("headerSearchInput").value = trimmed;
  document.getElementById("homeClearBtn").hidden = false;
  document.getElementById("headerClearBtn").hidden = false;
  document.getElementById("homeKbdHint").hidden = true;
  hideAutocomplete();

  state.inResultsMode = true;
  state.selectedSerpCategory = "All";
  switchView("search");
  document.getElementById("searchHome").hidden = true;
  document.getElementById("searchResultsPage").hidden = false;
  window.scrollTo({ top: 0, behavior: "instant" });

  try {
    const data = await apiGet(`/api/search?q=${encodeURIComponent(trimmed)}&limit=15`);
    state.lastSearchData = data;
    state.activeTerms = data.tokens || [];
    renderSerpView();
  } catch (err) {
    document.getElementById("resultsList").innerHTML =
      `<div class="empty-state">Unable to reach the search server. Make sure <code>app.py</code> is running.</div>`;
    document.getElementById("serpSidebar").hidden = true;
  }
}

function renderSerpView() {
  const data = state.lastSearchData;
  if (!data) return;

  const allResults = data.results || [];
  renderSerpCategoryTabs(allResults);
  renderAutocorrectBanner(data.autocorrect);

  const filtered =
    state.selectedSerpCategory === "All"
      ? allResults
      : allResults.filter((r) => r.category === state.selectedSerpCategory);

  const meta = document.getElementById("resultsMeta");
  meta.textContent = `${filtered.length} ${
    filtered.length === 1 ? "result" : "results"
  } (${data.elapsed_ms} ms)`;

  renderSerpResults(filtered, data);
  renderKnowledgeSidebar(filtered, data);
}

function renderSerpCategoryTabs(results) {
  const strip = document.getElementById("serpCategoryTabs");
  const counts = new Map();
  results.forEach((r) => {
    counts.set(r.category, (counts.get(r.category) || 0) + 1);
  });

  const tabs = [["All", results.length], ...Array.from(counts.entries())];
  strip.innerHTML = tabs
    .map(
      ([cat, count]) => `
        <button class="serp-tab ${cat === state.selectedSerpCategory ? "active" : ""}" data-serp-cat="${escapeHtml(cat)}" type="button">
          ${escapeHtml(cat)} <span class="tab-count">${count}</span>
        </button>`
    )
    .join("");

  strip.querySelectorAll(".serp-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedSerpCategory = btn.dataset.serpCat;
      renderSerpView();
    });
  });
}

function renderAutocorrectBanner(info) {
  const banner = document.getElementById("autocorrectBanner");
  if (!info || !info.has_correction) {
    banner.hidden = true;
    banner.innerHTML = "";
    return;
  }

  const changedPills = (info.tokens || [])
    .filter((t) => !t.known && t.distance !== null)
    .map(
      (t) =>
        `<span class="dym-pill">${escapeHtml(t.original)} &rarr; ${escapeHtml(
          t.corrected
        )} (d=${t.distance})</span>`
    )
    .join(" ");

  banner.innerHTML = `
    <span>Did you mean</span>
    <button class="dym-btn" id="didYouMeanBtn" type="button">${escapeHtml(
      info.suggested_query
=======
    panel.hidden = false;
    document.getElementById(inputId).setAttribute("aria-expanded", "true");

    panel.querySelectorAll(".ac-item").forEach((li) => {
        li.addEventListener("mousedown", (e) => {
            e.preventDefault();
            applySuggestion(Number(li.dataset.index));
        });
    });
}

function applySuggestion(index) {
    const item = state.acItems[index];
    if (!item) return;
    const fullQuery = state.acContext ? `${state.acContext} ${item.word}` : item.word;
    hideAutocomplete();
    executeSearch(fullQuery);
}

function updateActiveSuggestion() {
    if (!state.acTarget) return;
    const panelId = state.acTarget === "home" ? "homeAutocomplete" : "headerAutocomplete";
    document.querySelectorAll(`#${panelId} .ac-item`).forEach((node, idx) => {
        node.classList.toggle("selected", idx === state.acIndex);
    });
}

function bindSearchInput(inputId, clearId, targetName, kbdHintId = null) {
    const input = document.getElementById(inputId);
    const clearBtn = document.getElementById(clearId);
    const kbdHint = kbdHintId ? document.getElementById(kbdHintId) : null;

    input.addEventListener("input", () => {
        const val = input.value;
        clearBtn.hidden = val.length === 0;
        if (kbdHint) kbdHint.hidden = val.length > 0;
        clearTimeout(state.acTimer);

        if (!val.trim() || val.endsWith(" ")) {
            hideAutocomplete();
            return;
        }

        state.acTimer = setTimeout(async () => {
            try {
                const data = await apiGet(`/api/autocomplete?q=${encodeURIComponent(val)}&limit=8`);
                if (document.activeElement === input) {
                    renderAutocomplete(targetName, data);
                }
            } catch (err) {
                hideAutocomplete();
            }
        }, 80);
    });

    input.addEventListener("keydown", (e) => {
        if (state.acTarget !== targetName || state.acItems.length === 0) return;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            state.acIndex = (state.acIndex + 1) % state.acItems.length;
            updateActiveSuggestion();
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            state.acIndex = state.acIndex <= 0 ? state.acItems.length - 1 : state.acIndex - 1;
            updateActiveSuggestion();
        } else if (e.key === "Escape") {
            hideAutocomplete();
        } else if ((e.key === "Tab" || e.key === "Enter") && state.acIndex >= 0) {
            e.preventDefault();
            applySuggestion(state.acIndex);
        }
    });

    input.addEventListener("blur", () => {
        setTimeout(hideAutocomplete, 120);
    });

    clearBtn.addEventListener("click", () => {
        input.value = "";
        clearBtn.hidden = true;
        if (kbdHint) kbdHint.hidden = false;
        hideAutocomplete();
        input.focus();
    });
}

/* ==================== Search Execution & SERP ==================== */
async function executeSearch(query) {
    const trimmed = query.trim();
    if (!trimmed) {
        resetSearchHome();
        return;
    }

    document.getElementById("homeSearchInput").value = trimmed;
    document.getElementById("headerSearchInput").value = trimmed;
    document.getElementById("homeClearBtn").hidden = false;
    document.getElementById("headerClearBtn").hidden = false;
    document.getElementById("homeKbdHint").hidden = true;
    hideAutocomplete();

    state.inResultsMode = true;
    state.selectedSerpCategory = "All";
    switchView("search");
    document.getElementById("searchHome").hidden = true;
    document.getElementById("searchResultsPage").hidden = false;
    window.scrollTo({ top: 0, behavior: "instant" });

    try {
        const data = await apiGet(`/api/search?q=${encodeURIComponent(trimmed)}&limit=15`);
        state.lastSearchData = data;
        state.activeTerms = data.tokens || [];
        renderSerpView();
    } catch (err) {
        document.getElementById("resultsList").innerHTML =
            `<div class="empty-state">Unable to reach the search server. Make sure <code>app.py</code> is running.</div>`;
        document.getElementById("serpSidebar").hidden = true;
    }
}

function renderSerpView() {
    const data = state.lastSearchData;
    if (!data) return;

    const allResults = data.results || [];
    renderSerpCategoryTabs(allResults);
    renderAutocorrectBanner(data.autocorrect);

    const filtered =
        state.selectedSerpCategory === "All"
            ? allResults
            : allResults.filter((r) => r.category === state.selectedSerpCategory);

    const meta = document.getElementById("resultsMeta");
    meta.textContent = `${filtered.length} ${filtered.length === 1 ? "result" : "results"
        } (${data.elapsed_ms} ms)`;

    renderSerpResults(filtered, data);
    renderKnowledgeSidebar(filtered, data);
}

function renderSerpCategoryTabs(results) {
    const strip = document.getElementById("serpCategoryTabs");
    const counts = new Map();
    results.forEach((r) => {
        counts.set(r.category, (counts.get(r.category) || 0) + 1);
    });

    const tabs = [["All", results.length], ...Array.from(counts.entries())];
    strip.innerHTML = tabs
        .map(
            ([cat, count]) => `
        <button class="serp-tab ${cat === state.selectedSerpCategory ? "active" : ""}" data-serp-cat="${escapeHtml(cat)}" type="button">
          ${escapeHtml(cat)} <span class="tab-count">${count}</span>
        </button>`
        )
        .join("");

    strip.querySelectorAll(".serp-tab").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.selectedSerpCategory = btn.dataset.serpCat;
            renderSerpView();
        });
    });
}

function renderAutocorrectBanner(info) {
    const banner = document.getElementById("autocorrectBanner");
    if (!info || !info.has_correction) {
        banner.hidden = true;
        banner.innerHTML = "";
        return;
    }

    const changedPills = (info.tokens || [])
        .filter((t) => !t.known && t.distance !== null)
        .map(
            (t) =>
                `<span class="dym-pill">${escapeHtml(t.original)} &rarr; ${escapeHtml(
                    t.corrected
                )} (d=${t.distance})</span>`
        )
        .join(" ");

    banner.innerHTML = `
    <span>Did you mean</span>
    <button class="dym-btn" id="didYouMeanBtn" type="button">${escapeHtml(
        info.suggested_query
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    )}</button>
    <span>?</span>
    ${changedPills}
  `;
<<<<<<< HEAD
  banner.hidden = false;

  document.getElementById("didYouMeanBtn").addEventListener("click", () => {
    executeSearch(info.suggested_query);
  });
}

function renderSerpResults(results, data) {
  const list = document.getElementById("resultsList");
  if (results.length === 0) {
    const suggestion =
      data.autocorrect && data.autocorrect.has_correction
        ? ` Try <button class="link-btn" id="emptySuggestionBtn" type="button">${escapeHtml(
            data.autocorrect.suggested_query
          )}</button> instead.`
        : " Try a broader keyword or browse the Library.";
    list.innerHTML = `<div class="empty-state">No documents matched <strong>${escapeHtml(
      data.query
    )}</strong>.${suggestion}</div>`;
    const btn = document.getElementById("emptySuggestionBtn");
    if (btn) {
      btn.addEventListener("click", () => executeSearch(data.autocorrect.suggested_query));
    }
    return;
  }

  list.innerHTML = results
    .map((item) => {
      const docCode = item.filename.slice(0, 5).replace("doc", "#");
      const rows = (item.breakdown || [])
        .map(
          (b) => `
=======
    banner.hidden = false;

    document.getElementById("didYouMeanBtn").addEventListener("click", () => {
        executeSearch(info.suggested_query);
    });
}

function renderSerpResults(results, data) {
    const list = document.getElementById("resultsList");
    if (results.length === 0) {
        const suggestion =
            data.autocorrect && data.autocorrect.has_correction
                ? ` Try <button class="link-btn" id="emptySuggestionBtn" type="button">${escapeHtml(
                    data.autocorrect.suggested_query
                )}</button> instead.`
                : " Try a broader keyword or browse the Library.";
        list.innerHTML = `<div class="empty-state">No documents matched <strong>${escapeHtml(
            data.query
        )}</strong>.${suggestion}</div>`;
        const btn = document.getElementById("emptySuggestionBtn");
        if (btn) {
            btn.addEventListener("click", () => executeSearch(data.autocorrect.suggested_query));
        }
        return;
    }

    list.innerHTML = results
        .map((item) => {
            const docCode = item.filename.slice(0, 5).replace("doc", "#");
            const rows = (item.breakdown || [])
                .map(
                    (b) => `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
          <tr>
            <td class="mono">${escapeHtml(b.term)}</td>
            <td class="mono">${b.count}</td>
            <td class="mono">${b.tf}</td>
            <td class="mono">${b.df}</td>
            <td class="mono">${b.idf}</td>
            <td class="mono">${b.title_match ? `+${b.title_boost}` : "—"}</td>
            <td class="mono"><strong>${b.term_score}</strong></td>
          </tr>`
<<<<<<< HEAD
        )
        .join("");

      return `
=======
                )
                .join("");

            return `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
        <article class="serp-result">
          <div class="serp-breadcrumb">
            <span class="serp-favicon">${escapeHtml(docCode)}</span>
            <div class="serp-url-stack">
              <span class="serp-site">${escapeHtml(item.category)}</span>
              <span class="serp-path">lexicon.local &rsaquo; docs &rsaquo; ${escapeHtml(item.filename)}</span>
            </div>
          </div>

          <button class="serp-title" data-doc-id="${item.doc_id}" type="button">
            ${highlightTerms(item.title, item.matched_terms)}
          </button>

          <p class="serp-snippet">${highlightTerms(item.snippet, item.matched_terms)}</p>

          <div class="serp-meta-foot">
            <span class="serp-score">TF-IDF ${item.score.toFixed(4)}</span>
            <span class="dot">&middot;</span>
            <span>${escapeHtml(item.match_coverage)} terms</span>
            <span class="dot">&middot;</span>
            <span>${item.word_count} words</span>
            <span class="dot">&middot;</span>
            <button class="text-action toggle-breakdown" type="button" data-target="bd-${item.doc_id}">
              Score breakdown
            </button>
          </div>

          <div id="bd-${item.doc_id}" class="breakdown-box" hidden>
            <table class="data-table">
              <thead>
                <tr>
                  <th>Term</th>
                  <th>Count</th>
                  <th>TF</th>
                  <th>DF</th>
                  <th>IDF</th>
                  <th>Title Boost</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </article>`;
<<<<<<< HEAD
    })
    .join("");

  list.querySelectorAll("[data-doc-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openDocumentModal(Number(btn.dataset.docId), data.tokens || []);
    });
  });

  list.querySelectorAll(".toggle-breakdown").forEach((btn) => {
    btn.addEventListener("click", () => {
      const box = document.getElementById(btn.dataset.target);
      const isHidden = box.hidden;
      box.hidden = !isHidden;
      btn.textContent = isHidden ? "Hide breakdown" : "Score breakdown";
    });
  });
}

function renderKnowledgeSidebar(results, data) {
  const sidebar = document.getElementById("serpSidebar");
  if (results.length === 0) {
    sidebar.hidden = true;
    sidebar.innerHTML = "";
    return;
  }

  const top = results[0];
  const [matchedStr, totalStr] = String(top.match_coverage).split("/");
  const coveragePct =
    Number(totalStr) > 0 ? Math.round((Number(matchedStr) / Number(totalStr)) * 100) : 100;

  // Collect unique query term DF/IDF stats from result breakdowns
  const termMap = new Map();
  results.forEach((r) => {
    (r.breakdown || []).forEach((b) => {
      if (!termMap.has(b.term)) {
        termMap.set(b.term, { df: b.df, idf: b.idf });
      }
    });
  });

  const insightsHtml = Array.from(termMap.entries())
    .map(
      ([term, info]) => `
=======
        })
        .join("");

    list.querySelectorAll("[data-doc-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
            openDocumentModal(Number(btn.dataset.docId), data.tokens || []);
        });
    });

    list.querySelectorAll(".toggle-breakdown").forEach((btn) => {
        btn.addEventListener("click", () => {
            const box = document.getElementById(btn.dataset.target);
            const isHidden = box.hidden;
            box.hidden = !isHidden;
            btn.textContent = isHidden ? "Hide breakdown" : "Score breakdown";
        });
    });
}

function renderKnowledgeSidebar(results, data) {
    const sidebar = document.getElementById("serpSidebar");
    if (results.length === 0) {
        sidebar.hidden = true;
        sidebar.innerHTML = "";
        return;
    }

    const top = results[0];
    const [matchedStr, totalStr] = String(top.match_coverage).split("/");
    const coveragePct =
        Number(totalStr) > 0 ? Math.round((Number(matchedStr) / Number(totalStr)) * 100) : 100;

    // Collect unique query term DF/IDF stats from result breakdowns
    const termMap = new Map();
    results.forEach((r) => {
        (r.breakdown || []).forEach((b) => {
            if (!termMap.has(b.term)) {
                termMap.set(b.term, { df: b.df, idf: b.idf });
            }
        });
    });

    const insightsHtml = Array.from(termMap.entries())
        .map(
            ([term, info]) => `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
        <div class="term-insight-row">
          <button class="term-insight-btn" data-inspect-term="${escapeHtml(term)}" type="button">${escapeHtml(term)}</button>
          <span class="term-insight-meta">df=${info.df} &middot; idf=${info.idf}</span>
        </div>`
<<<<<<< HEAD
    )
    .join("");

  sidebar.innerHTML = `
=======
        )
        .join("");

    sidebar.innerHTML = `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    <div class="knowledge-card">
      <div class="kc-eyebrow">
        <span>Top Match</span>
        <span class="mono">${escapeHtml(top.filename.slice(0, 5))}</span>
      </div>
      <h3 class="kc-title">${escapeHtml(top.title)}</h3>
      <p class="kc-excerpt">${highlightTerms(top.snippet, top.matched_terms)}</p>

      <div class="kc-stats">
        <div class="kc-stat">
          <span class="kc-stat-label">TF-IDF Score</span>
          <span class="kc-stat-val">${top.score.toFixed(4)}</span>
        </div>
        <div class="kc-stat">
          <span class="kc-stat-label">Term Coverage</span>
          <span class="kc-stat-val">${escapeHtml(top.match_coverage)} (${coveragePct}%)</span>
        </div>
      </div>

      <div class="coverage-bar" aria-hidden="true">
        <div class="coverage-fill" style="width:${coveragePct}%"></div>
      </div>

      <button class="kc-cta" id="kcOpenTopBtn" type="button">Open full document</button>
    </div>

<<<<<<< HEAD
    ${
      insightsHtml
        ? `
=======
    ${insightsHtml
            ? `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
      <div class="knowledge-card">
        <div class="kc-eyebrow">
          <span>Query Terms</span>
          <span>Click to inspect</span>
        </div>
        <div class="term-insight-list">${insightsHtml}</div>
      </div>`
<<<<<<< HEAD
        : ""
    }
  `;

  sidebar.hidden = false;

  document.getElementById("kcOpenTopBtn").addEventListener("click", () => {
    openDocumentModal(top.doc_id, data.tokens || []);
  });

  sidebar.querySelectorAll("[data-inspect-term]").forEach((btn) => {
    btn.addEventListener("click", () => jumpToLabTerm(btn.dataset.inspectTerm));
  });
=======
            : ""
        }
  `;

    sidebar.hidden = false;

    document.getElementById("kcOpenTopBtn").addEventListener("click", () => {
        openDocumentModal(top.doc_id, data.tokens || []);
    });

    sidebar.querySelectorAll("[data-inspect-term]").forEach((btn) => {
        btn.addEventListener("click", () => jumpToLabTerm(btn.dataset.inspectTerm));
    });
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
}

/* ==================== Document Reader Modal ==================== */
async function openDocumentModal(docId, highlightList = []) {
<<<<<<< HEAD
  const modal = document.getElementById("docModal");
  try {
    const doc = await apiGet(`/api/document?id=${docId}`);
    state.currentModalText = `${doc.title}\n\n${doc.body}`;

    const readMin = Math.max(1, Math.round(doc.word_count / 200));
    document.getElementById("modalCategory").textContent = doc.category;
    document.getElementById("modalFilename").textContent = doc.filename;
    document.getElementById("modalWords").textContent = `${doc.word_count} words · ${readMin} min read`;
    document.getElementById("modalTitle").innerHTML = highlightTerms(doc.title, highlightList);
    document.getElementById("modalCopyBtn").textContent = "Copy";

    const paragraphs = doc.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${highlightTerms(p, highlightList)}</p>`)
      .join("");
    document.getElementById("modalBody").innerHTML = paragraphs;

    modal.hidden = false;
    document.body.style.overflow = "hidden";
  } catch (err) {
    console.error(err);
  }
}

function closeDocumentModal() {
  document.getElementById("docModal").hidden = true;
  document.body.style.overflow = "";
=======
    const modal = document.getElementById("docModal");
    try {
        const doc = await apiGet(`/api/document?id=${docId}`);
        state.currentModalText = `${doc.title}\n\n${doc.body}`;

        const readMin = Math.max(1, Math.round(doc.word_count / 200));
        document.getElementById("modalCategory").textContent = doc.category;
        document.getElementById("modalFilename").textContent = doc.filename;
        document.getElementById("modalWords").textContent = `${doc.word_count} words · ${readMin} min read`;
        document.getElementById("modalTitle").innerHTML = highlightTerms(doc.title, highlightList);
        document.getElementById("modalCopyBtn").textContent = "Copy";

        const paragraphs = doc.body
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p) => `<p>${highlightTerms(p, highlightList)}</p>`)
            .join("");
        document.getElementById("modalBody").innerHTML = paragraphs;

        modal.hidden = false;
        document.body.style.overflow = "hidden";
    } catch (err) {
        console.error(err);
    }
}

function closeDocumentModal() {
    document.getElementById("docModal").hidden = true;
    document.body.style.overflow = "";
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
}

/* ==================== Library View ==================== */
async function loadLibrary() {
<<<<<<< HEAD
  const data = await apiGet("/api/documents");
  state.documents = data.documents || [];
  renderLibraryFilters();
  renderLibraryGrid();
}

function renderLibraryFilters() {
  const categories = ["All", ...new Set(state.documents.map((d) => d.category))];
  const wrap = document.getElementById("categoryFilters");
  wrap.innerHTML = categories
    .map(
      (cat) =>
        `<button class="filter-pill ${
          cat === state.selectedCategory ? "active" : ""
        }" data-cat="${escapeHtml(cat)}" type="button">${escapeHtml(cat)}</button>`
    )
    .join("");

  wrap.querySelectorAll(".filter-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedCategory = btn.dataset.cat;
      renderLibraryFilters();
      renderLibraryGrid();
    });
  });
}

function renderLibraryGrid() {
  const filtered =
    state.selectedCategory === "All"
      ? state.documents
      : state.documents.filter((d) => d.category === state.selectedCategory);

  const grid = document.getElementById("libraryGrid");
  grid.innerHTML = filtered
    .map(
      (doc) => `
=======
    const data = await apiGet("/api/documents");
    state.documents = data.documents || [];
    renderLibraryFilters();
    renderLibraryGrid();
}

function renderLibraryFilters() {
    const categories = ["All", ...new Set(state.documents.map((d) => d.category))];
    const wrap = document.getElementById("categoryFilters");
    wrap.innerHTML = categories
        .map(
            (cat) =>
                `<button class="filter-pill ${cat === state.selectedCategory ? "active" : ""
                }" data-cat="${escapeHtml(cat)}" type="button">${escapeHtml(cat)}</button>`
        )
        .join("");

    wrap.querySelectorAll(".filter-pill").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.selectedCategory = btn.dataset.cat;
            renderLibraryFilters();
            renderLibraryGrid();
        });
    });
}

function renderLibraryGrid() {
    const filtered =
        state.selectedCategory === "All"
            ? state.documents
            : state.documents.filter((d) => d.category === state.selectedCategory);

    const grid = document.getElementById("libraryGrid");
    grid.innerHTML = filtered
        .map(
            (doc) => `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
      <button class="doc-card" data-doc-id="${doc.doc_id}" type="button">
        <div>
          <span class="badge">${escapeHtml(doc.category)}</span>
          <div class="doc-card-title">${escapeHtml(doc.title)}</div>
        </div>
        <div class="doc-card-foot">
          <span class="mono">${escapeHtml(doc.filename)}</span>
          <span>${doc.word_count} w</span>
        </div>
      </button>`
<<<<<<< HEAD
    )
    .join("");

  grid.querySelectorAll(".doc-card").forEach((btn) => {
    btn.addEventListener("click", () => openDocumentModal(Number(btn.dataset.docId), []));
  });
=======
        )
        .join("");

    grid.querySelectorAll(".doc-card").forEach((btn) => {
        btn.addEventListener("click", () => openDocumentModal(Number(btn.dataset.docId), []));
    });
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
}

/* ==================== Algorithm Lab ==================== */
async function loadLabStats() {
<<<<<<< HEAD
  const stats = await apiGet("/api/stats");
  const pt = stats.hash_tables.postings_table;
  document.getElementById("hashHealthGrid").innerHTML = `
=======
    const stats = await apiGet("/api/stats");
    const pt = stats.hash_tables.postings_table;
    document.getElementById("hashHealthGrid").innerHTML = `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    <div class="health-tile">
      <span class="health-label">HashTable Capacity</span>
      <span class="health-value">${pt.capacity}</span>
    </div>
    <div class="health-tile">
      <span class="health-label">Load Factor</span>
      <span class="health-value">${pt.load_factor}</span>
    </div>
    <div class="health-tile">
      <span class="health-label">Collisions (Chained)</span>
      <span class="health-value">${pt.collisions}</span>
    </div>
    <div class="health-tile">
      <span class="health-label">Max Chain Length</span>
      <span class="health-value">${pt.max_chain_length}</span>
    </div>
    <div class="health-tile">
      <span class="health-label">Trie Total Nodes</span>
      <span class="health-value">${stats.trie_nodes.toLocaleString()}</span>
    </div>
  `;
}

async function runTrieTrace() {
<<<<<<< HEAD
  const prefix = document.getElementById("trieInput").value.trim();
  const out = document.getElementById("trieOutput");
  if (!prefix) {
    out.innerHTML = `<p class="muted">Enter a prefix to trace its Trie path.</p>`;
    return;
  }

  const data = await apiGet(`/api/inspect/trie?prefix=${encodeURIComponent(prefix)}`);
  const pathHtml = (data.steps || [])
    .map((step) => {
      const cls = step.found ? "trie-node" : "trie-node missing";
      const sub = step.found
        ? step.is_end
          ? `end (${step.frequency})`
          : `${step.available_branches.length} edges`
        : "miss";
      return `
=======
    const prefix = document.getElementById("trieInput").value.trim();
    const out = document.getElementById("trieOutput");
    if (!prefix) {
        out.innerHTML = `<p class="muted">Enter a prefix to trace its Trie path.</p>`;
        return;
    }

    const data = await apiGet(`/api/inspect/trie?prefix=${encodeURIComponent(prefix)}`);
    const pathHtml = (data.steps || [])
        .map((step) => {
            const cls = step.found ? "trie-node" : "trie-node missing";
            const sub = step.found
                ? step.is_end
                    ? `end (${step.frequency})`
                    : `${step.available_branches.length} edges`
                : "miss";
            return `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
        <span class="trie-arrow">&rarr;</span>
        <div class="${cls}" title="Next branches: ${escapeHtml(step.available_branches.join(", "))}">
          <span class="trie-char">${escapeHtml(step.char)}</span>
          <span class="trie-sub">${sub}</span>
        </div>`;
<<<<<<< HEAD
    })
    .join("");

  const pills = (data.suggestions || [])
    .map(
      (s) =>
        `<span class="suggestion-pill">${escapeHtml(s.word)} <span class="pill-count">${s.frequency}</span></span>`
    )
    .join("");

  out.innerHTML = `
=======
        })
        .join("");

    const pills = (data.suggestions || [])
        .map(
            (s) =>
                `<span class="suggestion-pill">${escapeHtml(s.word)} <span class="pill-count">${s.frequency}</span></span>`
        )
        .join("");

    out.innerHTML = `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    <div class="trie-path">
      <div class="trie-node">
        <span class="trie-char">&empty;</span>
        <span class="trie-sub">root</span>
      </div>
      ${pathHtml}
    </div>
    <p class="summary-line">
<<<<<<< HEAD
      ${
        data.found
          ? `Completions for <code>${escapeHtml(data.prefix)}</code> (${data.suggestions.length} shown, sorted by frequency):`
          : `No word in the Trie starts with <code>${escapeHtml(data.prefix)}</code>.`
      }
=======
      ${data.found
            ? `Completions for <code>${escapeHtml(data.prefix)}</code> (${data.suggestions.length} shown, sorted by frequency):`
            : `No word in the Trie starts with <code>${escapeHtml(data.prefix)}</code>.`
        }
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    </p>
    <div class="suggestion-pills">${pills}</div>
  `;
}

async function runTermLookup() {
<<<<<<< HEAD
  const term = document.getElementById("termInput").value.trim();
  const out = document.getElementById("termOutput");
  if (!term) {
    out.innerHTML = `<p class="muted">Enter a term to inspect its posting list.</p>`;
    return;
  }

  const data = await apiGet(`/api/inspect/term?term=${encodeURIComponent(term)}`);
  if (!data.found) {
    const hints = (data.suggestions || [])
      .map((s) => `<span class="suggestion-pill">${escapeHtml(s.word)} (d=${s.distance})</span>`)
      .join(" ");
    out.innerHTML = `
      <p class="summary-line"><code>${escapeHtml(data.term)}</code> was not found in the inverted index.</p>
      ${hints ? `<div class="suggestion-pills">${hints}</div>` : ""}
    `;
    return;
  }

  const rows = (data.postings || [])
    .map(
      (p) => `
=======
    const term = document.getElementById("termInput").value.trim();
    const out = document.getElementById("termOutput");
    if (!term) {
        out.innerHTML = `<p class="muted">Enter a term to inspect its posting list.</p>`;
        return;
    }

    const data = await apiGet(`/api/inspect/term?term=${encodeURIComponent(term)}`);
    if (!data.found) {
        const hints = (data.suggestions || [])
            .map((s) => `<span class="suggestion-pill">${escapeHtml(s.word)} (d=${s.distance})</span>`)
            .join(" ");
        out.innerHTML = `
      <p class="summary-line"><code>${escapeHtml(data.term)}</code> was not found in the inverted index.</p>
      ${hints ? `<div class="suggestion-pills">${hints}</div>` : ""}
    `;
        return;
    }

    const rows = (data.postings || [])
        .map(
            (p) => `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
      <tr>
        <td class="mono">${escapeHtml(p.filename)}</td>
        <td>${escapeHtml(p.title)}</td>
        <td class="mono">${p.term_freq}</td>
        <td>${p.title_match ? "Yes" : "No"}</td>
        <td class="mono">[${p.positions.join(", ")}]</td>
      </tr>`
<<<<<<< HEAD
    )
    .join("");

  out.innerHTML = `
=======
        )
        .join("");

    out.innerHTML = `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    <p class="summary-line">
      Term <code>${escapeHtml(data.term)}</code> &middot;
      Global frequency: <strong>${data.global_frequency}</strong> &middot;
      Doc frequency: <strong>${data.doc_frequency}</strong> &middot;
      Smoothed IDF: <strong>${data.idf}</strong>
    </p>
    <div style="overflow-x:auto">
      <table class="data-table">
        <thead>
          <tr>
            <th>Document</th>
            <th>Title</th>
            <th>Count</th>
            <th>In Title</th>
            <th>Token Positions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

async function runLevMatrix() {
<<<<<<< HEAD
  const a = document.getElementById("levSource").value.trim();
  const b = document.getElementById("levTarget").value.trim();
  const out = document.getElementById("levOutput");
  if (!a && !b) {
    out.innerHTML = `<p class="muted">Enter two words to compute their DP table.</p>`;
    return;
  }

  const data = await apiGet(
    `/api/inspect/edit-distance?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`
  );
  const pathSet = new Set((data.path || []).map(([r, c]) => `${r},${c}`));
  const m = data.source.length;
  const n = data.target.length;

  let headerCols = `<th></th><th>&empty;</th>`;
  for (let j = 0; j < n; j++) headerCols += `<th>${escapeHtml(data.target[j])}</th>`;

  let bodyRows = "";
  for (let i = 0; i <= m; i++) {
    const rowLabel = i === 0 ? "&empty;" : escapeHtml(data.source[i - 1]);
    let cells = `<th>${rowLabel}</th>`;
    for (let j = 0; j <= n; j++) {
      let cls = "";
      if (i === m && j === n) cls = "final-cell";
      else if (pathSet.has(`${i},${j}`)) cls = "on-path";
      cells += `<td class="${cls}">${data.matrix[i][j]}</td>`;
    }
    bodyRows += `<tr>${cells}</tr>`;
  }

  out.innerHTML = `
=======
    const a = document.getElementById("levSource").value.trim();
    const b = document.getElementById("levTarget").value.trim();
    const out = document.getElementById("levOutput");
    if (!a && !b) {
        out.innerHTML = `<p class="muted">Enter two words to compute their DP table.</p>`;
        return;
    }

    const data = await apiGet(
        `/api/inspect/edit-distance?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`
    );
    const pathSet = new Set((data.path || []).map(([r, c]) => `${r},${c}`));
    const m = data.source.length;
    const n = data.target.length;

    let headerCols = `<th></th><th>&empty;</th>`;
    for (let j = 0; j < n; j++) headerCols += `<th>${escapeHtml(data.target[j])}</th>`;

    let bodyRows = "";
    for (let i = 0; i <= m; i++) {
        const rowLabel = i === 0 ? "&empty;" : escapeHtml(data.source[i - 1]);
        let cells = `<th>${rowLabel}</th>`;
        for (let j = 0; j <= n; j++) {
            let cls = "";
            if (i === m && j === n) cls = "final-cell";
            else if (pathSet.has(`${i},${j}`)) cls = "on-path";
            cells += `<td class="${cls}">${data.matrix[i][j]}</td>`;
        }
        bodyRows += `<tr>${cells}</tr>`;
    }

    out.innerHTML = `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    <p class="summary-line">
      Levenshtein distance between <code>${escapeHtml(data.source)}</code> and
      <code>${escapeHtml(data.target)}</code> is <strong>${data.distance}</strong>.
    </p>
    <div class="matrix-scroll">
      <table class="dp-table">
        <thead><tr>${headerCols}</tr></thead>
        <tbody>${bodyRows}</tbody>
      </table>
    </div>
  `;
}

/* ==================== Standard Test Cases ==================== */
async function runStandardTests() {
<<<<<<< HEAD
  const summary = document.getElementById("testsSummary");
  const out = document.getElementById("testsOutput");
  summary.innerHTML = `<div class="summary-banner pass">Running checks against dataset/STANDARD_TEST_CASES.md...</div>`;

  const data = await apiGet("/api/tests");
  summary.innerHTML = `
=======
    const summary = document.getElementById("testsSummary");
    const out = document.getElementById("testsOutput");
    summary.innerHTML = `<div class="summary-banner pass">Running checks against dataset/STANDARD_TEST_CASES.md...</div>`;

    const data = await apiGet("/api/tests");
    summary.innerHTML = `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    <div class="summary-banner ${data.all_passed ? "pass" : "fail"}">
      <span>${data.all_passed ? "All standard test cases passed" : "Some checks did not match"}</span>
      <span class="mono">${data.passed} / ${data.total}</span>
    </div>
  `;

<<<<<<< HEAD
  const searchRows = data.search
    .map((r) => {
      const shortTop = r.actual_top
        .map(
          (f) => `<span class="badge mono" title="${escapeHtml(f)}">${escapeHtml(f.slice(0, 5))}</span>`
        )
        .join(" ");
      return `
=======
    const searchRows = data.search
        .map((r) => {
            const shortTop = r.actual_top
                .map(
                    (f) => `<span class="badge mono" title="${escapeHtml(f)}">${escapeHtml(f.slice(0, 5))}</span>`
                )
                .join(" ");
            return `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
      <tr>
        <td><button class="link-btn" data-try-search="${escapeHtml(r.query)}" type="button">${escapeHtml(r.query)}</button></td>
        <td class="mono">${escapeHtml(r.expected_top1)}</td>
        <td class="mono">${escapeHtml(r.actual_top1 || "—")}</td>
        <td>${shortTop}</td>
        <td><span class="status-pill ${r.passed ? "pass" : "fail"}">${r.passed ? "PASS" : "FAIL"}</span></td>
      </tr>`;
<<<<<<< HEAD
    })
    .join("");

  const acRows = data.autocomplete
    .map(
      (r) => `
=======
        })
        .join("");

    const acRows = data.autocomplete
        .map(
            (r) => `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
      <tr>
        <td class="mono">${escapeHtml(r.prefix)}</td>
        <td class="mono">${escapeHtml(r.expected.join(", "))}</td>
        <td class="mono">${escapeHtml(r.actual.slice(0, 6).join(", "))}</td>
        <td><span class="status-pill ${r.passed ? "pass" : "fail"}">${r.passed ? "PASS" : "FAIL"}</span></td>
      </tr>`
<<<<<<< HEAD
    )
    .join("");

  const spellRows = data.autocorrect
    .map(
      (r) => `
=======
        )
        .join("");

    const spellRows = data.autocorrect
        .map(
            (r) => `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
      <tr>
        <td><button class="link-btn" data-try-search="${escapeHtml(r.input)}" type="button">${escapeHtml(r.input)}</button></td>
        <td class="mono">${escapeHtml(r.expected)}</td>
        <td class="mono">${escapeHtml(r.actual || "—")}</td>
        <td class="mono">${r.actual_distance ?? "—"} (exp ${r.expected_distance})</td>
        <td><span class="status-pill ${r.passed ? "pass" : "fail"}">${r.passed ? "PASS" : "FAIL"}</span></td>
      </tr>`
<<<<<<< HEAD
    )
    .join("");

  out.innerHTML = `
=======
        )
        .join("");

    out.innerHTML = `
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
    <div class="card test-card">
      <h3>1. Search &amp; Ranking (TF-IDF)</h3>
      <div style="overflow-x:auto">
        <table class="data-table">
          <thead><tr><th>Query</th><th>Expected #1</th><th>Actual #1</th><th>Top 3</th><th>Status</th></tr></thead>
          <tbody>${searchRows}</tbody>
        </table>
      </div>
    </div>

    <div class="card test-card">
      <h3>2. Autocomplete (Trie Prefix Tree)</h3>
      <div style="overflow-x:auto">
        <table class="data-table">
          <thead><tr><th>Prefix</th><th>Expected Words</th><th>Actual Suggestions</th><th>Status</th></tr></thead>
          <tbody>${acRows}</tbody>
        </table>
      </div>
    </div>

    <div class="card test-card">
      <h3>3. Autocorrect (Levenshtein Edit Distance)</h3>
      <div style="overflow-x:auto">
        <table class="data-table">
          <thead><tr><th>Typo</th><th>Expected</th><th>Actual #1</th><th>Distance</th><th>Status</th></tr></thead>
          <tbody>${spellRows}</tbody>
        </table>
      </div>
    </div>
  `;

<<<<<<< HEAD
  out.querySelectorAll("[data-try-search]").forEach((btn) => {
    btn.addEventListener("click", () => executeSearch(btn.dataset.trySearch));
  });
=======
    out.querySelectorAll("[data-try-search]").forEach((btn) => {
        btn.addEventListener("click", () => executeSearch(btn.dataset.trySearch));
    });
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
}

/* ==================== Event Wiring ==================== */
function bindEvents() {
<<<<<<< HEAD
  document.getElementById("brandHome").addEventListener("click", resetSearchHome);

  document.querySelectorAll(".nav-link").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  document.querySelectorAll("[data-jump-view]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.jumpView));
  });

  bindSearchInput("homeSearchInput", "homeClearBtn", "home", "homeKbdHint");
  bindSearchInput("headerSearchInput", "headerClearBtn", "header");

  document.getElementById("homeSearchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    executeSearch(document.getElementById("homeSearchInput").value);
  });

  document.getElementById("headerSearchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    executeSearch(document.getElementById("headerSearchInput").value);
  });

  document.querySelectorAll(".query-chip[data-query]").forEach((btn) => {
    btn.addEventListener("click", () => executeSearch(btn.dataset.query));
  });

  // Global "/" shortcut to focus search bar
  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    const inField = tag === "INPUT" || tag === "TEXTAREA" || e.target.isContentEditable;
    if (e.key === "/" && !inField && document.getElementById("docModal").hidden) {
      e.preventDefault();
      if (state.activeView === "search" && !state.inResultsMode) {
        document.getElementById("homeSearchInput").focus();
      } else {
        syncHeaderChrome();
        const headerInput = document.getElementById("headerSearchInput");
        headerInput.focus();
        headerInput.select();
      }
    }
    if (e.key === "Escape" && !document.getElementById("docModal").hidden) {
      closeDocumentModal();
    }
  });

  // Lab sub-tabs
  document.querySelectorAll(".lab-subtab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.lab;
      document.querySelectorAll(".lab-subtab").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".lab-panel").forEach((panel) => {
        panel.hidden = panel.id !== `lab-${target}`;
      });
    });
  });

  document.getElementById("trieRunBtn").addEventListener("click", runTrieTrace);
  document.getElementById("trieInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runTrieTrace();
  });
  document.querySelectorAll("[data-trie]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("trieInput").value = btn.dataset.trie;
      runTrieTrace();
    });
  });

  document.getElementById("termRunBtn").addEventListener("click", runTermLookup);
  document.getElementById("termInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runTermLookup();
  });
  document.querySelectorAll("[data-term]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("termInput").value = btn.dataset.term;
      runTermLookup();
    });
  });

  document.getElementById("levRunBtn").addEventListener("click", runLevMatrix);
  document.getElementById("levSource").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runLevMatrix();
  });
  document.getElementById("levTarget").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runLevMatrix();
  });
  document.querySelectorAll("[data-leva]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("levSource").value = btn.dataset.leva;
      document.getElementById("levTarget").value = btn.dataset.levb;
      runLevMatrix();
    });
  });

  document.getElementById("rerunTestsBtn").addEventListener("click", runStandardTests);

  // Modal controls
  document.getElementById("modalClose").addEventListener("click", closeDocumentModal);
  document.getElementById("docModal").addEventListener("click", (e) => {
    if (e.target.id === "docModal") closeDocumentModal();
  });
  document.getElementById("modalCopyBtn").addEventListener("click", async () => {
    const btn = document.getElementById("modalCopyBtn");
    try {
      await navigator.clipboard.writeText(state.currentModalText);
      btn.textContent = "Copied!";
      setTimeout(() => {
        btn.textContent = "Copy";
      }, 1500);
    } catch (err) {
      btn.textContent = "Copy failed";
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  syncHeaderChrome();
  bindEvents();
  loadStats();
  document.getElementById("homeSearchInput").focus();
});


=======
    document.getElementById("brandHome").addEventListener("click", resetSearchHome);

    document.querySelectorAll(".nav-link").forEach((btn) => {
        btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    document.querySelectorAll("[data-jump-view]").forEach((btn) => {
        btn.addEventListener("click", () => switchView(btn.dataset.jumpView));
    });

    bindSearchInput("homeSearchInput", "homeClearBtn", "home", "homeKbdHint");
    bindSearchInput("headerSearchInput", "headerClearBtn", "header");

    document.getElementById("homeSearchForm").addEventListener("submit", (e) => {
        e.preventDefault();
        executeSearch(document.getElementById("homeSearchInput").value);
    });

    document.getElementById("headerSearchForm").addEventListener("submit", (e) => {
        e.preventDefault();
        executeSearch(document.getElementById("headerSearchInput").value);
    });

    document.querySelectorAll(".query-chip[data-query]").forEach((btn) => {
        btn.addEventListener("click", () => executeSearch(btn.dataset.query));
    });

    // Global "/" shortcut to focus search bar
    document.addEventListener("keydown", (e) => {
        const tag = (e.target && e.target.tagName) || "";
        const inField = tag === "INPUT" || tag === "TEXTAREA" || e.target.isContentEditable;
        if (e.key === "/" && !inField && document.getElementById("docModal").hidden) {
            e.preventDefault();
            if (state.activeView === "search" && !state.inResultsMode) {
                document.getElementById("homeSearchInput").focus();
            } else {
                syncHeaderChrome();
                const headerInput = document.getElementById("headerSearchInput");
                headerInput.focus();
                headerInput.select();
            }
        }
        if (e.key === "Escape" && !document.getElementById("docModal").hidden) {
            closeDocumentModal();
        }
    });

    // Lab sub-tabs
    document.querySelectorAll(".lab-subtab").forEach((btn) => {
        btn.addEventListener("click", () => {
            const target = btn.dataset.lab;
            document.querySelectorAll(".lab-subtab").forEach((b) => b.classList.toggle("active", b === btn));
            document.querySelectorAll(".lab-panel").forEach((panel) => {
                panel.hidden = panel.id !== `lab-${target}`;
            });
        });
    });

    document.getElementById("trieRunBtn").addEventListener("click", runTrieTrace);
    document.getElementById("trieInput").addEventListener("keydown", (e) => {
        if (e.key === "Enter") runTrieTrace();
    });
    document.querySelectorAll("[data-trie]").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.getElementById("trieInput").value = btn.dataset.trie;
            runTrieTrace();
        });
    });

    document.getElementById("termRunBtn").addEventListener("click", runTermLookup);
    document.getElementById("termInput").addEventListener("keydown", (e) => {
        if (e.key === "Enter") runTermLookup();
    });
    document.querySelectorAll("[data-term]").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.getElementById("termInput").value = btn.dataset.term;
            runTermLookup();
        });
    });

    document.getElementById("levRunBtn").addEventListener("click", runLevMatrix);
    document.getElementById("levSource").addEventListener("keydown", (e) => {
        if (e.key === "Enter") runLevMatrix();
    });
    document.getElementById("levTarget").addEventListener("keydown", (e) => {
        if (e.key === "Enter") runLevMatrix();
    });
    document.querySelectorAll("[data-leva]").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.getElementById("levSource").value = btn.dataset.leva;
            document.getElementById("levTarget").value = btn.dataset.levb;
            runLevMatrix();
        });
    });

    document.getElementById("rerunTestsBtn").addEventListener("click", runStandardTests);

    // Modal controls
    document.getElementById("modalClose").addEventListener("click", closeDocumentModal);
    document.getElementById("docModal").addEventListener("click", (e) => {
        if (e.target.id === "docModal") closeDocumentModal();
    });
    document.getElementById("modalCopyBtn").addEventListener("click", async () => {
        const btn = document.getElementById("modalCopyBtn");
        try {
            await navigator.clipboard.writeText(state.currentModalText);
            btn.textContent = "Copied!";
            setTimeout(() => {
                btn.textContent = "Copy";
            }, 1500);
        } catch (err) {
            btn.textContent = "Copy failed";
        }
    });
}

document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    syncHeaderChrome();
    bindEvents();
    loadStats();
    document.getElementById("homeSearchInput").focus();
});
>>>>>>> 8f01882 (Fixed some typos and constructed the frontend side of the system)
