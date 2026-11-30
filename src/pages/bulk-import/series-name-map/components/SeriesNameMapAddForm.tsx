import { useState } from "react";
import type { FormEvent } from "react";
import type { SeriesNameMapInput } from "@/pages/bulk-import/series-name-map/lib/seriesNameMapApi";

interface SeriesNameMapAddFormProps {
  busy: boolean;
  onCreate: (input: SeriesNameMapInput) => Promise<boolean>;
}

const EMPTY_INPUT: SeriesNameMapInput = {
  setCode: "",
  seriesName: "",
  era: "",
  releaseYear: null,
  note: "",
};

export default function SeriesNameMapAddForm({
  busy,
  onCreate,
}: SeriesNameMapAddFormProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<SeriesNameMapInput>(EMPTY_INPUT);
  const [yearText, setYearText] = useState("");
  const [error, setError] = useState("");

  const update = <K extends keyof SeriesNameMapInput>(
    key: K,
    value: SeriesNameMapInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const setCode = form.setCode.trim().toUpperCase();
    const seriesName = form.seriesName.trim();
    if (!setCode || !seriesName) {
      setError("セット記号とシリーズ名は必須です。");
      return;
    }
    setError("");
    const ok = await onCreate({
      setCode,
      seriesName,
      era: form.era.trim(),
      releaseYear: form.releaseYear,
      note: form.note.trim(),
    });
    if (ok) {
      setForm(EMPTY_INPUT);
      setYearText("");
    }
  };

  return (
    <div className="ui-card rounded-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-foreground-950">
            新規登録
          </p>
          <p className="mt-0.5 text-[11px] text-foreground-500">
            セット記号は入力すると大文字になります（例: M6a → M6A）
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="bis-btn bis-btn-secondary bis-btn-sm"
        >
          <i className={open ? "ri-subtract-line" : "ri-add-line"}></i>
          {open ? "閉じる" : "追加"}
        </button>
      </div>

      {open && (
        <form
          onSubmit={handleSubmit}
          className="border-t border-background-200 px-4 py-3"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <label className="flex min-w-0 flex-col gap-1 lg:col-span-1">
              <span className="text-[11px] font-medium text-foreground-600">
                セット記号 <span className="text-red-500">*</span>
              </span>
              <input
                type="text"
                value={form.setCode}
                onChange={(event) =>
                  update("setCode", event.target.value.toUpperCase())
                }
                placeholder="M6A"
                autoComplete="off"
                spellCheck={false}
                className="box-border h-9 w-full min-w-0 rounded-md border border-background-300 bg-white px-2.5 text-[12.5px] uppercase tracking-wide text-foreground-950 outline-none focus:border-foreground-400"
              />
            </label>

            <label className="flex min-w-0 flex-col gap-1 lg:col-span-2">
              <span className="text-[11px] font-medium text-foreground-600">
                シリーズ名 <span className="text-red-500">*</span>
              </span>
              <input
                type="text"
                value={form.seriesName}
                onChange={(event) => update("seriesName", event.target.value)}
                placeholder="例: 拡張パック「ナイトワンダラー」"
                autoComplete="off"
                className="box-border h-9 w-full min-w-0 rounded-md border border-background-300 bg-white px-2.5 text-[12.5px] text-foreground-950 outline-none focus:border-foreground-400"
              />
            </label>

            <label className="flex min-w-0 flex-col gap-1 lg:col-span-1">
              <span className="text-[11px] font-medium text-foreground-600">
                時代（era）
              </span>
              <input
                type="text"
                value={form.era}
                onChange={(event) => update("era", event.target.value)}
                list="series-name-map-era-options"
                placeholder="例: 現行"
                autoComplete="off"
                className="box-border h-9 w-full min-w-0 rounded-md border border-background-300 bg-white px-2.5 text-[12.5px] text-foreground-950 outline-none focus:border-foreground-400"
              />
            </label>

            <label className="flex min-w-0 flex-col gap-1 lg:col-span-1">
              <span className="text-[11px] font-medium text-foreground-600">
                発売年
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1996}
                max={2100}
                value={yearText}
                onChange={(event) => {
                  const value = event.target.value;
                  setYearText(value);
                  const parsed = Number(value);
                  update(
                    "releaseYear",
                    value.trim() && Number.isFinite(parsed) ? parsed : null
                  );
                }}
                placeholder="2024"
                className="admin-numeric box-border h-9 w-full min-w-0 rounded-md border border-background-300 bg-white px-2.5 text-[12.5px] text-foreground-950 outline-none focus:border-foreground-400"
              />
            </label>

            <label className="flex min-w-0 flex-col gap-1 sm:col-span-2 lg:col-span-1">
              <span className="text-[11px] font-medium text-foreground-600">
                備考
              </span>
              <input
                type="text"
                value={form.note}
                onChange={(event) => update("note", event.target.value)}
                placeholder="任意"
                autoComplete="off"
                className="box-border h-9 w-full min-w-0 rounded-md border border-background-300 bg-white px-2.5 text-[12.5px] text-foreground-950 outline-none focus:border-foreground-400"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-foreground-500">
              同じセット記号がすでにある場合は登録できません。
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setForm(EMPTY_INPUT);
                  setYearText("");
                  setError("");
                }}
                className="bis-btn bis-btn-ghost bis-btn-sm"
              >
                クリア
              </button>
              <button
                type="submit"
                disabled={busy}
                className="bis-btn bis-btn-primary bis-btn-sm whitespace-nowrap"
              >
                <i className="ri-add-line"></i>
                追加する
              </button>
            </div>
          </div>

          {error && (
            <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}