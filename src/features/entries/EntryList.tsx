import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, useCallback, useMemo, useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { displayWritingSystemText } from "../../lib/writingSystems";
import type { EntrySortSettings, EntrySummary, WritingSystem } from "../../types/domain";

interface Props {
  entries: EntrySummary[];
  writingSystems: WritingSystem[];
  entrySortSettings?: EntrySortSettings;
  selectedId: string | null;
  hasQuery: boolean;
  onSelect(id: string): void;
}

type PreparedRow =
  | { kind: "heading"; key: string; label: string; height: number }
  | {
    kind: "entry";
    entry: EntrySummary;
    pronunciationSystem?: WritingSystem;
    hasDistinctSecondary: boolean;
    senses: EntrySummary["senses"];
    height: number;
  };

function summarizedSenses(entry: EntrySummary) {
  return entry.senses.filter((sense) => sense.partOfSpeech || sense.gloss);
}

export const EntryList = memo(function EntryList({
  entries,
  writingSystems,
  entrySortSettings,
  selectedId,
  hasQuery,
  onSelect,
}: Props) {
  const { t } = useTranslation();
  const parentRef = useRef<HTMLDivElement>(null);

  const { primary, secondary, systemsById } = useMemo(() => {
    const map = new Map<string, WritingSystem>();
    let foundPrimary: WritingSystem | undefined;
    let foundSecondary: WritingSystem | undefined;
    for (const system of writingSystems) {
      map.set(system.id, system);
      if (system.displayRole === "primary") foundPrimary = system;
      if (system.displayRole === "secondary") foundSecondary = system;
    }
    return { primary: foundPrimary, secondary: foundSecondary, systemsById: map };
  }, [writingSystems]);

  const rows = useMemo<PreparedRow[]>(() => {
    const semanticAuto = entrySortSettings?.mode === "auto"
      && entrySortSettings.source === "semanticDomain";
    const uncategorized = semanticAuto ? t("sorting.uncategorized") : null;
    const prepared: PreparedRow[] = [];
    let previousLabel: string | null = null;
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index];
      const label = entry.sectionLabel ?? uncategorized;
      if (label && label !== previousLabel) {
        prepared.push({ kind: "heading", key: `heading-${index}-${label}`, label, height: 34 });
      }
      previousLabel = label;
      const pronunciationSystem = entry.pronunciationWritingSystemId
        ? systemsById.get(entry.pronunciationWritingSystemId)
        : undefined;
      const hasDistinctSecondary = Boolean(entry.secondaryForm)
        && secondary?.id !== entry.pronunciationWritingSystemId;
      const senses = summarizedSenses(entry);
      const senseRows = Math.min(senses.length, 2);
      const height = 60 + Math.max(0, senseRows - 1) * 20 + (hasDistinctSecondary ? 18 : 0);
      prepared.push({
        kind: "entry",
        entry,
        pronunciationSystem,
        hasDistinctSecondary,
        senses,
        height,
      });
    }
    return prepared;
  }, [entries, entrySortSettings?.mode, entrySortSettings?.source, secondary?.id, systemsById, t]);

  const estimateSize = useCallback((index: number) => rows[index]?.height ?? 34, [rows]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize,
    overscan: 8,
  });

  const handleKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.key !== "ArrowDown" && event.key !== "ArrowUp") || entries.length === 0) return;
    event.preventDefault();
    const currentIndex = selectedId ? entries.findIndex((item) => item.id === selectedId) : -1;
    const nextIndex = event.key === "ArrowDown"
      ? (currentIndex < 0 ? 0 : Math.min(entries.length - 1, currentIndex + 1))
      : (currentIndex <= 0 ? 0 : currentIndex - 1);
    const target = entries[nextIndex];
    if (target) {
      onSelect(target.id);
      const rowIndex = rows.findIndex((row) => row.kind === "entry" && row.entry.id === target.id);
      if (rowIndex >= 0 && typeof virtualizer.scrollToIndex === "function") {
        virtualizer.scrollToIndex(rowIndex, { align: "auto" });
      }
    }
  }, [entries, onSelect, rows, selectedId, virtualizer]);

  if (!entries.length) {
    return <div className="empty-list">{t(hasQuery ? "workspace.noMatch" : "workspace.noEntries")}</div>;
  }

  return (
    <div className="entry-list" ref={parentRef} onKeyDown={handleKeyDown}>
      <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
        {virtualizer.getVirtualItems().map((row) => {
          const item = rows[row.index];
          if (!item) return null;
          if (item.kind === "heading") {
            return (
              <div
                key={item.key}
                className="entry-list-heading"
                style={{ transform: `translateY(${row.start}px)`, height: row.size }}
              >
                {item.label}
              </div>
            );
          }
          const { entry, pronunciationSystem, hasDistinctSecondary, senses } = item;
          const isSelected = selectedId === entry.id;
          return (
            <button
              type="button"
              key={entry.id}
              aria-current={isSelected ? "true" : undefined}
              className={cn("entry-list-item", isSelected && "selected")}
              style={{ transform: `translateY(${row.start}px)`, height: row.size }}
              onClick={() => onSelect(entry.id)}
            >
              <div className="entry-list-headword">
                <strong>
                  {entry.primaryForm ? displayWritingSystemText(entry.primaryForm, primary) : t("workspace.untitled")}
                  {entry.manualOrderPending && <span className="pending-order" title={t("sorting.pendingHelp")}> •</span>}
                </strong>
                {entry.pronunciationForm && (
                  <span className="entry-list-pronunciation">
                    {displayWritingSystemText(entry.pronunciationForm, pronunciationSystem)}
                  </span>
                )}
              </div>
              {hasDistinctSecondary && (
                <span className="entry-list-secondary">
                  {displayWritingSystemText(entry.secondaryForm!, secondary)}
                </span>
              )}
              {senses.slice(0, 2).map((sense, index) => (
                <small className="entry-sense-summary" key={`${entry.id}-sense-${index}`}>
                  {sense.partOfSpeech && <span className="entry-sense-pos">{sense.partOfSpeech}</span>}
                  {sense.gloss && <span className="entry-sense-gloss">{sense.gloss}</span>}
                  {senses.length > 2 && index === 1 && (
                    <span className="entry-sense-more">{t("workspace.moreSenses", { count: senses.length })}</span>
                  )}
                </small>
              ))}
            </button>
          );
        })}
      </div>
    </div>
  );
});
