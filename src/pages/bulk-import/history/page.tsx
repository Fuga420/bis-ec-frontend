import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "@/components/feature/AdminShell";
import { fetchBulkImportJobs } from "../lib/bulkImportApi";
import {
  BULK_IMPORT_KIND_LABELS,
  BULK_IMPORT_STATUS_LABELS,
  isJobRunning,
  type BulkImportJob,
  type BulkImportJobStatus,
} from "../lib/bulkImportJob";
import { formatJstDateTime } from "@/pages/products/lib/aiBatch";

const STATUS_TONES: Record<BulkImportJobStatus, string> = {
  queued: "tone-ai",
  processing: "tone-ai",
  awaiting_confirmation: "tone-warning",
  completed: "tone-success",
  partially_failed: "tone-warning",
  failed: "tone-warning",
  cancelled: "tone-neutral",
  unknown: "tone-neutral",
};

type LoadState = "loading" | "success" | "error";

export default function BulkImportHistoryPage() {
  const [jobs, setJobs] = useState<BulkImportJob[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoadState("loading");
    try {
      const list = await fetchBulkImportJobs();
      setJobs(list);
      setErrorMessage("");
      setLoadState("success");
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : "取込履歴を取得できませんでした。"
      );
      if (!silent) setLoadState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // 実行中のジョブがある間だけ、控えめに一覧を更新する。
  const hasRunning = jobs.some((job) => isJobRunning(job.status));
  useEffect(() => {
    if (!hasRunning) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void load(true);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [hasRunning, load]);

  return (
    <AdminShell
      pageTitle="取込履歴"
      breadcrumbs={[
        { label: "すべての商品", to: "/products" },
        { label: "ポケカ一括取込（スキャンPDF）", to: "/bulk-import" },
      ]}
      mainClassName="page-fade mx-auto w-full max-w-5xl px-4 py-4 md:px-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[15px] font-semibold text-foreground-950">
          Driveフォルダ取込の履歴
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/bulk-import/series-name-map"
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-background-300 bg-white px-3 py-1.5 text-[12px] font-medium text-foreground-700 transition-colors hover:bg-background-100 hover:text-foreground-950"
          >
            <i className="ri-list-check-2 text-[14px]"></i>
            シリーズ名対応表
          </Link>
          <button
            type="button"
            onClick={() => void load()}
            className="bis-btn bis-btn-secondary bis-btn-sm"
          >
            <i className="ri-refresh-line"></i>
            更新
          </button>
          <Link to="/bulk-import" className="bis-btn bis-btn-primary bis-btn-sm">
            <i className="ri-add-line"></i>
            新規取込
          </Link>
        </div>
      </div>

      <div className="ui-card rounded-lg">
        <div className="hidden items-center gap-3 border-b border-background-200 px-4 py-2 text-[11px] text-foreground-500 lg:flex">
          <span className="w-[150px] shrink-0">日時</span>
          <span className="w-[92px] shrink-0">種別</span>
          <span className="w-[136px] shrink-0">状態</span>
          <span className="min-w-0 flex-1">件数</span>
          <span className="w-[76px] shrink-0 text-right">操作</span>
        </div>

        {loadState === "loading" && jobs.length === 0 && (
          <div className="flex flex-col gap-2 px-4 py-4">
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={index}
                className="product-skeleton-block h-10 w-full rounded-md"
              ></div>
            ))}
          </div>
        )}

        {loadState === "error" && jobs.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <i className="ri-error-warning-line text-[22px] text-amber-500"></i>
            <p className="text-[13px] font-medium text-foreground-800">
              取込履歴を取得できませんでした
            </p>
            {errorMessage && (
              <p className="max-w-lg break-words text-[11.5px] leading-relaxed text-amber-800">
                {errorMessage}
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

        {loadState === "success" && jobs.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <i className="ri-inbox-line text-[26px] text-foreground-300"></i>
            <p className="text-[13px] font-medium text-foreground-700">
              取込履歴はまだありません
            </p>
            <p className="text-[11.5px] text-foreground-500">
              「新規取込」からDriveフォルダのPDFを取り込むと、ここに履歴が表示されます。
            </p>
          </div>
        )}

        {jobs.length > 0 && (
          <ul>
            {jobs.map((job) => (
              <li
                key={job.jobId}
                className="border-b border-background-200/70 last:border-b-0"
              >
                <Link
                  to={`/bulk-import/${encodeURIComponent(job.jobId)}`}
                  className="flex flex-col gap-1.5 px-4 py-2.5 transition-colors hover:bg-background-50 lg:flex-row lg:items-center lg:gap-3"
                >
                  <span className="admin-numeric w-[150px] shrink-0 whitespace-nowrap text-[11.5px] text-foreground-600">
                    {job.createdAt
                      ? formatJstDateTime(job.createdAt, { withSuffix: false })
                      : "日時なし"}
                  </span>
                  <span className="w-[92px] shrink-0 whitespace-nowrap text-[11.5px] text-foreground-600">
                    {BULK_IMPORT_KIND_LABELS[job.importKind]}
                  </span>
                  <span className="w-[136px] shrink-0">
                    <span className="flex flex-wrap items-center gap-1">
                      {job.status === "awaiting_confirmation" && (
                        <span className="st-badge bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-400">
                          <i className="ri-alert-line text-[12px]"></i>
                          要確認
                        </span>
                      )}
                      <span className={`st-badge ${STATUS_TONES[job.status]}`}>
                        {BULK_IMPORT_STATUS_LABELS[job.status]}
                      </span>
                    </span>
                  </span>
                  <span className="admin-numeric min-w-0 flex-1 truncate text-[11.5px] text-foreground-700">
                    取込 {job.importedCount.toLocaleString("ja-JP")} / 対象{" "}
                    {job.targetCount.toLocaleString("ja-JP")}
                    {job.failedCount > 0 && (
                      <span className="ml-2 text-amber-700">
                        失敗 {job.failedCount}
                      </span>
                    )}
                    {job.skippedCount > 0 && (
                      <span className="ml-2 text-foreground-400">
                        スキップ {job.skippedCount}
                      </span>
                    )}
                  </span>
                  <span
                    className={`flex w-[76px] shrink-0 items-center justify-end gap-1 text-[11.5px] ${
                      job.status === "awaiting_confirmation"
                        ? "font-semibold text-amber-800"
                        : "text-foreground-500"
                    }`}
                  >
                    {job.status === "awaiting_confirmation" ? "確認する" : "詳細"}
                    <i className="ri-arrow-right-s-line text-[13px]"></i>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminShell>
  );
}