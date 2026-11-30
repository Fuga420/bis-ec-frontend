import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminShell from "@/components/feature/AdminShell";
import { useBulkImportJob } from "../hooks/useBulkImportJob";
import { BULK_IMPORT_STATUS_LABELS } from "../lib/bulkImportJob";
import { scrollToSection } from "../lib/scrollToSection";
import BulkImportNextActionBanner from "../components/BulkImportNextActionBanner";
import JobProgressPanel from "../components/JobProgressPanel";
import ClusterConfirmationPanel from "../components/ClusterConfirmationPanel";
import ClusterResultPanel from "../components/ClusterResultPanel";

export default function BulkImportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { job, loadState, errorMessage, refresh, setJob } = useBulkImportJob(id);

  const [isConfirmationOpen, setIsConfirmationOpen] = useState(false);

  // 確認待ちのジョブは、開いた時点でクラスタ確認を表示する（1ジョブにつき1回）。
  useEffect(() => {
    if (!job) return;
    if (job.status === "awaiting_confirmation") setIsConfirmationOpen(true);
  }, [job?.jobId, job?.status]);

  const hasClusters = Boolean(job && job.clusters.length > 0);
  const canConfirm = job?.status === "awaiting_confirmation" && hasClusters;
  const isFinished =
    job?.status === "completed" || job?.status === "partially_failed";

  // バナーの導線：確認パネルを開いてから、その位置まで移動する。
  // スクロールは描画後に行うため、少しだけ待ってから実行する。
  const handleReviewClusters = () => {
    setIsConfirmationOpen(true);
    window.setTimeout(() => scrollToSection("bulk-import-cluster-section"), 60);
  };
  const handleShowCreatedProducts = () => {
    scrollToSection("bulk-import-cluster-section");
  };
  const handleShowFailedItems = () => {
    scrollToSection("bulk-import-item-list");
  };

  return (
    <AdminShell
      pageTitle="取込ジョブ"
      breadcrumbs={[
        { label: "すべての商品", to: "/products" },
        { label: "ポケカ一括取込（スキャンPDF）", to: "/bulk-import" },
        { label: "取込履歴", to: "/bulk-import/history" },
      ]}
      mainClassName="page-fade mx-auto w-full max-w-5xl px-4 py-4 md:px-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to="/bulk-import/history"
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-background-300 bg-white px-3 py-1.5 text-[12px] font-medium text-foreground-700 transition-colors hover:bg-background-100 hover:text-foreground-950"
          >
            <i className="ri-arrow-left-line text-[14px]"></i>
            履歴
          </Link>
          <Link
            to="/bulk-import"
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-background-300 bg-white px-3 py-1.5 text-[12px] font-medium text-foreground-700 transition-colors hover:bg-background-100 hover:text-foreground-950"
          >
            新規取込
          </Link>
        </div>
        <div className="flex items-center gap-2">
          {job && (
            <p className="text-[11.5px] text-foreground-500">
              {BULK_IMPORT_STATUS_LABELS[job.status]}
            </p>
          )}
          <button
            type="button"
            onClick={() => void refresh()}
            className="bis-btn bis-btn-secondary bis-btn-sm"
          >
            <i className="ri-refresh-line"></i>
            更新
          </button>
        </div>
      </div>

      {loadState === "loading" && !job && (
        <div className="ui-card flex items-center justify-center gap-2 rounded-lg px-6 py-14 text-[12px] text-foreground-500">
          <i className="ri-loader-4-line flex h-4 w-4 animate-spin items-center justify-center text-[15px]"></i>
          ジョブを読み込んでいます
        </div>
      )}

      {loadState === "error" && !job && (
        <div className="ui-card flex flex-col items-center gap-3 rounded-lg px-6 py-12 text-center">
          <i className="ri-error-warning-line text-[22px] text-amber-500"></i>
          <p className="text-[13px] font-medium text-foreground-800">
            ジョブを取得できませんでした
          </p>
          {errorMessage && (
            <p className="max-w-lg break-words text-[11.5px] leading-relaxed text-amber-800">
              {errorMessage}
            </p>
          )}
          <button
            type="button"
            onClick={() => void refresh()}
            className="bis-btn bis-btn-primary"
          >
            再試行
          </button>
        </div>
      )}

      {job && (
        <div className="flex flex-col gap-3">
          {errorMessage && (
            <p className="break-words rounded-md bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-800">
              {errorMessage}
            </p>
          )}

          <BulkImportNextActionBanner
            job={job}
            onReviewClusters={handleReviewClusters}
            onShowCreatedProducts={handleShowCreatedProducts}
            onShowFailedItems={handleShowFailedItems}
          />

          <JobProgressPanel job={job} />

          {job.importKind === "quantity" && (
            <div
              id="bulk-import-cluster-section"
              className="flex scroll-mt-24 flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-[13px] font-semibold text-foreground-950">
                    {canConfirm ? "仕分け結果の確認" : "仕分け結果"}
                  </h2>
                  {job.status === "awaiting_confirmation" && (
                    <span className="st-badge tone-warning">確認待ち</span>
                  )}
                  {isFinished && hasClusters && (
                    <span className="st-badge tone-success">確定済み</span>
                  )}
                </div>
                {canConfirm && (
                  <button
                    type="button"
                    onClick={() => setIsConfirmationOpen((prev) => !prev)}
                    className="bis-btn bis-btn-secondary bis-btn-sm"
                  >
                    {isConfirmationOpen ? "閉じる" : "確認パネルを開く"}
                  </button>
                )}
              </div>

              {canConfirm ? (
                isConfirmationOpen ? (
                  <ClusterConfirmationPanel
                    job={job}
                    onConfirmed={(next) => {
                      setJob(next);
                      void refresh(true);
                    }}
                  />
                ) : (
                  <div className="ui-card flex flex-col items-center gap-2.5 rounded-lg px-4 py-10 text-center">
                    <p className="text-[12px] text-foreground-600">
                      登録するグループの内容（名前・価格・シリーズ名など）を確認できます。
                    </p>
                    <button
                      type="button"
                      onClick={handleReviewClusters}
                      className="bis-btn bis-btn-primary bis-btn-sm"
                    >
                      <i className="ri-list-check-2"></i>
                      仕分け結果を確認する
                    </button>
                  </div>
                )
              ) : hasClusters ? (
                <ClusterResultPanel job={job} />
              ) : (
                <div className="ui-card rounded-lg px-4 py-10 text-center text-[12px] text-foreground-500">
                  {isFinished || job.status === "failed"
                    ? "このジョブではクラスタが作成されませんでした。"
                    : "クラスタがまだ作成されていません。処理の完了後に確認できます。"}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}