import { Link } from "react-router-dom";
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

type ItemTone = "success" | "warning" | "muted" | "pending";

function normalizeItemStatus(status: string): { label: string; tone: ItemTone } {
  const key = status.trim().toLowerCase();
  if (/success|imported|completed|done|created/.test(key)) {
    return { label: "取込済み", tone: "success" };
  }
  if (/fail|error/.test(key)) return { label: "失敗", tone: "warning" };
  if (/skip|exclude|duplicate|already/.test(key)) {
    return { label: "スキップ", tone: "muted" };
  }
  if (/hold|pending|保留/.test(key)) return { label: "保留", tone: "muted" };
  if (/process|running|analyzing/.test(key)) {
    return { label: "処理中", tone: "pending" };
  }
  if (!key) return { label: "—", tone: "muted" };
  return { label: status, tone: "muted" };
}

const ITEM_TONE_CLASSES: Record<ItemTone, string> = {
  success: "text-primary-700",
  warning: "text-amber-700",
  muted: "text-foreground-500",
  pending: "text-foreground-400",
};

interface CountCardProps {
  label: string;
  value: number;
  valueClass: string;
  /** 実行中でまだ集計されていない項目（グレーアウト＋補足ラベル）。 */
  pending?: boolean;
}

function CountCard({ label, value, valueClass, pending = false }: CountCardProps) {
  return (
    <div
      className={`rounded-md px-3 py-2 ${
        pending ? "bg-background-100/70" : "bg-background-100"
      }`}
    >
      <p
        className={`text-[11px] leading-none ${
          pending ? "text-foreground-400" : "text-foreground-500"
        }`}
      >
        {label}
      </p>
      <p
        className={`admin-numeric mt-1.5 text-[16px] font-semibold leading-none ${
          pending ? "text-foreground-400" : valueClass
        }`}
      >
        {value.toLocaleString("ja-JP")}
      </p>
      {pending && (
        <p className="mt-1 text-[10px] leading-tight text-foreground-400">
          確定後に集計されます
        </p>
      )}
    </div>
  );
}

/** ジョブの進捗（件数・バー）とアイテム一覧。 */
export default function JobProgressPanel({ job }: { job: BulkImportJob }) {
  // バックエンドが processed_count を返す場合は「処理済み / 総数」で進捗を出す。
  // 返らない場合は、一点ものジョブ向けに従来の内訳（取込済み＋スキップ＋失敗）から算出する。
  const byStatusTotal =
    job.importedCount + job.skippedCount + job.failedCount;
  const total = job.processedCountFromApi
    ? job.targetCount || job.totalFilesCount || job.processedCount
    : Math.max(job.targetCount, byStatusTotal);
  const percent =
    total > 0 ? Math.min(100, Math.round((job.processedCount / total) * 100)) : 0;

  // 実行中（受付済み・処理中）は、内訳の3件数がまだ動かないため
  // 実際に進んでいる processed_count を先頭カードで示す。
  const running = isJobRunning(job.status);

  return (
    <div className="flex flex-col gap-3">
      <div className="ui-card rounded-lg p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-[22px] items-center rounded border border-background-300 px-1.5 text-[11px] font-medium leading-none text-foreground-600">
            {BULK_IMPORT_KIND_LABELS[job.importKind]}
          </span>
          <span className={`st-badge ${STATUS_TONES[job.status]}`}>
            {BULK_IMPORT_STATUS_LABELS[job.status]}
          </span>
          {job.createdAt && (
            <span className="admin-numeric whitespace-nowrap text-[11.5px] text-foreground-500">
              {formatJstDateTime(job.createdAt, { withSuffix: false })}
            </span>
          )}
          {job.storageLocationPrefix && (
            <span className="truncate text-[11.5px] text-foreground-500">
              {job.storageLocationPrefix}
            </span>
          )}
        </div>

        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="admin-numeric text-[12px] font-medium text-foreground-800">
              {job.processedCountFromApi && (
                <span className="mr-1.5 text-[11px] font-normal text-foreground-500">
                  処理済み
                </span>
              )}
              {job.processedCount.toLocaleString("ja-JP")} / {total.toLocaleString("ja-JP")}
              <span className="ml-1 text-[11px] font-normal text-foreground-400">
                {job.processedCountFromApi ? "件" : "件処理"}
              </span>
            </p>
            <p className="admin-numeric text-[11px] text-foreground-500">{percent}%</p>
          </div>
          <div
            className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-background-200"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="取込の進捗"
          >
            <div
              className="h-full rounded-full bg-primary-500 transition-[width] duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        <div
          className={`mt-3 grid gap-2 ${
            running ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"
          }`}
        >
          {running && (
            <CountCard
              label="処理済み"
              value={job.processedCount}
              valueClass="text-primary-700"
            />
          )}
          <CountCard
            label="取込済み"
            value={job.importedCount}
            valueClass="text-primary-700"
            pending={running}
          />
          <CountCard
            label="スキップ"
            value={job.skippedCount}
            valueClass="text-foreground-950"
            pending={running}
          />
          <CountCard
            label="失敗"
            value={job.failedCount}
            valueClass={job.failedCount > 0 ? "text-amber-700" : "text-foreground-950"}
            pending={running}
          />
        </div>
      </div>

      <div className="ui-card rounded-lg">
        <div className="flex items-center justify-between gap-2 border-b border-background-200 px-4 py-2.5">
          <p className="text-[12px] font-medium text-foreground-700">アイテム一覧</p>
          <p className="admin-numeric text-[11px] leading-none text-foreground-400">
            {job.items.length}件
          </p>
        </div>
        {job.items.length === 0 ? (
          <p className="px-4 py-8 text-center text-[12px] text-foreground-500">
            {job.status === "completed" || job.status === "partially_failed"
              ? "表示できる明細が返されていません。"
              : "アイテムの明細はまだありません。"}
          </p>
        ) : (
          <div className="max-h-[460px] overflow-y-auto overscroll-contain">
            {job.items.map((item, index) => {
              const status = normalizeItemStatus(item.status);
              return (
                <div
                  key={item.itemId || `${item.fileName}-${index}`}
                  className="flex items-start gap-3 border-b border-background-200/70 px-4 py-2.5 last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate font-mono text-[12px] text-foreground-800"
                      title={item.fileName}
                    >
                      {item.fileName || "（ファイル名なし）"}
                    </p>
                    {item.reason && (
                      <p className="mt-0.5 line-clamp-2 break-words text-[11px] leading-relaxed text-amber-800">
                        {item.reason}
                      </p>
                    )}
                    {item.productId && (
                      <Link
                        to={`/products/${encodeURIComponent(item.productId)}`}
                        className="mt-1 inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-[11px] font-medium text-primary-700 hover:underline"
                      >
                        <i className="ri-external-link-line text-[12px]"></i>
                        商品 {item.productId}
                      </Link>
                    )}
                  </div>
                  <span
                    className={`shrink-0 whitespace-nowrap pt-0.5 text-[11px] font-medium leading-none ${
                      ITEM_TONE_CLASSES[status.tone]
                    }`}
                  >
                    {status.tone === "pending" && (
                      <i className="ri-loader-4-line mr-1 inline-flex h-3 w-3 animate-spin items-center justify-center text-[12px]"></i>
                    )}
                    {status.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}