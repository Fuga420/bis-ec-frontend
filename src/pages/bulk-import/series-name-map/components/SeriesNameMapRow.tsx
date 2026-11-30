import { useState } from "react";
import type { SeriesNameMapEntry } from "@/pages/bulk-import/series-name-map/lib/seriesNameMapApi";

interface SeriesNameMapRowProps {
  entry: SeriesNameMapEntry;
  busy: boolean;
  onSave: (
    setCode: string,
    patch: {
      seriesName: string;
      era: string;
      releaseYear: number | null;
      note: string;
    }
  ) => Promise<boolean>;
  onDelete: (setCode: string) => Promise<boolean>;
}

const ROW_GRID =
  "grid grid-cols-2 items-center gap-x-3 gap-y-2 px-4 py-2.5 lg:grid-cols-[104px_minmax(0,1.4fr)_104px_72px_minmax(0,1.2fr)_136px] lg:gap-3";

const CELL_LABEL = "mr-1 text-[10px] text-foreground-400 lg:hidden";

const INPUT_CLASS =
  "box-border h-8 w-full min-w-0 rounded-md border border-background-300 bg-white px-2 text-[12px] text-foreground-950 outline-none focus:border-foreground-400";

export default function SeriesNameMapRow({
  entry,
  busy,
  onSave,
  onDelete,
}: SeriesNameMapRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [seriesName, setSeriesName] = useState(entry.seriesName);
  const [era, setEra] = useState(entry.era);
  const [yearText, setYearText] = useState(
    entry.releaseYear === null ? "" : String(entry.releaseYear)
  );
  const [note, setNote] = useState(entry.note);
  const [error, setError] = useState("");

  const startEdit = () => {
    setSeriesName(entry.seriesName);
    setEra(entry.era);
    setYearText(entry.releaseYear === null ? "" : String(entry.releaseYear));
    setNote(entry.note);
    setError("");
    setIsConfirmingDelete(false);
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setError("");
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (busy) return;
    const name = seriesName.trim();
    if (!name) {
      setError("シリーズ名は必須です。");
      return;
    }
    const parsedYear = Number(yearText);
    const ok = await onSave(entry.setCode, {
      seriesName: name,
      era: era.trim(),
      releaseYear:
        yearText.trim() && Number.isFinite(parsedYear) ? parsedYear : null,
      note: note.trim(),
    });
    if (ok) {
      setError("");
      setIsEditing(false);
    }
  };

  const handleDelete = async () => {
    if (busy) return;
    const ok = await onDelete(entry.setCode);
    if (ok) setIsConfirmingDelete(false);
  };

  if (isEditing) {
    return (
      <div className="border-b border-background-200/70 bg-background-50/70 last:border-b-0">
        <div className={ROW_GRID}>
          <span className="admin-numeric inline-flex h-6 w-fit items-center rounded-md border border-background-300 bg-white px-2 text-[11.5px] font-semibold uppercase tracking-wide text-foreground-800">
            {entry.setCode}
          </span>

          <input
            type="text"
            value={seriesName}
            onChange={(event) => setSeriesName(event.target.value)}
            aria-label="シリーズ名"
            autoComplete="off"
            className={INPUT_CLASS}
          />

          <input
            type="text"
            value={era}
            onChange={(event) => setEra(event.target.value)}
            list="series-name-map-era-options"
            aria-label="時代"
            autoComplete="off"
            placeholder="時代"
            className={INPUT_CLASS}
          />

          <input
            type="number"
            inputMode="numeric"
            value={yearText}
            onChange={(event) => setYearText(event.target.value)}
            aria-label="発売年"
            placeholder="発売年"
            className={`${INPUT_CLASS} admin-numeric`}
          />

          <input
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            aria-label="備考"
            autoComplete="off"
            placeholder="備考"
            className={`${INPUT_CLASS} col-span-2 lg:col-span-1`}
          />

          <div className="col-span-2 flex items-center justify-end gap-1.5 lg:col-span-1">
            <button
              type="button"
              onClick={cancelEdit}
              disabled={busy}
              className="bis-btn bis-btn-ghost bis-btn-sm whitespace-nowrap"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={busy}
              className="bis-btn bis-btn-primary bis-btn-sm whitespace-nowrap"
            >
              保存
            </button>
          </div>
        </div>
        {error && (
          <p className="px-4 pb-2.5 text-[11px] leading-relaxed text-amber-800">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="border-b border-background-200/70 last:border-b-0">
      <div className={ROW_GRID}>
        <span className="admin-numeric inline-flex h-6 w-fit items-center rounded-md border border-background-200 bg-background-50 px-2 text-[11.5px] font-semibold uppercase tracking-wide text-foreground-800">
          {entry.setCode}
        </span>

        <span className="min-w-0 truncate text-[13px] font-medium text-foreground-950">
          {entry.seriesName || "—"}
        </span>

        <span className="min-w-0 truncate text-[11.5px] text-foreground-600">
          <span className={CELL_LABEL}>時代</span>
          {entry.era || "—"}
        </span>

        <span className="admin-numeric min-w-0 truncate text-[11.5px] text-foreground-600">
          <span className={CELL_LABEL}>発売年</span>
          {entry.releaseYear === null ? "—" : `${entry.releaseYear}年`}
        </span>

        <span className="col-span-2 min-w-0 truncate text-[11px] text-foreground-500 lg:col-span-1">
          {entry.note || ""}
        </span>

        <div className="col-span-2 flex items-center justify-end gap-1 lg:col-span-1">
          <button
            type="button"
            onClick={startEdit}
            disabled={busy}
            className="bis-btn bis-btn-ghost bis-btn-sm whitespace-nowrap"
          >
            <i className="ri-edit-line"></i>
            編集
          </button>
          <button
            type="button"
            onClick={() => setIsConfirmingDelete(true)}
            disabled={busy}
            className="bis-btn bis-btn-ghost bis-btn-sm whitespace-nowrap text-red-600 hover:text-red-700"
          >
            <i className="ri-delete-bin-line"></i>
            削除
          </button>
        </div>
      </div>

      {isConfirmingDelete && (
        <div className="col-span-full mb-2.5 ml-4 mr-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50/70 px-3 py-2">
          <p className="min-w-0 text-[11.5px] leading-relaxed text-red-800">
            セット記号「{entry.setCode}」の対応を削除します。よろしいですか？
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsConfirmingDelete(false)}
              disabled={busy}
              className="bis-btn bis-btn-ghost bis-btn-sm whitespace-nowrap"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={busy}
              className="bis-btn bis-btn-danger bis-btn-sm whitespace-nowrap"
            >
              削除する
            </button>
          </div>
        </div>
      )}
    </div>
  );
}