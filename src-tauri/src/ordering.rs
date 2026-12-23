use std::{
    cmp::Ordering,
    collections::{HashMap, HashSet},
    sync::{Arc, LazyLock, RwLock},
};

use icu_collator::{Collator, CollatorBorrowed, options::CollatorOptions};
use icu_locale::Locale;
use unicode_segmentation::UnicodeSegmentation;

use crate::domain::{
    EntrySortMode, EntrySortSettingsV2, EntrySortSource, EntrySummary, ManualSortItem,
    ManualSortLayoutV1,
};

#[derive(Debug, Clone)]
pub(crate) struct SortableSummary {
    pub summary: EntrySummary,
    pub sort_text: String,
    pub section_override: Option<String>,
    pub semantic_domain: Option<String>,
}

static COLLATOR_CACHE: LazyLock<RwLock<HashMap<String, Option<Arc<CollatorBorrowed<'static>>>>>> =
    LazyLock::new(|| RwLock::new(HashMap::new()));

pub(crate) fn order_summaries(
    rows: Vec<SortableSummary>,
    settings: &EntrySortSettingsV2,
    layout: &ManualSortLayoutV1,
    language_tag: Option<&str>,
    semantic_domain_options: &[String],
) -> Vec<EntrySummary> {
    let alphabet = AlphabetIndex::new(&settings.alphabet);
    if settings.mode == EntrySortMode::Auto {
        return sort_automatic_to_summaries(
            rows,
            settings,
            &alphabet,
            language_tag,
            semantic_domain_options,
            true,
        );
    }

    let mut by_id = HashMap::with_capacity(rows.len());
    for row in rows {
        by_id.insert(row.summary.id.clone(), row);
    }

    let mut placed = Vec::with_capacity(by_id.len());
    let mut current_heading: Option<String> = None;
    for item in &layout.items {
        match item {
            ManualSortItem::Heading { label, .. } => current_heading = Some(label.clone()),
            ManualSortItem::Entry { entry_id } => {
                if let Some(mut row) = by_id.remove(entry_id) {
                    row.summary.section_label.clone_from(&current_heading);
                    row.summary.manual_order_pending = false;
                    placed.push(row.summary);
                }
            }
        }
    }

    if by_id.is_empty() {
        return placed;
    }

    let pending_rows = by_id.into_values().collect::<Vec<_>>();
    let pending_summaries = sort_automatic_to_summaries(
        pending_rows,
        settings,
        &alphabet,
        language_tag,
        semantic_domain_options,
        false,
    );

    // Group pending items by section and splice after the last placed item of each section in O(N + P).
    let mut last_section_index: HashMap<&str, usize> = HashMap::new();
    for (index, item) in placed.iter().enumerate() {
        if let Some(section) = item.section_label.as_deref() {
            last_section_index.insert(section, index);
        }
    }

    let mut buckets_by_index: HashMap<usize, Vec<EntrySummary>> = HashMap::new();
    let mut trailing = Vec::new();
    for mut summary in pending_summaries {
        summary.manual_order_pending = true;
        if let Some(index) = summary
            .section_label
            .as_deref()
            .and_then(|section| last_section_index.get(section).copied())
        {
            buckets_by_index.entry(index).or_default().push(summary);
        } else {
            trailing.push(summary);
        }
    }

    let mut result = Vec::with_capacity(placed.len() + trailing.len() + buckets_by_index.len());
    for (index, item) in placed.into_iter().enumerate() {
        result.push(item);
        if let Some(mut extra) = buckets_by_index.remove(&index) {
            result.append(&mut extra);
        }
    }
    result.extend(trailing);
    result
}

pub(crate) fn validate_settings(
    settings: &EntrySortSettingsV2,
    writing_system_ids: &HashSet<&str>,
) -> Result<(), &'static str> {
    if settings.version != 2 || !writing_system_ids.contains(settings.writing_system_id.as_str()) {
        return Err("Sort settings reference a missing writing system.");
    }
    let mut seen = HashSet::new();
    for item in &settings.alphabet {
        let key = item.trim().to_lowercase();
        if key.is_empty() || !seen.insert(key) {
            return Err("Alphabet elements must be non-empty and unique.");
        }
    }
    Ok(())
}

pub(crate) fn validate_layout(layout: &ManualSortLayoutV1) -> Result<(), &'static str> {
    if layout.version != 1 {
        return Err("Unsupported manual layout version.");
    }
    let mut ids = HashSet::new();
    for item in &layout.items {
        match item {
            ManualSortItem::Heading { id, label }
                if id.trim().is_empty() || label.trim().is_empty() =>
            {
                return Err("Manual headings require an id and label.");
            }
            ManualSortItem::Entry { entry_id } if entry_id.trim().is_empty() => {
                return Err("Manual entry items require an entry id.");
            }
            ManualSortItem::Heading { id, .. } if !ids.insert(format!("h:{id}")) => {
                return Err("Manual layout items must be unique.");
            }
            ManualSortItem::Entry { entry_id } if !ids.insert(format!("e:{entry_id}")) => {
                return Err("Manual layout items must be unique.");
            }
            _ => {}
        }
    }
    Ok(())
}

struct AlphabetEntry {
    rank: usize,
    lower: String,
    upper: String,
}

struct AlphabetIndex {
    is_empty: bool,
    rank_by_lower: HashMap<String, usize>,
    /// Ordered by char length descending, preserving original rank on ties (for section matching).
    by_char_len_desc: Vec<AlphabetEntry>,
    /// Prefix buckets by first byte (0..128 for ASCII, plus non-ASCII fallback) sorted by byte length descending.
    ascii_buckets: [Vec<(usize, String)>; 128],
    non_ascii_entries: Vec<(usize, String)>,
}

impl AlphabetIndex {
    fn new(raw: &[String]) -> Self {
        let mut entries = Vec::new();
        let mut rank_by_lower = HashMap::new();
        for item in raw {
            let trimmed = item.trim();
            if trimmed.is_empty() {
                continue;
            }
            let lower = trimmed.to_lowercase();
            let rank = entries.len();
            rank_by_lower.insert(lower.clone(), rank);
            entries.push(AlphabetEntry {
                rank,
                lower,
                upper: trimmed.to_uppercase(),
            });
        }
        let is_empty = entries.is_empty();
        let mut by_char_len_desc = entries;
        by_char_len_desc.sort_by_key(|entry| std::cmp::Reverse(entry.lower.chars().count()));

        let mut ascii_buckets: [Vec<(usize, String)>; 128] = std::array::from_fn(|_| Vec::new());
        let mut non_ascii_entries = Vec::new();
        for entry in &by_char_len_desc {
            let bytes = entry.lower.as_bytes();
            if let Some(&first) = bytes.first()
                && first < 128
            {
                ascii_buckets[first as usize].push((entry.rank, entry.lower.clone()));
            } else {
                non_ascii_entries.push((entry.rank, entry.lower.clone()));
            }
        }
        for bucket in &mut ascii_buckets {
            bucket.sort_by(|a, b| b.1.len().cmp(&a.1.len()).then_with(|| b.0.cmp(&a.0)));
        }
        non_ascii_entries.sort_by(|a, b| b.1.len().cmp(&a.1.len()).then_with(|| b.0.cmp(&a.0)));

        Self {
            is_empty,
            rank_by_lower,
            by_char_len_desc,
            ascii_buckets,
            non_ascii_entries,
        }
    }

    fn writing_system_section(&self, sort_text: &str, section_override: Option<&str>) -> String {
        if let Some(value) = section_override.filter(|value| !value.trim().is_empty()) {
            return value.trim().to_owned();
        }
        if !self.is_empty {
            let lower = sort_text.to_lowercase();
            for entry in &self.by_char_len_desc {
                if lower.starts_with(entry.lower.as_str()) {
                    return entry.upper.clone();
                }
            }
        }
        sort_text
            .graphemes(true)
            .next()
            .unwrap_or("#")
            .to_uppercase()
    }

    fn section_rank(&self, section: &str) -> (usize, String) {
        let key = section.to_lowercase();
        let rank = self.rank_by_lower.get(&key).copied().unwrap_or(usize::MAX);
        (rank, key)
    }

    fn custom_key(&self, text: &str) -> Vec<Unit> {
        let lower = text.to_lowercase();
        let bytes = lower.as_bytes();
        let mut offset = 0;
        let mut result = Vec::with_capacity(lower.len());
        while offset < bytes.len() {
            let rest = &lower[offset..];
            let first = bytes[offset];
            let candidates = if first < 128 {
                self.ascii_buckets[first as usize].as_slice()
            } else {
                self.non_ascii_entries.as_slice()
            };
            if let Some((rank, item)) = candidates
                .iter()
                .find(|(_, item)| rest.starts_with(item.as_str()))
            {
                result.push(Unit::Known(*rank));
                offset += item.len();
            } else if let Some(grapheme) = rest.graphemes(true).next() {
                result.push(Unit::Unknown(grapheme.to_owned()));
                offset += grapheme.len();
            } else {
                break;
            }
        }
        result
    }
}

enum SectionRank {
    WritingSystem(usize, String),
    Semantic(u8, usize, String),
}

impl SectionRank {
    fn cmp(&self, other: &Self) -> Ordering {
        match (self, other) {
            (Self::WritingSystem(a_rank, a_key), Self::WritingSystem(b_rank, b_key)) => {
                a_rank.cmp(b_rank).then_with(|| a_key.cmp(b_key))
            }
            (Self::Semantic(a_g, a_i, a_k), Self::Semantic(b_g, b_i, b_k)) => a_g
                .cmp(b_g)
                .then_with(|| a_i.cmp(b_i))
                .then_with(|| a_k.cmp(b_k)),
            _ => Ordering::Equal,
        }
    }
}

fn sort_automatic_to_summaries(
    rows: Vec<SortableSummary>,
    settings: &EntrySortSettingsV2,
    alphabet: &AlphabetIndex,
    language_tag: Option<&str>,
    semantic_domain_options: &[String],
    use_semantic_sections: bool,
) -> Vec<EntrySummary> {
    let semantic_mode = use_semantic_sections
        && settings.mode == EntrySortMode::Auto
        && settings.source == EntrySortSource::SemanticDomain;
    let semantic_ranks: HashMap<&str, usize> = if semantic_mode {
        semantic_domain_options
            .iter()
            .enumerate()
            .map(|(index, option)| (option.as_str(), index))
            .collect()
    } else {
        HashMap::new()
    };

    let use_custom_alphabet = !alphabet.is_empty;
    let collator = if use_custom_alphabet {
        None
    } else {
        cached_collator(language_tag.unwrap_or("und"))
    };

    struct KeyedRow {
        section_rank: SectionRank,
        custom_key: Option<Vec<Unit>>,
        sort_text: String,
        summary: EntrySummary,
    }

    // Schwartzian transform: compute section labels, ranks, and custom keys once per row (O(N)).
    let mut keyed: Vec<KeyedRow> = rows
        .into_iter()
        .map(|mut row| {
            let (section_label, section_rank) = if semantic_mode {
                let domain = row
                    .semantic_domain
                    .as_deref()
                    .map(str::trim)
                    .filter(|value| !value.is_empty());
                let rank = match domain {
                    None => SectionRank::Semantic(2, usize::MAX, String::new()),
                    Some(value) => match semantic_ranks.get(value) {
                        Some(&index) => SectionRank::Semantic(0, index, String::new()),
                        None => SectionRank::Semantic(1, usize::MAX, value.to_lowercase()),
                    },
                };
                (domain.map(ToOwned::to_owned), rank)
            } else {
                let section = alphabet
                    .writing_system_section(&row.sort_text, row.section_override.as_deref());
                let (rank, key) = alphabet.section_rank(&section);
                (Some(section), SectionRank::WritingSystem(rank, key))
            };
            row.summary.section_label = section_label;
            row.summary.manual_order_pending = false;
            let custom_key = use_custom_alphabet.then(|| alphabet.custom_key(&row.sort_text));
            KeyedRow {
                section_rank,
                custom_key,
                sort_text: row.sort_text,
                summary: row.summary,
            }
        })
        .collect();

    keyed.sort_by(|left, right| {
        left.section_rank
            .cmp(&right.section_rank)
            .then_with(|| match (&left.custom_key, &right.custom_key) {
                (Some(a), Some(b)) => a.cmp(b),
                _ => collator
                    .as_ref()
                    .map(|value| value.compare(&left.sort_text, &right.sort_text))
                    .unwrap_or_else(|| left.sort_text.cmp(&right.sort_text)),
            })
            .then_with(|| left.summary.id.cmp(&right.summary.id))
    });

    keyed.into_iter().map(|row| row.summary).collect()
}

#[derive(Debug, Eq, PartialEq, Ord, PartialOrd)]
enum Unit {
    Known(usize),
    Unknown(String),
}

fn cached_collator(language_tag: &str) -> Option<Arc<CollatorBorrowed<'static>>> {
    if let Ok(cache) = COLLATOR_CACHE.read()
        && let Some(found) = cache.get(language_tag)
    {
        return found.clone();
    }
    let created = language_tag
        .parse::<Locale>()
        .ok()
        .and_then(|locale| Collator::try_new(locale.into(), CollatorOptions::default()).ok())
        .map(Arc::new);
    if let Ok(mut cache) = COLLATOR_CACHE.write() {
        cache.insert(language_tag.to_owned(), created.clone());
    }
    created
}

#[cfg(test)]
mod tests {
    use super::AlphabetIndex;

    #[test]
    fn longest_alphabet_element_wins() {
        let alphabet = AlphabetIndex::new(&["n".into(), "ng".into()]);
        assert!(alphabet.custom_key("naga") < alphabet.custom_key("ngayo"));
    }
}
