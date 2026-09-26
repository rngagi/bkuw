use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

const fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub language_name: Option<String>,
    pub language_code: Option<String>,
    pub analysis_language: Option<String>,
    pub description: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CorpusPartOfSpeech {
    Noun,
    Verb,
    Adjective,
    Adverb,
    Pronoun,
    Particle,
    Other,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CorpusExportSettings {
    pub part_of_speech_mappings: BTreeMap<String, CorpusPartOfSpeech>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum SectionMode {
    Auto,
    FirstGrapheme,
    None,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ReverseIndexMode {
    Gloss,
    None,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum FontPreset {
    Auto,
    CharisSil,
    NotoSerif,
    NotoSerifCjkTc,
    ChironSungHk,
    ChironHeiHk,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum RelatedEntriesMode {
    #[default]
    None,
    Root,
    Base,
    Both,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LatexExportSettings {
    pub title: String,
    pub author: String,
    pub headword_writing_system_id: String,
    pub pronunciation_writing_system_id: Option<String>,
    pub example_writing_system_id: String,
    pub collation_language_tag: Option<String>,
    pub section_mode: SectionMode,
    pub reverse_index: ReverseIndexMode,
    #[serde(default)]
    pub related_entries: RelatedEntriesMode,
    #[serde(default)]
    pub include_sense_images: bool,
    #[serde(default = "default_true")]
    pub include_semantic_domains: bool,
    pub font_presets: BTreeMap<String, FontPreset>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExportSettingsV1 {
    pub version: u8,
    pub corpus: CorpusExportSettings,
    pub latex: LatexExportSettings,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ExportKind {
    CorpusCsv,
    Latex,
    Pdf,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ExportIssueSeverity {
    Error,
    Warning,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExportIssue {
    pub severity: ExportIssueSeverity,
    pub code: String,
    pub entry_id: Option<String>,
    pub sense_id: Option<String>,
    pub field: Option<String>,
    pub details: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OmittedExportData {
    pub examples: usize,
    pub example_forms: usize,
    pub base_relations: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExportPreview {
    pub snapshot_token: String,
    pub row_count: usize,
    pub issues: Vec<ExportIssue>,
    pub omitted: OmittedExportData,
    pub required_font_packs: Vec<FontPackStatus>,
}

impl ExportPreview {
    #[must_use]
    pub fn has_errors(&self) -> bool {
        self.issues
            .iter()
            .any(|issue| issue.severity == ExportIssueSeverity::Error)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExportProjectRequest {
    pub kind: ExportKind,
    pub destination: String,
    pub snapshot_token: String,
    pub overwrite: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum PdfStatus {
    NotRequested,
    Created,
    XeLatexMissing,
    Failed,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub csv_path: Option<String>,
    pub latex_directory: Option<String>,
    pub zip_path: Option<String>,
    pub pdf_path: Option<String>,
    pub pdf_status: PdfStatus,
    pub row_count: usize,
    pub issues: Vec<ExportIssue>,
    pub diagnostic_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TexEngineStatus {
    pub available: bool,
    pub path: Option<String>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum FontPackState {
    Missing,
    Installed,
    Invalid,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FontPackStatus {
    pub id: String,
    pub version: String,
    pub state: FontPackState,
    pub mandatory: bool,
    pub installed_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FontInstallProgress {
    pub pack_id: String,
    pub phase: String,
    pub pack_index: usize,
    pub pack_count: usize,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum CsvDelimiter {
    Comma,
    Tab,
    Semicolon,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvColumn {
    pub index: usize,
    pub name: String,
    pub samples: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvInspection {
    pub source_path: String,
    pub file_name: String,
    pub sha256: String,
    pub delimiter: CsvDelimiter,
    pub row_count: usize,
    pub columns: Vec<CsvColumn>,
    pub profile: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum CsvMappingTarget {
    Ignore,
    EntryForm { writing_system_id: String },
    EntryNotes,
    SenseGloss,
    SenseDefinition,
    PartOfSpeech,
    SemanticDomain,
    ExampleForm { writing_system_id: String },
    ExampleTranslation,
    ExampleNotes,
    RootFallback,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvColumnMapping {
    pub column_index: usize,
    pub target: CsvMappingTarget,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvImportGroup {
    pub row_indices: Vec<usize>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvProjectSpec {
    pub parent_dir: String,
    pub name: String,
    pub language_name: Option<String>,
    pub language_code: Option<String>,
    pub analysis_language: Option<String>,
    pub writing_systems: Vec<WritingSystem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvPreviewRequest {
    pub source_path: String,
    pub delimiter: CsvDelimiter,
    pub project: CsvProjectSpec,
    pub mappings: Vec<CsvColumnMapping>,
    pub groups: Vec<CsvImportGroup>,
    pub excluded_rows: Vec<usize>,
    pub root_delimiter: String,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum CsvPreviewIssueSeverity {
    Error,
    Warning,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvPreviewIssue {
    pub severity: CsvPreviewIssueSeverity,
    pub code: String,
    pub row_indices: Vec<usize>,
    pub column_indices: Vec<usize>,
    pub details: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvPreviewGroup {
    pub row_indices: Vec<usize>,
    pub primary_form: String,
    pub blocked: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvImportPreview {
    pub preview_token: String,
    pub source_row_count: usize,
    pub import_entry_count: usize,
    pub import_sense_count: usize,
    pub skipped_row_count: usize,
    pub blocking_error_count: usize,
    pub warning_count: usize,
    pub issues: Vec<CsvPreviewIssue>,
    pub groups: Vec<CsvPreviewGroup>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CreateProjectFromCsvRequest {
    pub preview: CsvPreviewRequest,
    pub preview_token: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CsvImportResult {
    pub snapshot: ProjectSnapshot,
    pub imported_entry_count: usize,
    pub imported_sense_count: usize,
    pub skipped_row_count: usize,
    pub warnings: Vec<CsvPreviewIssue>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WritingSystem {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub script_code: Option<String>,
    pub language_tag: Option<String>,
    pub display_role: Option<String>,
    pub sort_order: i64,
    pub font_family: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EntryForm {
    pub id: String,
    pub writing_system_id: String,
    pub text: String,
    pub variant_label: Option<String>,
    pub dialect: Option<String>,
    pub status: Option<String>,
    pub notes: Option<String>,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExampleForm {
    pub id: String,
    pub writing_system_id: String,
    pub text: String,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Example {
    pub id: String,
    pub translation: Option<String>,
    pub notes: Option<String>,
    pub sort_order: i64,
    pub forms: Vec<ExampleForm>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Sense {
    pub id: String,
    pub gloss: Option<String>,
    pub definition: Option<String>,
    pub part_of_speech: Option<String>,
    pub semantic_domain: Option<String>,
    pub sort_order: i64,
    pub examples: Vec<Example>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SenseImage {
    pub id: String,
    pub sense_id: String,
    pub original_filename: String,
    pub width: u32,
    pub height: u32,
    pub byte_size: u64,
    pub sort_order: i64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AttachSenseImageRequest {
    pub entry_id: String,
    pub sense_id: String,
    pub expected_revision: i64,
    pub original_filename: String,
    pub png_base64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoveSenseImageRequest {
    pub entry_id: String,
    pub image_id: String,
    pub expected_revision: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SenseImageMutation {
    pub entry: LexicalEntry,
    pub image: Option<SenseImage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SenseImageContent {
    pub mime_type: String,
    pub data_base64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EntryRelation {
    pub id: String,
    pub target_entry_id: Option<String>,
    pub relation_type: String,
    pub fallback_text: Option<String>,
    pub notes: Option<String>,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LexicalEntry {
    pub id: String,
    pub notes: Option<String>,
    pub section_override: Option<String>,
    pub revision: i64,
    pub created_at: String,
    pub updated_at: String,
    pub forms: Vec<EntryForm>,
    pub senses: Vec<Sense>,
    pub relations: Vec<EntryRelation>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EntrySenseSummary {
    pub part_of_speech: Option<String>,
    pub gloss: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EntrySummary {
    pub id: String,
    pub primary_form: String,
    pub secondary_form: Option<String>,
    pub pronunciation_form: Option<String>,
    pub pronunciation_writing_system_id: Option<String>,
    pub senses: Vec<EntrySenseSummary>,
    pub revision: i64,
    pub section_label: Option<String>,
    pub manual_order_pending: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum EntrySortMode {
    Auto,
    Manual,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum EntrySortSource {
    #[default]
    WritingSystem,
    SemanticDomain,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EntrySortSettingsV2 {
    pub version: u8,
    pub mode: EntrySortMode,
    #[serde(default)]
    pub source: EntrySortSource,
    pub writing_system_id: String,
    pub alphabet: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ManualSortItem {
    Heading { id: String, label: String },
    Entry { entry_id: String },
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ManualSortLayoutV1 {
    pub version: u8,
    pub items: Vec<ManualSortItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSnapshot {
    pub root_path: String,
    pub project: Project,
    pub writing_systems: Vec<WritingSystem>,
    pub part_of_speech_options: Vec<String>,
    pub semantic_domain_options: Vec<String>,
    pub export_settings: ExportSettingsV1,
    pub entry_sort_settings: EntrySortSettingsV2,
    pub manual_sort_layout: ManualSortLayoutV1,
    pub entries: Vec<EntrySummary>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PublishSettingsV1 {
    pub version: u8,
    pub title: String,
    pub description: Option<String>,
    pub locale: String,
    pub info_markdown: Option<String>,
    pub include_entry_notes: bool,
    pub include_example_notes: bool,
    pub include_relations: bool,
    pub writing_system_ids: Vec<String>,
    pub worker_name: String,
    pub bucket_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PublishDeploymentState {
    pub version: u8,
    pub account_id: String,
    pub worker_name: String,
    pub bucket_name: String,
    pub workers_subdomain: String,
    pub public_url: String,
    pub worker_version_id: Option<String>,
    pub corpus_sha256: String,
    pub last_published_at: String,
    pub cleanup_pending: bool,
    pub lifecycle_status: PublishLifecycleStatus,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PublishLifecycleStatus {
    Active,
    Suspending,
    Suspended,
    Resuming,
    Deleting,
}

impl PublishLifecycleStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Active => "active",
            Self::Suspending => "suspending",
            Self::Suspended => "suspended",
            Self::Resuming => "resuming",
            Self::Deleting => "deleting",
        }
    }

    pub fn from_database(value: &str) -> Option<Self> {
        match value {
            "active" => Some(Self::Active),
            "suspending" => Some(Self::Suspending),
            "suspended" => Some(Self::Suspended),
            "resuming" => Some(Self::Resuming),
            "deleting" => Some(Self::Deleting),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum RevokePublishMode {
    Suspend,
    Delete,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CloudflareConnectionStatus {
    pub connected: bool,
    pub account_id: Option<String>,
    pub workers_subdomain: Option<String>,
    pub credential_persisted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PublishState {
    pub settings: PublishSettingsV1,
    pub deployment: Option<PublishDeploymentState>,
    pub connection: CloudflareConnectionStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ConnectCloudflareRequest {
    pub account_id: String,
    pub api_token: String,
    pub requested_subdomain: Option<String>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum PublishIssueSeverity {
    Error,
    Warning,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PublishIssue {
    pub severity: PublishIssueSeverity,
    pub code: String,
    pub entry_id: Option<String>,
    pub details: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PublishPreview {
    pub snapshot_token: String,
    pub public_url: Option<String>,
    pub entry_count: usize,
    pub sense_count: usize,
    pub example_count: usize,
    pub image_count: usize,
    pub audio_count: usize,
    pub upload_media_count: usize,
    pub unchanged_media_count: usize,
    pub delete_media_count: usize,
    pub upload_bytes: u64,
    pub issues: Vec<PublishIssue>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PublishProgress {
    pub phase: String,
    pub completed_items: usize,
    pub total_items: usize,
    pub uploaded_bytes: u64,
    pub total_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PublishRequest {
    pub snapshot_token: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PublishResult {
    pub public_url: String,
    pub uploaded_media_count: usize,
    pub unchanged_media_count: usize,
    pub deleted_media_count: usize,
    pub cleanup_pending: bool,
    pub last_published_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateProjectRequest {
    pub parent_dir: String,
    pub name: String,
    pub language_name: Option<String>,
    pub language_code: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProjectSettingsRequest {
    pub name: String,
    pub language_name: Option<String>,
    pub language_code: Option<String>,
    pub analysis_language: Option<String>,
    pub description: Option<String>,
    pub writing_systems: Vec<WritingSystem>,
    pub part_of_speech_options: Vec<String>,
    pub semantic_domain_options: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveEntryRequest {
    pub entry: LexicalEntry,
    pub expected_revision: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeleteEntryRequest {
    pub id: String,
    pub expected_revision: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DeletedEntry {
    pub id: String,
    pub deleted_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "kind", content = "id", rename_all = "camelCase")]
pub enum AudioOwner {
    Sense(String),
    Example(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioAttachment {
    pub id: String,
    pub owner: AudioOwner,
    pub original_filename: String,
    pub duration_ms: u64,
    pub byte_size: u64,
    pub sort_order: i64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportAudioRequest {
    pub entry_id: String,
    pub owner: AudioOwner,
    pub expected_revision: i64,
    pub source_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoveAudioRequest {
    pub entry_id: String,
    pub audio_id: String,
    pub expected_revision: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioMutation {
    pub entry: LexicalEntry,
    pub audio: Option<AudioAttachment>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioContent {
    pub mime_type: String,
    pub data_base64: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordingRequest {
    pub entry_id: String,
    pub owner: AudioOwner,
    pub expected_revision: i64,
    pub session_token: String,
    pub mime_type: String,
    pub original_filename: String,
    pub data_base64: String,
}
