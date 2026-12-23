import { getCurrentWindow } from "@tauri-apps/api/window";
import { Group, Panel, Separator } from "react-resizable-panels";
import { CloudUpload, FileOutput, FolderX, ListOrdered, Plus, RefreshCw, Search, Settings, X } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "./components/ui/Button";
import { EntryEditor, type EntryEditorHandle } from "./features/entries/EntryEditor";
import { EntryList } from "./features/entries/EntryList";
import { FontManagerButton, type FontStatus } from "./features/fonts/FontManagerButton";
import { LocaleSelect } from "./features/projects/LocaleSelect";
import { ProjectStart } from "./features/projects/ProjectStart";
import { installTauriZoomShortcuts } from "./lib/appZoom";
import { backend, CommandError, type ReleaseNotice } from "./lib/tauri";
import type { EntrySortSettings, EntrySummary, LexicalEntry, ManualSortItem, ProjectSnapshot, PublishLifecycleStatus, WritingSystem } from "./types/domain";

const ExportDialog = lazy(() =>
  import("./features/export/ExportDialog").then((module) => ({ default: module.ExportDialog })),
);
const PublishDialog = lazy(() =>
  import("./features/publish/PublishDialog").then((module) => ({ default: module.PublishDialog })),
);
const SettingsDialog = lazy(() =>
  import("./features/settings/SettingsDialog").then((module) => ({ default: module.SettingsDialog })),
);
const SortOrderDialog = lazy(() =>
  import("./features/settings/SortOrderDialog").then((module) => ({ default: module.SortOrderDialog })),
);
const FontSetup = lazy(() =>
  import("./features/fonts/FontSetup").then((module) => ({ default: module.FontSetup })),
);

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
const modKey = isMac ? "⌘" : "Ctrl+";

function prepareEntryForms(entry: LexicalEntry, writingSystems: WritingSystem[]): LexicalEntry {
  const known = new Set(writingSystems.map((system) => system.id));
  const unknown = entry.forms.filter((form) => !known.has(form.writingSystemId));
  const ordered = writingSystems.flatMap((system) => {
    const matches = entry.forms.filter((form) => form.writingSystemId === system.id);
    return matches.length ? matches : [{
      id: crypto.randomUUID(), writingSystemId: system.id, text: "", variantLabel: null,
      dialect: null, status: null, notes: null, sortOrder: 0,
    }];
  });
  return {
    ...entry,
    forms: [...ordered, ...unknown].map((form, sortOrder) => ({ ...form, sortOrder })),
  };
}

function ErrorBanner({ error, className = "", onClose }: {
  error: { key: string; detail?: string };
  className?: string;
  onClose(): void;
}) {
  const { t } = useTranslation();
  return (
    <div className={`error-banner app-error ${className}`} role="alert">
      <span>{t(error.key, { defaultValue: t("error.generic") })}</span>
      {error.detail && <details><summary>{t("common.details")}</summary><code>{error.detail}</code></details>}
      <button type="button" onClick={onClose} aria-label={t("common.close")}>×</button>
    </div>
  );
}

function App() {
  const { t } = useTranslation();
  const [snapshot, setSnapshot] = useState<ProjectSnapshot | null>(null);
  const [entries, setEntries] = useState<EntrySummary[]>([]);
  const [totalEntries, setTotalEntries] = useState(0);
  const [entry, setEntry] = useState<LexicalEntry | null>(null);
  const [search, setSearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sortOrderOpen, setSortOrderOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [websiteLifecycle, setWebsiteLifecycle] = useState<PublishLifecycleStatus | null>(null);
  const [onboarding, setOnboarding] = useState(false);
  const [error, setError] = useState<{ key: string; detail?: string } | null>(null);
  const [deletedId, setDeletedId] = useState<string | null>(null);
  const [loadingEntry, setLoadingEntry] = useState(false);
  const [fontStatus, setFontStatus] = useState<FontStatus>(() => "__TAURI_INTERNALS__" in window ? "checking" : "ready");
  const [fontManagerOpen, setFontManagerOpen] = useState(false);
  const [releaseNotice, setReleaseNotice] = useState<ReleaseNotice | null>(null);
  const [updateMessage, setUpdateMessage] = useState<"current" | "failed" | "invalid" | "openFailed" | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [, startTransition] = useTransition();
  const updateCheckStarted = useRef(false);
  const fontCheckStarted = useRef(false);
  const queryGeneration = useRef(0);
  const editorRef = useRef<EntryEditorHandle>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const showError = useCallback((value: unknown) => {
    if (value instanceof CommandError) setError({ key: `error.${value.code}`, detail: value.details });
    else setError({ key: "error.generic" });
  }, []);

  useEffect(() => installTauriZoomShortcuts(() => setError({ key: "error.zoom_failed" })), []);

  const checkUpdates = useCallback(async (manual: boolean) => {
    setCheckingUpdates(true);
    if (manual) { setUpdateDismissed(false); setUpdateMessage(null); }
    try {
      const notice = await backend.checkLatestRelease();
      setReleaseNotice(notice.updateAvailable ? notice : null);
      setUpdateMessage(manual && !notice.updateAvailable ? "current" : null);
    } catch (value) {
      if (manual) {
        setReleaseNotice(null);
        setUpdateMessage(value instanceof CommandError && value.code === "update_response_invalid" ? "invalid" : "failed");
      }
    } finally {
      setCheckingUpdates(false);
    }
  }, []);

  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window) || updateCheckStarted.current) return;
    updateCheckStarted.current = true;
    void checkUpdates(false);
  }, [checkUpdates]);

  async function openLatestRelease() {
    try { await backend.openLatestRelease(); }
    catch { setUpdateMessage("openFailed"); }
  }

  const checkFonts = useCallback(async () => {
    if (!("__TAURI_INTERNALS__" in window)) { setFontStatus("ready"); return; }
    setFontStatus("checking");
    try {
      const packs = await backend.listFontPacks();
      setFontStatus(packs.every((pack) => pack.state === "installed") ? "ready" : "attention");
    } catch {
      setFontStatus("attention");
    }
  }, []);

  useEffect(() => {
    if (fontCheckStarted.current) return;
    fontCheckStarted.current = true;
    void checkFonts();
  }, [checkFonts]);

  const refreshEntries = useCallback(async (query: string) => {
    const requestId = ++queryGeneration.current;
    try {
      const result = await backend.queryEntries(query);
      if (requestId !== queryGeneration.current) return;
      startTransition(() => {
        setEntries(result);
        if (!query) setTotalEntries(result.length);
        setSnapshot((current) => current ? { ...current, entries: result } : current);
      });
    } catch (value) {
      if (requestId === queryGeneration.current) showError(value);
    }
  }, [showError]);

  useEffect(() => {
    if (!snapshot) return;
    const timer = setTimeout(() => void refreshEntries(search), 60);
    return () => clearTimeout(timer);
  }, [refreshEntries, search, snapshot?.project.id]);

  useEffect(() => {
    if (!snapshot) { setWebsiteLifecycle(null); return; }
    let active = true;
    void backend.getPublishState().then((value) => { if (active) setWebsiteLifecycle(value.deployment?.lifecycleStatus ?? null); }).catch(() => undefined);
    return () => { active = false; };
  }, [snapshot?.project.id]);

  const flush = useCallback(async () => editorRef.current?.flush(), []);

  const selectEntry = useCallback(async (id: string) => {
    if (id === entry?.id) return;
    try {
      await flush();
      setLoadingEntry(true);
      setEntry(prepareEntryForms(await backend.loadEntry(id), snapshot?.writingSystems ?? []));
      setError(null);
    } catch (value) { showError(value); }
    finally { setLoadingEntry(false); }
  }, [entry?.id, flush, showError, snapshot?.writingSystems]);

  const createEntry = useCallback(async () => {
    try {
      await flush();
      const created = await backend.createEntry();
      setEntry(prepareEntryForms(created, snapshot?.writingSystems ?? []));
      setTotalEntries((count) => count + 1);
      await refreshEntries(search);
    } catch (value) { showError(value); }
  }, [flush, refreshEntries, search, showError, snapshot?.writingSystems]);

  const saveEntry = useCallback(async (draft: LexicalEntry) => {
    const saved = await backend.saveEntry(draft);
    void refreshEntries(search);
    return saved;
  }, [refreshEntries, search]);

  const deleteEntry = useCallback(async () => {
    if (!entry) return;
    try {
      const flushed = await flush();
      const current = flushed ?? entry;
      await backend.deleteEntry(current.id, current.revision);
      setDeletedId(current.id);
      setEntry(null);
      setTotalEntries((count) => Math.max(0, count - 1));
      await refreshEntries(search);
    } catch (value) { showError(value); }
  }, [entry, flush, refreshEntries, search, showError]);

  const undoDelete = useCallback(async () => {
    if (!deletedId) return;
    try {
      const restored = await backend.restoreEntry(deletedId);
      setDeletedId(null);
      setEntry(prepareEntryForms(restored, snapshot?.writingSystems ?? []));
      setTotalEntries((count) => count + 1);
      await refreshEntries(search);
    } catch (value) { showError(value); }
  }, [deletedId, refreshEntries, search, showError, snapshot?.writingSystems]);

  const closeProject = useCallback(async () => {
    try {
      await flush();
      await backend.closeProject();
      queryGeneration.current += 1;
      setSnapshot(null); setEntries([]); setTotalEntries(0); setEntry(null); setSearch(""); setDeletedId(null);
    } catch (value) { showError(value); }
  }, [flush, showError]);

  async function saveSettings(request: { name: string; languageName: string | null; languageCode: string | null; analysisLanguage: "zh-TW" | "en" | null; description: string | null; writingSystems: WritingSystem[]; partOfSpeechOptions: string[]; semanticDomainOptions: string[]; entrySortSettings: EntrySortSettings; manualInitialization: "headings" | "none" | null }) {
    await flush();
    const { entrySortSettings, manualInitialization, ...projectRequest } = request;
    let updated = await backend.updateProjectSettings(projectRequest);
    updated = await backend.saveEntrySortSettings(entrySortSettings);
    if (manualInitialization) {
      const items: ManualSortItem[] = [];
      let section: string | null = null;
      for (const summary of updated.entries) {
        if (manualInitialization === "headings" && summary.sectionLabel && summary.sectionLabel !== section) {
          section = summary.sectionLabel;
          items.push({ kind: "heading", id: crypto.randomUUID(), label: section });
        }
        items.push({ kind: "entry", entryId: summary.id });
      }
      updated = await backend.saveManualSortLayout({ version: 1, items });
    }
    setSnapshot(updated); setEntries(updated.entries); setTotalEntries(updated.entries.length);
    if (entry) setEntry(prepareEntryForms(await backend.loadEntry(entry.id), updated.writingSystems));
  }

  async function saveManualSortLayout(layout: ProjectSnapshot["manualSortLayout"]) {
    const updated = await backend.saveManualSortLayout(layout);
    setSnapshot(updated); setEntries(updated.entries); setTotalEntries(updated.entries.length);
  }

  async function setAnalysisLanguage(analysisLanguage: "zh-TW" | "en" | null) {
    if (!snapshot) return;
    const updated = await backend.updateProjectSettings({
      name: snapshot.project.name,
      languageName: snapshot.project.languageName,
      languageCode: snapshot.project.languageCode,
      analysisLanguage,
      description: snapshot.project.description,
      writingSystems: snapshot.writingSystems,
      partOfSpeechOptions: snapshot.partOfSpeechOptions,
      semanticDomainOptions: snapshot.semanticDomainOptions,
    });
    setSnapshot(updated);
    setEntries(updated.entries);
    setTotalEntries(updated.entries.length);
  }

  const shortcutHandlers = useRef({ active: false, createEntry, flush });
  shortcutHandlers.current = { active: Boolean(snapshot), createEntry, flush };

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      const current = shortcutHandlers.current;
      if (!current.active || !(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (key === "n") { event.preventDefault(); void current.createEntry(); }
      if (key === "f") { event.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); }
      if (key === "s") { event.preventDefault(); void current.flush(); }
      if (event.key === "Enter") { event.preventDefault(); editorRef.current?.addSense(); }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) return;
    let unlisten: (() => void) | undefined;
    void getCurrentWindow().onCloseRequested(async (event) => {
      if (!snapshot) return;
      event.preventDefault();
      try {
        await flush();
        await backend.closeProject();
        await getCurrentWindow().destroy();
      } catch (value) { showError(value); }
    }).then((dispose) => { unlisten = dispose; });
    return () => unlisten?.();
  }, [flush, showError, snapshot]);

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && search) {
      event.preventDefault();
      setSearch("");
      return;
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && entries.length > 0) {
      event.preventDefault();
      const index = entry ? entries.findIndex((item) => item.id === entry.id) : -1;
      const next = event.key === "ArrowDown"
        ? (index < 0 ? 0 : Math.min(entries.length - 1, index + 1))
        : (index <= 0 ? 0 : index - 1);
      if (entries[next]) void selectEntry(entries[next].id);
    }
  };

  const updateBanner = !updateDismissed && (releaseNotice || updateMessage) ? (
    <div className={`update-banner${updateMessage === "failed" || updateMessage === "invalid" || updateMessage === "openFailed" ? " update-banner-error" : ""}`} role="status">
      <span>{releaseNotice ? t("updates.available", { version: releaseNotice.latestVersion }) : t(`updates.${updateMessage}`)}{releaseNotice && updateMessage === "openFailed" && ` ${t("updates.openFailed")}`}</span>
      {releaseNotice && <Button size="small" variant="primary" onClick={() => void openLatestRelease()}>{t("updates.download")}</Button>}
      <Button size="icon" variant="ghost" onClick={() => setUpdateDismissed(true)} aria-label={t("common.close")}>×</Button>
    </div>
  ) : null;

  const fontOverlay = fontManagerOpen ? (
    <div className="font-manager-overlay">
      <Suspense fallback={<div className="font-setup-page">{t("common.loading")}</div>}>
        <FontSetup autoContinue={false} canClose onContinue={() => { setFontManagerOpen(false); void checkFonts(); }} />
      </Suspense>
    </div>
  ) : null;

  if (!snapshot) {
    return (
      <>
        <ProjectStart
          fontStatus={fontStatus}
          onManageFonts={() => setFontManagerOpen(true)}
          onProject={(project, isNew) => {
            setSnapshot(project);
            setEntries(project.entries);
            setTotalEntries(project.entries.length);
            setError(null);
            setOnboarding(isNew);
            setSettingsOpen(isNew);
          }}
          onError={showError}
          onCheckUpdates={() => void checkUpdates(true)}
          checkingUpdates={checkingUpdates}
          updateBanner={updateBanner}
        />
        {error && <ErrorBanner error={error} className="start-error" onClose={() => setError(null)} />}
        {fontOverlay}
      </>
    );
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="project-title">
          <strong>bkuw</strong>
          <span className="project-divider" aria-hidden="true">/</span>
          <span className="project-name">{snapshot.project.name}</span>
          <span className="entry-count-badge" aria-live="polite">
            {search
              ? t("workspace.filteredCount", { shown: entries.length, total: Math.max(totalEntries, entries.length) })
              : t("workspace.entryCount", { count: entries.length })}
          </span>
        </div>
        <div className="header-actions">
          <div className="header-preferences">
            <LocaleSelect />
            <FontManagerButton status={fontStatus} onClick={() => setFontManagerOpen(true)} />
            <Button size="small" variant="ghost" disabled={checkingUpdates} onClick={() => void checkUpdates(true)}>
              <RefreshCw size={14} className={checkingUpdates ? "spin" : undefined} />
              {t(checkingUpdates ? "updates.checking" : "updates.check")}
            </Button>
          </div>
          <span className="header-separator" aria-hidden="true" />
          {snapshot.entrySortSettings.mode === "manual" && (
            <Button size="small" onClick={() => setSortOrderOpen(true)}>
              <ListOrdered size={15} />
              {t("sorting.manageManual")}
            </Button>
          )}
          <Button size="small" onClick={() => setPublishOpen(true)}>
            <CloudUpload size={15} />
            {websiteLifecycle === "active" ? t("publish.update") : websiteLifecycle ? t("publish.manage") : t("publish.title")}
          </Button>
          <Button size="small" onClick={() => setExportOpen(true)}>
            <FileOutput size={15} />
            {t("export.title")}
          </Button>
          <Button size="small" onClick={() => { setOnboarding(false); setSettingsOpen(true); }}>
            <Settings size={15} />
            {t("common.settings")}
          </Button>
          <Button size="small" variant="ghost" onClick={() => void closeProject()}>
            <FolderX size={15} />
            {t("workspace.closeProject")}
          </Button>
        </div>
      </header>
      {updateBanner}
      {error && <ErrorBanner error={error} onClose={() => setError(null)} />}
      <Group orientation="horizontal" className="workspace">
        <Panel defaultSize="31%" minSize="250px" maxSize="520px" className="list-pane">
          <div className="list-toolbar">
            <div className="search-field">
              <Search size={15} aria-hidden="true" />
              <input
                ref={searchRef}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={t("workspace.search")}
                aria-label={t("workspace.search")}
              />
              {search && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => { setSearch(""); searchRef.current?.focus(); }}
                  aria-label={t("workspace.clearSearch")}
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <Button
              size="icon"
              variant="primary"
              title={`${t("workspace.newEntry")} (${modKey}N)`}
              onClick={() => void createEntry()}
              aria-label={t("workspace.newEntry")}
            >
              <Plus size={17} />
            </Button>
          </div>
          <EntryList
            entries={entries}
            writingSystems={snapshot.writingSystems}
            entrySortSettings={snapshot.entrySortSettings}
            selectedId={entry?.id ?? null}
            hasQuery={Boolean(search)}
            onSelect={(id) => void selectEntry(id)}
          />
        </Panel>
        <Separator className="resize-handle" />
        <Panel minSize="440px" className="editor-pane">
          {loadingEntry ? (
            <div className="editor-empty">{t("common.loading")}</div>
          ) : entry ? (
            <EntryEditor
              key={entry.id}
              ref={editorRef}
              entry={entry}
              writingSystems={snapshot.writingSystems}
              partOfSpeechOptions={snapshot.partOfSpeechOptions}
              semanticDomainOptions={snapshot.semanticDomainOptions}
              entryOptions={entries}
              entrySortSettings={snapshot.entrySortSettings}
              onSave={saveEntry}
              onDelete={deleteEntry}
              onNavigate={(id) => void selectEntry(id)}
            />
          ) : (
            <div className="editor-empty">
              <div className="editor-empty-card">
                <p className="editor-empty-title">{t("workspace.selectEntry")}</p>
                <div className="shortcut-hints" aria-hidden="true">
                  <span><kbd>{modKey}N</kbd>{t("workspace.shortcutNew")}</span>
                  <span><kbd>{modKey}F</kbd>{t("workspace.shortcutSearch")}</span>
                  <span><kbd>{modKey}S</kbd>{t("workspace.shortcutSave")}</span>
                  <span><kbd>{modKey}↵</kbd>{t("workspace.shortcutAddSense")}</span>
                </div>
              </div>
            </div>
          )}
        </Panel>
      </Group>
      {deletedId && (
        <div className="undo-toast" role="status">
          <span>{t("workspace.deleted")}</span>
          <Button size="small" variant="ghost" onClick={() => void undoDelete()}>{t("common.undo")}</Button>
        </div>
      )}
      <Suspense fallback={null}>
        {settingsOpen && (
          <SettingsDialog
            open={settingsOpen}
            onboarding={onboarding}
            snapshot={snapshot}
            onOpenChange={(open) => { setSettingsOpen(open); if (!open) setOnboarding(false); }}
            onSave={saveSettings}
            onManageManual={() => setSortOrderOpen(true)}
            onManageFonts={() => { setSettingsOpen(false); setFontManagerOpen(true); }}
          />
        )}
        {sortOrderOpen && (
          <SortOrderDialog
            open={sortOrderOpen}
            snapshot={snapshot}
            onOpenChange={setSortOrderOpen}
            onSave={saveManualSortLayout}
          />
        )}
        {exportOpen && (
          <ExportDialog
            open={exportOpen}
            snapshot={snapshot}
            onOpenChange={setExportOpen}
            onFlush={flush}
            onSetAnalysisLanguage={setAnalysisLanguage}
            onNavigateEntry={(id) => { setExportOpen(false); void selectEntry(id); }}
          />
        )}
        {publishOpen && (
          <PublishDialog
            open={publishOpen}
            snapshot={snapshot}
            onOpenChange={setPublishOpen}
            onFlush={flush}
            onDeploymentChange={setWebsiteLifecycle}
          />
        )}
      </Suspense>
      {fontOverlay}
    </main>
  );
}

export default App;
