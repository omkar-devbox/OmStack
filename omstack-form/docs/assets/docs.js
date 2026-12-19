/* OmStack Form Documentation Interactive Script — Sidebar, Search, Copy Code & Theme */

(function () {
  const SEARCH_INDEX = [
    { title: "Overview", url: "index.html", desc: "Introduction, architecture flowchart, and documentation hub", keywords: "omstack form overview architecture flowchart home" },
    { title: "Installation & Setup", url: "installation.html", desc: "Prerequisites, npm install, tarball, CSS imports, playground", keywords: "install setup npm tarball css playground vite port 5173 build test" },
    { title: "Quick Start", url: "quick-start.html", desc: "Build your first schema-driven and hook-based forms in minutes", keywords: "quick start DynamicForm useForm useField hello world example" },
    { title: "Library Usage", url: "usage.html", desc: "Single package import system, backward-compatible sub-paths, tree-shaking & SSR", keywords: "single import exports entry points core fields select calendar validation resolvers schema devtools ssr tree shaking" },
    { title: "Form Creation", url: "form-creation.html", desc: "DynamicForm, JsonFormRenderer, FormBuilder, fromJsonSchema & FormLayout", keywords: "form creation DynamicForm DynamicFormProps store storeRef defaultValues values enableReinitialize serverErrors criteriaMode submitConcurrency showResetButton showCancelButton showRetryButton showArrayControls devTools fieldSize layout useDefaultCss" },
    { title: "Fields & Components", url: "fields.html", desc: "Basic, Choice, Number, Security, Media, File, Select, and DatePicker", keywords: "TextInput EmailInput PasswordInput Textarea Select DatePicker Checkbox Radio Switch Slider CurrencyInput PANInput GSTINInput AadhaarInput OTPInput FileInput SignaturePad RichTextEditor TagInput RatingInput ColorPicker" },
    { title: "Validation", url: "validation.html", desc: "Sync/async rules, Indian IDs, custom registry, Zod, Yup, Valibot", keywords: "validation rules required min max minLength maxLength email url pattern indianId pan gstin aadhaar zodResolver yupResolver valibotResolver standardSchemaResolver registerValidator criteriaMode" },
    { title: "Custom CSS & Theming", url: "theming.html", desc: "CSS custom properties (--sf-*), tokens, dark mode, useDefaultCss", keywords: "css theme theming tokensToCssVars styleConfigToCssVars dark mode light mode system useDefaultCss loadDefaultCss registerCustomCss unstyled classNames styles" },
    { title: "API Reference", url: "api-reference.html", desc: "Every export from omstack-form: hooks, store methods, engines, resolvers & helpers", keywords: "api reference useForm useField useFieldArray useWatch useFormMeta useRecovery useSelect computeVirtualRange dateEngine formatDateDisplay createFormStore FormProvider FormDevTools fieldRules dependentOptions waiting cn getByPath setByPath checkFieldAccess" },
    { title: "Advanced Features", url: "advanced.html", desc: "Declarative rules, computed fields, array controls, async defaults, cancel/retry, drafts, RBAC & DevTools", keywords: "advanced visibleWhen requiredWhen disabledWhen computed evaluateRule useRecovery draft localStorage undo redo RBAC roles permissions FormDevTools registerFieldType registerSource showArrayControls cancelSubmit retrySubmit serverErrors" },
    { title: "Examples & Best Practices", url: "examples.html", desc: "Real-world patterns, performance tips, accessibility, and troubleshooting", keywords: "examples best practices performance accessibility multi-column nested paths dependent dropdowns" },
    { title: "Using OmStack Form with AI", url: "ai-usage.html", desc: "Prompts, JSON Schema context, Agent.md rules, and runtime AI form generation", keywords: "ai llm prompt chatgpt claude gemini copilot cursor agent.md json schema omstack-form.schema.json dynamicform generate" }
  ];

  const NAV_SECTIONS = [
    {
      label: "Getting Started",
      items: [
        { title: "Overview", url: "index.html" },
        { title: "Installation & Setup", url: "installation.html" },
        { title: "Quick Start", url: "quick-start.html" },
        { title: "Library Usage", url: "usage.html" }
      ]
    },
    {
      label: "Core Guide",
      items: [
        { title: "Form Creation", url: "form-creation.html" },
        { title: "Fields & Components", url: "fields.html" },
        { title: "Validation", url: "validation.html" },
        { title: "Custom CSS & Theming", url: "theming.html" }
      ]
    },
    {
      label: "Reference & Deep Dive",
      items: [
        { title: "API Reference", url: "api-reference.html" },
        { title: "Advanced Features", url: "advanced.html" },
        { title: "Examples & Best Practices", url: "examples.html" },
        { title: "Using OmStack Form with AI", url: "ai-usage.html" }
      ]
    }
  ];

  const savedTheme = localStorage.getItem("omstack-docs-theme");
  const initialTheme =
    savedTheme ||
    (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light");
  document.documentElement.setAttribute("data-theme", initialTheme);

  function currentPageName() {
    const path = window.location.pathname.split("/").pop();
    return path || "index.html";
  }

  function initHeaderAndSidebar() {
    const activePage = currentPageName();
    const sidebar = document.getElementById("docs-sidebar");
    if (sidebar) {
      let html = `
        <div class="sidebar-search-wrap">
          <span class="search-icon" aria-hidden="true">&#128269;</span>
          <input id="docs-search" class="sidebar-search" type="search" placeholder="Search documentation..." aria-label="Search documentation" autocomplete="off" />
          <div id="search-results" class="search-results" role="listbox"></div>
        </div>
      `;

      for (const section of NAV_SECTIONS) {
        html += `<div class="nav-group"><div class="nav-group-label">${section.label}</div><ul class="nav-list">`;
        for (const item of section.items) {
          const isActive = activePage === item.url ? " active" : "";
          html += `<li><a class="nav-link${isActive}" href="${item.url}">${item.title}</a></li>`;
        }
        html += `</ul></div>`;
      }
      sidebar.innerHTML = html;
    }

    const searchInput = document.getElementById("docs-search");
    const searchResults = document.getElementById("search-results");
    if (searchInput && searchResults) {
      function renderResults(query) {
        const q = query.trim().toLowerCase();
        if (!q) {
          searchResults.classList.remove("open");
          searchResults.innerHTML = "";
          return;
        }
        const matches = SEARCH_INDEX.filter(
          (entry) =>
            entry.title.toLowerCase().includes(q) ||
            entry.desc.toLowerCase().includes(q) ||
            entry.keywords.toLowerCase().includes(q)
        );
        if (matches.length === 0) {
          searchResults.innerHTML = `<div class="search-result-item"><span class="search-result-desc">No matching pages found.</span></div>`;
        } else {
          searchResults.innerHTML = matches
            .map(
              (m) => `
              <a class="search-result-item" href="${m.url}">
                <span class="search-result-title">${m.title}</span>
                <span class="search-result-desc">${m.desc}</span>
              </a>`
            )
            .join("");
        }
        searchResults.classList.add("open");
      }

      searchInput.addEventListener("input", (e) => renderResults(e.target.value));
      searchInput.addEventListener("focus", (e) => {
        if (e.target.value.trim()) renderResults(e.target.value);
      });
      document.addEventListener("click", (e) => {
        if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
          searchResults.classList.remove("open");
        }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
          e.preventDefault();
          searchInput.focus();
        }
      });
    }

    const themeBtn = document.getElementById("theme-toggle");
    function updateThemeBtnLabel() {
      if (!themeBtn) return;
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      themeBtn.textContent = isDark ? "Light Mode" : "Dark Mode";
    }
    updateThemeBtnLabel();
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("omstack-docs-theme", next);
        updateThemeBtnLabel();
      });
    }

    const menuBtn = document.getElementById("menu-toggle");
    const backdrop = document.getElementById("sidebar-backdrop");
    function closeMenu() {
      if (sidebar) sidebar.classList.remove("open");
      if (backdrop) backdrop.classList.remove("open");
    }
    if (menuBtn && sidebar && backdrop) {
      menuBtn.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        backdrop.classList.toggle("open");
      });
      backdrop.addEventListener("click", closeMenu);
    }

    document.querySelectorAll(".copy-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const block = btn.closest(".code-block");
        const codeEl = block ? block.querySelector("code") : null;
        if (!codeEl) return;
        const text = codeEl.innerText;
        const done = () => {
          const orig = btn.textContent;
          btn.textContent = "Copied!";
          setTimeout(() => {
            btn.textContent = orig;
          }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(done);
        } else {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          try {
            document.execCommand("copy");
          } catch (_) {}
          document.body.removeChild(ta);
          done();
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHeaderAndSidebar);
  } else {
    initHeaderAndSidebar();
  }
})();
