import { useCallback, useEffect, useRef, useState } from "react";
import { fetchBulkImportJob } from "../lib/bulkImportApi";
import {
  isJobRunning,
  type BulkImportJob,
} from "../lib/bulkImportJob";

/** 進捗取得の間隔（AIバッチの履歴と揃えた控えめな間隔）。 */
export const BULK_IMPORT_POLL_INTERVAL_MS = 5000;

type LoadState = "loading" | "success" | "error";

/**
 * 一括取込ジョブの詳細取得と進捗追従。
 * 実行中（受付済み・処理中）のときだけポーリングし、確認待ち・完了では停止する。
 */
export function useBulkImportJob(jobId: string | undefined) {
  const [job, setJob] = useState<BulkImportJob | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState("");

  const jobIdRef = useRef(jobId);
  useEffect(() => {
    jobIdRef.current = jobId;
  }, [jobId]);

  const refresh = useCallback(async (silent = false) => {
    const id = (jobIdRef.current ?? "").trim();
    if (!id) {
      setLoadState("error");
      setErrorMessage("取込ジョブが指定されていません。");
      return;
    }
    if (!silent) setLoadState("loading");
    try {
      const next = await fetchBulkImportJob(id);
      setJob(next);
      setErrorMessage("");
      setLoadState("success");
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "取込ジョブの詳細を取得できませんでした。";
      setErrorMessage(message);
      if (!silent) setLoadState("error");
    }
  }, []);

  useEffect(() => {
    setJob(null);
    setErrorMessage("");
    void refresh();
  }, [jobId, refresh]);

  const running = job ? isJobRunning(job.status) : false;
  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refresh(true);
    }, BULK_IMPORT_POLL_INTERVAL_MS);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void refresh(true);
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [running, refresh]);

  return { job, loadState, errorMessage, refresh, setJob };
}