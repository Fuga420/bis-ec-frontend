import { useEffect, useState } from "react";
import { fetchBulkImportJobs } from "@/pages/bulk-import/lib/bulkImportApi";
import {
  isJobRunning,
  type BulkImportJob,
} from "@/pages/bulk-import/lib/bulkImportJob";

/**
 * サイドバーの「作業状況」に出す、実行中（受付済み・処理中）の一括取込ジョブ。
 *
 * 取得は既存の取込履歴API（GET /bulk-imports）の先頭20件だけを使い、
 * 状態が running のものだけを返す。新しいAPIは作らない。
 * - 実行中がある間は短い間隔、無い間は長い間隔で控えめに取り直す
 * - 非表示のタブでは取得しない（復帰時に再開する）
 * - 取得できなかった場合は null を返し、画面側では行を出さない
 */
const RUNNING_POLL_MS = 15000;
const IDLE_POLL_MS = 60000;
const CACHE_TTL_MS = 10000;
const LIST_LIMIT = 20;

interface CacheEntry {
  at: number;
  promise: Promise<BulkImportJob[]>;
}

let cache: CacheEntry | null = null;

function loadRunningJobs(): Promise<BulkImportJob[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.promise;
  }
  const promise = fetchBulkImportJobs(LIST_LIMIT).then((jobs) =>
    jobs.filter((job) => isJobRunning(job.status))
  );
  const entry: CacheEntry = { at: Date.now(), promise };
  cache = entry;
  promise.catch(() => {
    if (cache === entry) cache = null;
  });
  return promise;
}

/** 実行中の一括取込ジョブ（取得できていない場合は null）。 */
export function useRunningBulkImports(): BulkImportJob[] | null {
  const [jobs, setJobs] = useState<BulkImportJob[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;
    let hasRunning = false;

    const tick = async () => {
      if (cancelled) return;
      if (document.visibilityState === "visible") {
        try {
          const running = await loadRunningJobs();
          if (cancelled) return;
          hasRunning = running.length > 0;
          setJobs(running);
        } catch {
          if (cancelled) return;
          hasRunning = false;
          setJobs(null);
        }
      }
      if (cancelled) return;
      timer = window.setTimeout(
        tick,
        hasRunning ? RUNNING_POLL_MS : IDLE_POLL_MS
      );
    };

    void tick();

    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  return jobs;
}

export default useRunningBulkImports;