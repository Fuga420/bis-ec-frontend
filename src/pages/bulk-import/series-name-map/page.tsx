import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "@/components/feature/AdminShell";
import SeriesNameMapAddForm from "./components/SeriesNameMapAddForm";
import SeriesNameMapRow from "./components/SeriesNameMapRow";
import {
  createSeriesNameMapEntry,
  deleteSeriesNameMapEntry,
  errorMessageOf,
  fetchSeriesNameMap,
  updateSeriesNameMapEntry,
  type SeriesNameMapEntry,
  type SeriesNameMapInput,
} from "./lib/seriesNameMapApi";

type LoadState = "loading" | "success" | "error";

interface Notice {
  tone: "success" | "error";
  text: string;
}

const HEADER_GRID =
  "hidden grid-cols-2 items-center gap-x-3 gap-y-2 border-b border-background-200 px-4 py-2 text-[11px] text-foreground-500 lg:grid lg:grid-cols-[104px_minmax(0,1.4fr)_104px_72px_minmax(0,1.2fr)_136px] lg:gap-3";

export default function SeriesNameMapPage() {
  const [entries, setEntries] = useState<SeriesNameMapEntry[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState("");
  const [eraFilter, setEraFilter] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoadState("loading");
    try {
      const list = await fetchSeriesNameMap();
      setEntries(list);
      setLoadError("");
      setLoadState("success");
    } catch (err) {
      setLoadError(
        errorMessageOf(err, "シリーズ名対応表を取得できませんでした。")
      );
      if (!silent) setLoadState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const eraOptions = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((entry) => {
      if (entry.era) set.add(entry.era);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ja"));
  }, [entries]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (eraFilter && entry.era !== eraFilter) return false;
      if (!keyword) return true;
      return (
        entry.setCode.toLowerCase().includes(keyword) ||
        entry.seriesName.toLowerCase().includes(keyword)
      );
    });
  }, [entries, eraFilter, search]);

  const handleCreate = async (input: SeriesNameMapInput): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    try {
      await createSeriesNameMapEntry(input);
      setNotice({
        tone: "success",
        text: `「${input.setCode}」を登録しました。`,
      });
      await load(true);
      return true;
    } catch (err) {
      setNotice({
        tone: "error",
        text: errorMessageOf(err, "登録できませんでした。"),
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (
    setCode: string,
    patch: {
      seriesName: string;
      era: string;
      releaseYear: number | null;
      note: string;
    }
  ): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    try {
      await updateSeriesNameMapEntry(setCode, patch);
      setNotice({ tone: "success", text: `「${setCode}」を更新しました。` });
      await load(true);
      return true;
    } catch (err) {
      setNotice({
        tone: "error",
        text: errorMessageOf(err, "更新できませんでした。"),
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (setCode: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    try {
      await deleteSeriesNameMapEntry(setCode);
      setNotice({ tone: "success", text: `「${setCode}」を削除しました。` });
      await load(true);
      return true;
    } catch (err) {
      setNotice({
        tone: "error",
        text: errorMessageOf(err, "削除できませんでした。"),
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const isFiltering = Boolean(search.trim() || eraFilter);

  return (
    <AdminShell
      pageTitle="シリーズ名対応表"
      breadcrumbs={[
        { label: "すべての商品", to: "/products" },
        { label: "ポケカ一括取込（スキャンPDF）", to: "/bulk-import" },
      ]}
      mainClassName="page-fade mx-auto w-full max-w-5xl px-4 py-4 md:px-6"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-[15px] font-semibold text-foreground-950">
            シリーズ名対応表
          </h1>
          <p className="mt-1 max-w-2xl text-[11.5px] leading-relaxed text-foreground-500">
            数量管理の一括取込で使う「セット記号 → シリーズ名」の対応表です。AIの推定が違うときは、ここを直すと以降の取込に反映されます。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="bis-btn bis-btn-secondary bis-btn-sm"
          >
            <i className="ri-refresh-line"></i>
            更新
          </button>
          <Link
            to="/bulk-import/history"
            className="bis-btn bis-btn-secondary bis-btn-sm whitespace-nowrap"
          >
            <i className="ri-history-line"></i>
            取込履歴
          </Link>
        </div>
      </div>

      {notice && (
        <div
          className={`mb-3 flex items-start justify-between gap-2 rounded-md px-3 py-2 text-[11.5px] leading-relaxed ${
            notice.tone === "success"
              ? "bg-primary-50 text-primary-800"
              : "bg-amber-50 text-amber-800"
          }`}
        >
          <p className="min-w-0 break-words">{notice.text}</p>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="メッセージを閉じる"
            className="shrink-0 cursor-pointer text-[13px] leading-none opacity-60 transition-opacity hover:opacity-100"
          >
            <i className="ri-close-line"></i>
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <SeriesNameMapAddForm busy={busy} onCreate={handleCreate} />

        <datalist id="series-name-map-era-options">
          {eraOptions.map((era) => (
            <option key={era} value={era} />
          ))}
        </datalist>

        <div className="ui-card rounded-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-background-200 px-4 py-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div className="relative min-w-0">
                <i className="ri-search-line pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[14px] text-foreground-400"></i>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="セット記号・シリーズ名で検索"
                  aria-label="セット記号・シリーズ名で検索"
                  className="box-border h-8 w-[220px] max-w-full rounded-md border border-background-300 bg-white pl-8 pr-2.5 text-[12px] text-foreground-950 outline-none focus:border-foreground-400"
                />
              </div>
              <select
                value={eraFilter}
                onChange={(event) => setEraFilter(event.target.value)}
                aria-label="時代で絞り込み"
                className="box-border h-8 w-[140px] cursor-pointer rounded-md border border-background-300 bg-white px-2 text-[12px] text-foreground-800 outline-none focus:border-foreground-400"
              >
                <option value="">時代: すべて</option>
                {eraOptions.map((era) => (
                  <option key={era} value={era}>
                    {era}
                  </option>
                ))}
              </select>
              {isFiltering && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setEraFilter("");
                  }}
                  className="bis-btn bis-btn-ghost bis-btn-sm whitespace-nowrap"
                >
                  条件をクリア
                </button>
              )}
            </div>
            <p className="admin-numeric shrink-0 text-[11px] text-foreground-500">
              {isFiltering
                ? `${filtered.length.toLocaleString("ja-JP")} / ${entries.length.toLocaleString("ja-JP")}件`
                : `${entries.length.toLocaleString("ja-JP")}件`}
            </p>
          </div>

          {loadState === "loading" && entries.length === 0 && (
            <div className="flex flex-col gap-2 px-4 py-4">
              {Array.from({ length: 6 }, (_, index) => (
                <div
                  key={index}
                  className="product-skeleton-block h-8 w-full rounded-md"
                ></div>
              ))}
            </div>
          )}

          {loadState === "error" && entries.length === 0 && (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <i className="ri-error-warning-line text-[22px] text-amber-500"></i>
              <p className="text-[13px] font-medium text-foreground-800">
                シリーズ名対応表を取得できませんでした
              </p>
              {loadError && (
                <p className="max-w-lg break-words text-[11.5px] leading-relaxed text-amber-800">
                  {loadError}
                </p>
              )}
              <button
                type="button"
                onClick={() => void load()}
                className="bis-btn bis-btn-primary"
              >
                再試行
              </button>
            </div>
          )}

          {loadState === "success" && entries.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <i className="ri-list-check-2 text-[26px] text-foreground-300"></i>
              <p className="text-[13px] font-medium text-foreground-700">
                対応表はまだ空です
              </p>
              <p className="text-[11.5px] text-foreground-500">
                「追加」からセット記号とシリーズ名を登録すると、ここに一覧表示されます。
              </p>
            </div>
          )}

          {entries.length > 0 && filtered.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <i className="ri-filter-off-line text-[24px] text-foreground-300"></i>
              <p className="text-[12.5px] font-medium text-foreground-700">
                条件に一致する対応がありません
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setEraFilter("");
                }}
                className="bis-btn bis-btn-secondary bis-btn-sm"
              >
                条件をクリア
              </button>
            </div>
          )}

          {filtered.length > 0 && (
            <>
              <div className={HEADER_GRID}>
                <span>セット記号</span>
                <span>シリーズ名</span>
                <span>時代（era）</span>
                <span>発売年</span>
                <span>備考</span>
                <span className="text-right">操作</span>
              </div>
              <div>
                {filtered.map((entry) => (
                  <SeriesNameMapRow
                    key={entry.setCode}
                    entry={entry}
                    busy={busy}
                    onSave={handleSave}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </AdminShell>
  );
}