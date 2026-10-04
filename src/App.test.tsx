import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "./i18n";
import type { LexicalEntry, ProjectSnapshot } from "./types/domain";

const { backendMock, prepareImageMock } = vi.hoisted(() => ({
  backendMock: {
    chooseFolder: vi.fn(),
    createProject: vi.fn(),
    openProject: vi.fn(),
    closeProject: vi.fn(),
    updateProjectSettings: vi.fn(),
    queryEntries: vi.fn(),
    loadEntry: vi.fn(),
    createEntry: vi.fn(),
    saveEntry: vi.fn(),
    deleteEntry: vi.fn(),
    restoreEntry: vi.fn(),
    listAudio: vi.fn().mockResolvedValue([]),
    listSenseImages: vi.fn(),
    attachSenseImage: vi.fn(),
    loadSenseImage: vi.fn(),
    removeSenseImage: vi.fn(),
    saveEntrySortSettings: vi.fn(),
    saveManualSortLayout: vi.fn(),
    saveExportSettings: vi.fn(),
    previewExport: vi.fn(),
    exportProject: vi.fn(),
    detectXeLatex: vi.fn(),
    chooseCsvDestination: vi.fn(),
    openOverleaf: vi.fn(),
    openOverleafCompilerHelp: vi.fn(),
    listFontPacks: vi.fn(),
    installFontPacks: vi.fn(),
    getPublishState: vi.fn(),
    checkLatestRelease: vi.fn(),
    openLatestRelease: vi.fn(),
  },
  prepareImageMock: vi.fn(),
}));

vi.mock("./lib/tauri", () => ({
  backend: backendMock,
  CommandError: class CommandError extends Error {
    code: string;
    details?: string;
    constructor(code: string, message: string, details?: string) {
      super(message);
      this.code = code;
      this.details = details;
    }
  },
}));
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ onCloseRequested: () => Promise.resolve(() => {}), destroy: vi.fn() }),
}));
vi.mock("./lib/imageCompression", () => ({
  prepareSenseImage: prepareImageMock,
  base64ToBytes: vi.fn(() => Uint8Array.from([137, 80, 78, 71])),
}));

import App from "./App";
import { CommandError } from "./lib/tauri";

const entry: LexicalEntry = {
  id: "entry-1",
  notes: null,
  sectionOverride: null,
  revision: 0,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  forms: [],
  senses: [],
  relations: [],
};

const snapshot: ProjectSnapshot = {
  rootPath: "/tmp/Test.bkuw",
  project: {
    id: "project-1", name: "Test", languageName: null, languageCode: null,
    analysisLanguage: "zh-TW", description: null, createdAt: entry.createdAt, updatedAt: entry.updatedAt,
  },
  writingSystems: [{
    id: "ws-1", name: "Primary orthography", type: "orthography", scriptCode: null,
    languageTag: null, displayRole: "primary", sortOrder: 0, fontFamily: null, notes: null,
  }],
  partOfSpeechOptions: ["Verb", "Noun"],
  semanticDomainOptions: ["Motion"],
  exportSettings: {
    version: 1, corpus: { partOfSpeechMappings: {} },
    latex: { title: "Test", author: "", headwordWritingSystemId: "ws-1", pronunciationWritingSystemId: null, exampleWritingSystemId: "ws-1", collationLanguageTag: null, sectionMode: "auto", reverseIndex: "gloss", relatedEntries: "none", includeSenseImages: false, includeSemanticDomains: true, fontPresets: { "ws-1": "auto" } },
  },
  entrySortSettings: { version: 2, mode: "auto", source: "writingSystem", writingSystemId: "ws-1", alphabet: [] },
  manualSortLayout: { version: 1, items: [] },
  entries: [],
};

describe("App keyboard and delete workflow", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
    vi.clearAllMocks();
    vi.stubGlobal("crypto", { randomUUID: vi.fn(() => `id-${Math.random()}`) });
    backendMock.chooseFolder.mockResolvedValue("/tmp");
    backendMock.listFontPacks.mockResolvedValue([
      { id: "tex-gyre-termes", version: "2.004", state: "installed", mandatory: true, installedBytes: 1 },
    ]);
    backendMock.createProject.mockResolvedValue(snapshot);
    backendMock.getPublishState.mockResolvedValue({
      settings: { version: 1, title: "Test", description: null, locale: "en", infoMarkdown: null, includeEntryNotes: false, includeExampleNotes: false, includeRelations: false, writingSystemIds: ["ws-1"], workerName: "bkuw-test-project1", bucketName: "bkuw-test-project1-media" },
      deployment: null,
      connection: { connected: false, accountId: null, workersSubdomain: null, credentialPersisted: false },
    });
    backendMock.checkLatestRelease.mockResolvedValue({ currentVersion: "1.0.0", latestVersion: "1.0.0", updateAvailable: false });
    backendMock.openLatestRelease.mockResolvedValue(undefined);
    backendMock.createEntry.mockResolvedValue(entry);
    backendMock.queryEntries.mockResolvedValue([]);
    backendMock.listSenseImages.mockResolvedValue([]);
    backendMock.loadSenseImage.mockResolvedValue({ mimeType: "image/png", dataBase64: "iVBORw==" });
    prepareImageMock.mockResolvedValue({ originalFilename: "field.jpg", pngBase64: "iVBORw==", width: 1200, height: 800 });
    backendMock.saveEntry.mockImplementation(async (draft: LexicalEntry) => ({ ...draft, revision: draft.revision + 1 }));
    backendMock.deleteEntry.mockResolvedValue({ id: entry.id, deletedAt: "2026-01-01T00:00:01Z" });
    backendMock.restoreEntry.mockResolvedValue({ ...entry, revision: 2 });
  });

  it("supports create, focus, add-sense, save, delete, and undo shortcuts", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose folder" }));
    await waitFor(() => expect(screen.getByDisplayValue("/tmp")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Test" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByRole("dialog", { name: "Set up this project's writing systems" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await screen.findByRole("button", { name: "New entry" });

    fireEvent.keyDown(window, { key: "n", ctrlKey: true });
    await screen.findByRole("button", { name: "Delete entry" });
    fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
    expect(await screen.findByText("Sense 1")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "f", ctrlKey: true });
    expect(screen.getByRole("textbox", { name: "Search forms, glosses, and definitions…" })).toHaveFocus();
    fireEvent.keyDown(window, { key: "s", ctrlKey: true });
    await waitFor(() => expect(backendMock.saveEntry).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Delete entry" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete entry" }));
    await waitFor(() => expect(backendMock.deleteEntry).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => expect(backendMock.restoreEntry).toHaveBeenCalledWith(entry.id));

    fireEvent.click(screen.getByRole("button", { name: "Close project" }));
    await screen.findByRole("heading", { name: "Create or open a project" });
    expect(backendMock.closeProject).toHaveBeenCalled();
  });

  it("shows the fieldwork helper start screen with the bkuw wordmark", () => {
    render(<App />);

    const wordmark = screen.getByRole("img", { name: "bkuw" });
    expect(wordmark).toBeInTheDocument();
    // One uninterrupted text node lets the font shape cursive connections.
    expect(wordmark.firstElementChild?.childNodes).toHaveLength(1);
    expect(wordmark.firstElementChild?.firstChild?.nodeType).toBe(Node.TEXT_NODE);
    expect(wordmark.firstElementChild?.textContent).toBe("bkuw");
    expect(screen.getByRole("heading", { name: "Create or open a project" })).toBeInTheDocument();
    expect(screen.queryByText("Create a project for a language or open an existing .bkuw folder.")).not.toBeInTheDocument();
  });

  it("shows a download link only for a newer release", async () => {
    backendMock.checkLatestRelease.mockResolvedValueOnce({ currentVersion: "1.0.0", latestVersion: "1.1.0", updateAvailable: true });
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Check for updates" }));
    expect(await screen.findByText("bkuw 1.1.0 is available.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Go to download" }));
    await waitFor(() => expect(backendMock.openLatestRelease).toHaveBeenCalledOnce());

    fireEvent.click(screen.getByRole("button", { name: "Check for updates" }));
    expect(await screen.findByText("No newer version is available.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Go to download" })).not.toBeInTheDocument();
  });

  it("checks once on desktop startup without delaying project onboarding", async () => {
    vi.stubGlobal("__TAURI_INTERNALS__", {});
    try {
      backendMock.checkLatestRelease.mockResolvedValueOnce({ currentVersion: "1.0.0", latestVersion: "1.1.0", updateAvailable: true });
      render(<App />);
      expect(screen.getByRole("button", { name: "Create project" })).toBeEnabled();
      expect(await screen.findByText("bkuw 1.1.0 is available.")).toBeInTheDocument();
      expect(backendMock.checkLatestRelease).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps manual check failures visible without blocking the start screen", async () => {
    backendMock.checkLatestRelease.mockRejectedValueOnce(new CommandError("update_check_failed", "offline"));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Check for updates" }));
    expect(await screen.findByText("Could not check for a new version on GitHub. Try again later.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create project" })).toBeEnabled();
  });

  it("keeps font preparation out of onboarding and opens it from the header icon", async () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Create or open a project" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Portable fonts ready" }));
    expect(await screen.findByRole("heading", { name: "Prepare portable fonts" })).toBeInTheDocument();
  });

  it("shows a modal when a project name already exists", async () => {
    backendMock.createProject.mockRejectedValue(new CommandError("project_exists", "exists"));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose folder" }));
    await waitFor(() => expect(screen.getByDisplayValue("/tmp")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Test" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByRole("alertdialog", { name: "Project name already exists" })).toBeInTheDocument();
  });

  it("shows Saved as soon as the entry save succeeds without waiting for list refresh", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose folder" }));
    await waitFor(() => expect(screen.getByDisplayValue("/tmp")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Test" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    const onboardingDialog = await screen.findByRole("dialog", { name: "Set up this project's writing systems" });
    fireEvent.click(within(onboardingDialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Set up this project's writing systems" })).not.toBeInTheDocument());
    fireEvent.click(await screen.findByRole("button", { name: "New entry" }));
    const text = await screen.findByLabelText("Text");
    fireEvent.change(text, { target: { value: "中" } });
    backendMock.queryEntries.mockImplementation(() => new Promise(() => undefined));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(backendMock.saveEntry).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText("Saved")).toBeInTheDocument(), { timeout: 500 });
  });

  it("uploads a sense photo with the persisted sense id rather than the field-array key", async () => {
    backendMock.attachSenseImage.mockImplementation(async (request: {
      entryId: string; senseId: string; expectedRevision: number;
    }) => {
      const savedDraft = backendMock.saveEntry.mock.calls.at(-1)?.[0] as LexicalEntry;
      return {
        entry: { ...savedDraft, revision: request.expectedRevision + 1 },
        image: {
          id: "image-1", senseId: request.senseId, originalFilename: "field.jpg",
          width: 1200, height: 800, byteSize: 120000, sortOrder: 0, createdAt: entry.createdAt,
        },
      };
    });
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose folder" }));
    await waitFor(() => expect(screen.getByDisplayValue("/tmp")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Test" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    const onboardingDialog = await screen.findByRole("dialog", { name: "Set up this project's writing systems" });
    fireEvent.click(within(onboardingDialog).getByRole("button", { name: "Cancel" }));
    fireEvent.click(await screen.findByRole("button", { name: "New entry" }));
    await screen.findByRole("button", { name: "Delete entry" });
    fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
    await screen.findByText("Sense 1");

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["jpeg"], "field.jpg", { type: "image/jpeg" })] } });

    await waitFor(() => expect(backendMock.attachSenseImage).toHaveBeenCalled());
    const savedDraft = backendMock.saveEntry.mock.calls.at(-1)?.[0] as LexicalEntry;
    expect(backendMock.attachSenseImage).toHaveBeenCalledWith(expect.objectContaining({
      entryId: entry.id,
      senseId: savedDraft.senses[0].id,
    }));
  });

  it("recovers a manual-mode project whose layout was never initialized", async () => {
    const manualSnapshot: ProjectSnapshot = {
      ...snapshot,
      entrySortSettings: { version: 2, mode: "manual", source: "writingSystem", writingSystemId: "ws-1", alphabet: ["a", "ng"] },
      entries: [{ id: "entry-1", primaryForm: "ngayan", secondaryForm: null, pronunciationForm: null, pronunciationWritingSystemId: null, senses: [], revision: 1, sectionLabel: "NG", manualOrderPending: true }],
    };
    backendMock.createProject.mockResolvedValue(manualSnapshot);
    backendMock.queryEntries.mockResolvedValue(manualSnapshot.entries);
    backendMock.saveManualSortLayout.mockImplementation(async (layout: ProjectSnapshot["manualSortLayout"]) => ({
      ...manualSnapshot,
      manualSortLayout: layout,
      entries: manualSnapshot.entries.map((item) => ({ ...item, manualOrderPending: false })),
    }));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose folder" }));
    await waitFor(() => expect(screen.getByDisplayValue("/tmp")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Test" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    const onboardingDialog = await screen.findByRole("dialog", { name: "Set up this project's writing systems" });
    fireEvent.click(within(onboardingDialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(backendMock.queryEntries).toHaveBeenCalled());

    fireEvent.click(await screen.findByRole("button", { name: "Arrange manual order" }));
    const sortDialog = await screen.findByRole("dialog", { name: "Arrange entries and headings" });
    expect(within(sortDialog).getByText("ngayan")).toBeInTheDocument();
    expect(within(sortDialog).getByText(/No manual order has been saved yet/)).toBeInTheDocument();
    fireEvent.click(within(sortDialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(backendMock.saveManualSortLayout).toHaveBeenCalledWith({
      version: 1,
      items: [{ kind: "entry", entryId: "entry-1" }],
    }));
  });
});
