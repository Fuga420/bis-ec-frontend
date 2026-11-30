import { Link } from "react-router-dom";
import type { BulkImportJob } from "@/pages/bulk-import/lib/bulkImportJob";

function formatCount(value: number): string {
  return value.toLocaleString("ja-JP");
}

interface SidebarBulkImportStatusRowProps {
  jobs: BulkImportJob[];
  onNavigate?: () => void;
}

/**
 * 作業状況パネルの「一括取込」行。
 *
 * - 実行中が1件だけのときは、進捗率（処理済み / 総数）を行の右側に出す
 * - 複数件のときは従来どおり「実行中 n件」のまま
 * - 総数が0、または processed_count を返さない旧ジョブは「実行中」のみ
 * - 実行中であることが分かるよう、点滅ドットとアクセント色で強調する
 *
 * 表示だけを行い、取得（ポーリング間隔）や遷移先は変更しない。
 */
export default function SidebarBulkImportStatusRow({
  jobs,
  onNavigate,
}: SidebarBulkImportStatusRowProps) {
  if (jobs.length === 0) return null;

  const isSingle = jobs.length === 1;
  const job = isSingle ? jobs[0] : null;

  const total = job ? job.targetCount || job.totalFilesCount || 0 : 0;
  const processed = job ? Math.max(0, job.processedCount) : 0;
  // processed_count を返さない旧ジョブと、総数が0のジョブは割合を出さない。
  const hasProgress = Boolean(job && job.processedCountFromApi && total > 0);
  const percent = hasProgress
    ? Math.min(100, Math.max(0, Math.round((processed / total) * 100)))
    : 0;

  const statusLabel = !isSingle
    ? `${formatCount(jobs.length)}件 実行中`
    : hasProgress
      ? `実行中 ${percent}%`
      : "実行中";

  return (
    <Link
      to="/bulk-import/history"
      onClick={onNavigate}
      title="一括取込の履歴を開く"
      aria-label={
        isSingle ? `一括取込 ${statusLabel}` : `一括取込 ${statusLabel}`
      }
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
  );
}