import { useEffect, useMemo, useRef, useState } from "react";
import { navigateTo, useHashRoute } from "@/app/router";
import "../../../../omstack-form/docs/assets/docs.css";

interface DocEntry {
  id: string;
  file: string;
  title: string;
  section: string;
}

export const DOC_ENTRIES: readonly DocEntry[] = [
  { id: "overview", file: "index.html", title: "Overview", section: "Getting Started" },
  { id: "installation", file: "installation.html", title: "Installation & Setup", section: "Getting Started" },
  { id: "quick-start", file: "quick-start.html", title: "Quick Start", section: "Getting Started" },
  { id: "usage", file: "usage.html", title: "Library Usage", section: "Getting Started" },
  { id: "form-creation", file: "form-creation.html", title: "Form Creation", section: "Core Guide" },
  { id: "fields", file: "fields.html", title: "Fields & Components", section: "Core Guide" },
  { id: "validation", file: "validation.html", title: "Validation", section: "Core Guide" },
  { id: "theming", file: "theming.html", title: "Custom CSS & Theming", section: "Core Guide" },
  { id: "api-reference", file: "api-reference.html", title: "API Reference", section: "Reference & Deep Dive" },
  { id: "advanced", file: "advanced.html", title: "Advanced Features", section: "Reference & Deep Dive" },
  { id: "examples", file: "examples.html", title: "Examples & Best Practices", section: "Reference & Deep Dive" },
  { id: "ai-usage", file: "ai-usage.html", title: "Using with AI", section: "Reference & Deep Dive" },
];

const RAW_DOC_FILES = import.meta.glob<string>("../../../../omstack-form/docs/*.html", {
  query: "?raw",
  import: "default",
  eager: true,
});

function getRawDocHtml(filename: string): string {
  const key = Object.keys(RAW_DOC_FILES).find((entryPath) => entryPath.endsWith(`/${filename}`));
  return key ? RAW_DOC_FILES[key] : "";
}

function extractDocArticleHtml(rawHtml: string): string {
  if (!rawHtml) {
    return "<p>Documentation page could not be loaded.</p>";
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");
  const article = doc.querySelector("article.docs-content");
  if (article) {
    return article.innerHTML;
  }
  return doc.body.innerHTML;
}

function docPageRouteId(docId: string): string {
  return docId === "overview" ? "docs" : `docs-${docId}`;
}

interface DocsPageProps {
  docId?: string;
}

export function DocsPage({ docId: docIdProp }: DocsPageProps) {
  const { pageId } = useHashRoute();
  const resolvedDocId =
    docIdProp ?? (pageId?.startsWith("docs-") ? pageId.slice("docs-".length) : "overview");
  const articleRef = useRef<HTMLElement>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const activeDoc = useMemo(
    () => DOC_ENTRIES.find((entry) => entry.id === resolvedDocId) ?? DOC_ENTRIES[0],
    [resolvedDocId],
  );

  const articleHtml = useMemo(
    () => extractDocArticleHtml(getRawDocHtml(activeDoc.file)),
    [activeDoc.file],
  );

  const filteredDocs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return DOC_ENTRIES;
    return DOC_ENTRIES.filter(
      (entry) =>
        entry.title.toLowerCase().includes(query) ||
        entry.section.toLowerCase().includes(query) ||
        entry.file.toLowerCase().includes(query),
    );
  }, [searchQuery]);

  // Wire up in-doc navigation links and copy-to-clipboard buttons after HTML renders.
  useEffect(() => {
    const container = articleRef.current;
    if (!container) return;

    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const copyBtn = target.closest(".copy-btn") as HTMLButtonElement | null;
      if (copyBtn) {
        const block = copyBtn.closest(".code-block");
        const codeEl = block?.querySelector("code");
        if (!codeEl) return;
        const text = codeEl.textContent ?? "";
        const markCopied = () => {
          const original = copyBtn.textContent;
          copyBtn.textContent = "Copied!";
          window.setTimeout(() => {
            copyBtn.textContent = original;
          }, 1400);
        };
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).then(markCopied).catch(markCopied);
        } else {
          markCopied();
        }
        return;
      }

      const anchor = target.closest("a") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href) return;

      // Internal anchor jump within the same doc page
      if (href.startsWith("#")) {
        const sectionEl = container.querySelector(href);
        if (sectionEl) {
          event.preventDefault();
          sectionEl.scrollIntoView({ behavior: "smooth" });
        }
        return;
      }

      // Relative link to another omstack-form/docs/*.html file
      if (href.endsWith(".html") && !href.startsWith("http")) {
        const fileName = href.split("/").pop() ?? href;
        const matchedDoc = DOC_ENTRIES.find((entry) => entry.file === fileName);
        if (matchedDoc) {
          event.preventDefault();
          navigateTo("omstack-form", docPageRouteId(matchedDoc.id));
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }
    };

    container.addEventListener("click", handleClick);
    return () => container.removeEventListener("click", handleClick);
  }, [articleHtml]);

  return (
    <div className="pg-page">
      <div className="pg-card">
        <div className="pg-card-header pg-row" style={{ justifyContent: "space-between" }}>
          <div>
            <h2 className="pg-card-title">Documentation</h2>
            <p className="pg-card-desc">
              Loaded directly from <code>omstack-form/docs/{activeDoc.file}</code> — works both inside this playground and standalone.
            </p>
          </div>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Filter docs..."
            aria-label="Filter documentation pages"
            style={{
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid var(--pg-border)",
              background: "var(--pg-bg)",
              color: "var(--pg-text)",
              fontSize: 13,
              minWidth: 200,
              outline: "none",
            }}
          />
        </div>
        <div className="pg-card-body pg-row" style={{ padding: "12px 16px", gap: 6 }}>
          {filteredDocs.map((entry) => {
            const isActive = entry.id === activeDoc.id;
            return (
              <button
                key={entry.id}
                type="button"
                className={`pg-btn ${isActive ? "pg-btn--primary" : ""}`}
                onClick={() => navigateTo("omstack-form", docPageRouteId(entry.id))}
                style={{ padding: "5px 10px", fontSize: 12.5 }}
              >
                {entry.title}
              </button>
            );
          })}
          {filteredDocs.length === 0 ? (
            <span style={{ fontSize: 13, color: "var(--pg-muted)" }}>No matching doc pages.</span>
          ) : null}
        </div>
      </div>

      <article
        ref={articleRef}
        className="docs-content"
        style={{ maxWidth: "100%", margin: 0 }}
        dangerouslySetInnerHTML={{ __html: articleHtml }}
      />
    </div>
  );
}

export default DocsPage;
