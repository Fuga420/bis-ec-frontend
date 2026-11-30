import { Link } from "react-router-dom";
import type { BulkImportJob } from "@/pages/bulk-import/lib/bulkImportJob";

const HISTORY_PATH = "/bulk-import/history";

function formatCount(value: number): string {
  return value.toLocaleString("ja-JP");
}

function jobDetailPath(job: BulkImportJob): string {
  return `/bulk-import/${encodeURIComponent(job.jobId)}`;
}

/** 確認待ち（要確認）の行。履歴の「要確認」バッジと同系のアンバーで目立たせる。 */
function AwaitingRow({
  jobs,
  onNavigate,
}: {
  jobs: BulkImportJob[];
  onNavigate?: () => void;
}) {
  const count = jobs.length;
  const single = count === 1 ? jobs[0] : null;
  const to = single ? jobDetailPath(single) : HISTORY_PATH;

  return (
    <Link
      to={to}
      onClick={onNavigate}
      title={
        single ? "取込の確認画面を開く" : "確認待ちの取込履歴を開く"
      }
      aria-label={`一括取込 要確認 ${formatCount(count)}件`}
      className="-mx-1 flex min-w-0 cursor-pointer items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-1 py-1.5 text-[13px] transition-colors hover:bg-amber-100/80"
    >
      <i
        aria-hidden="true"
        className="ri-alert-line flex h-4 w-4 shrink-0 items-center justify-center text-[14px] text-amber-700"
      ></i>
      <span className="min-w-0 flex-1 truncate font-semibold text-amber-900">
        一括取込
      </span>
      <span className="shrink-0 whitespace-nowrap rounded border border-amber-400 bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium leading-none text-amber-900">
        要確認 {formatCount(count)}件
      </span>
    </Link>
  );
}

interface SidebarBulkImportStatusRowProps {
  /** 確認待ち（awaiting_confirmation）のジョブ。上に表示する。 */
  awaiting?: BulkImportJob[];
  /** 実行中のジョブ。下に表示する。 */
  jobs: BulkImportJob[];
  onNavigate?: () => void;
}

/**
 * 作業状況パネルの「一括取込」行。
 *
 * - 確認待ち（要確認）があれば最優先で上に出す。無ければ行ごと消える
 * - 実行中は下に出す（従来どおり）
 *   - 1件だけのときは、進捗率（処理済み / 総数）を行の右側に出す
 *   - 複数件のときは「実行中 n件」のまま
 *   - 総数が0、または processed_count を返さない旧ジョブは「実行中」のみ
 *   - 実行中であることが分かるよう、点滅ドットとアクセント色で強調する
 *
 * 表示だけを行い、取得（ポーリング間隔）は変更しない。
 */
export default function SidebarBulkImportStatusRow({
  awaiting = [],
  jobs,
  onNavigate,
}: SidebarBulkImportStatusRowProps) {
  const running = jobs;

  if (awaiting.length === 0 && running.length === 0) return null;

  const isSingle = running.length === 1;
  const job = isSingle ? running[0] : null;

  const total = job ? job.targetCount || job.totalFilesCount || 0 : 0;
  const processed = job ? Math.max(0, job.processedCount) : 0;
  // processed_count を返さない旧ジョブと、総数が0のジョブは割合を出さない。
  const hasProgress = Boolean(job && job.processedCountFromApi && total > 0);
  const percent = hasProgress
    ? Math.min(100, Math.max(0, Math.round((processed / total) * 100)))
    : 0;

  const statusLabel = !isSingle
    ? `${formatCount(running.length)}件 実行中`
    : hasProgress
      ? `実行中 ${percent}%`
      : "実行中";

  return (
    <>
      {awaiting.length > 0 && (
        <AwaitingRow jobs={awaiting} onNavigate={onNavigate} />
      )}

      {running.length > 0 && (
        <Link
          to={HISTORY_PATH}
          onClick={onNavigate}
          title="一括取込の履歴を開く"
          aria-label={`一括取込 ${statusLabel}`}
          className="-mx-1 flex cursor-pointer flex-col gap-1 rounded-md bg-amber-50 px-1 py-1.5 text-[13px] transition-colors hover:bg-amber-100/80"
        >
          <span className="flex min-w-0 items-center gap-2">
            {/* 実行中だけ点滅するドット */}
            <span
              aria-hidden="true"
              className="relative flex h-2 w-2 shrink-0 items-center justify-center"
            >
              <span className="absolute inline-flex h-2 w-2 rounded-full bg-amber-400 opacity-70 motion-safe:animate-ping"></span>
              <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500"></span>
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold text-amber-900">
              一括取込
            </span>
            <span className="shrink-0 whitespace-nowrap tabular-nums text-[12px] font-semibold text-amber-800">
              {statusLabel}
            </span>
          </span>
          {isSingle && hasProgress && (
            <span className="flex min-w-0 items-center gap-2 pl-4">
              <span className="h-[3px] min-w-0 flex-1 overflow-hidden rounded-full bg-amber-200">
                <span
                  className="block h-full rounded-full bg-amber-500 motion-safe:transition-[width] motion-safe:duration-500"
                  style={{ width: `${percent}%` }}
                ></span>
              </span>
              <span className="shrink-0 whitespace-nowrap tabular-nums text-[10px] leading-none text-amber-700">
                {formatCount(processed)} / {formatCount(total)}
              </span>
            </span>
          )}
        </Link>
      )}
    </>
  );
}