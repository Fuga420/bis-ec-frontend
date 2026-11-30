import { useEffect, useState } from "react";
import { fetchBulkImportJobs } from "@/pages/bulk-import/lib/bulkImportApi";
import {
  isJobRunning,
  type BulkImportJob,
} from "@/pages/bulk-import/lib/bulkImportJob";

/**
 * サイドバーとホームの「作業状況」に出す、一括取込ジョブの状態。
 *
 * 取得は既存の取込履歴API（GET /bulk-imports）の先頭20件だけを使い、新しいAPIは作らない。
 * - 実行中がある間は短い間隔、無い間は長い間隔で控えめに取り直す
 * - 非表示のタブでは取得しない（復帰時に再開する）
 * - 取得できなかった場合は null を返し、画面側では件数を出さない
 * サイドバー（実行中のみ）とホーム（確認待ち・実行中・直近）で同じ取得・同じ間隔を共有する。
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

/** 直近の取込ジョブ（取得できていない場合は null）。 */
function loadJobs(): Promise<BulkImportJob[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.promise;
  }
  const promise = fetchBulkImportJobs(LIST_LIMIT);
  const entry: CacheEntry = { at: Date.now(), promise };
  cache = entry;
  promise.catch(() => {
    if (cache === entry) cache = null;
  });
  return promise;
}

export type BulkImportListState = "loading" | "success" | "error";

interface BulkImportJobsResult {
  jobs: BulkImportJob[] | null;
  state: BulkImportListState;
}

/** 取込ジョブ一覧（先頭20件）を、実行中の有無に応じた間隔で取り直す。 */
function useBulkImportJobs(): BulkImportJobsResult {
  const [jobs, setJobs] = useState<BulkImportJob[] | null>(null);
  const [state, setState] = useState<BulkImportListState>("loading");

  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;
    let hasRunning = false;

    const tick = async () => {
      if (cancelled) return;
      if (document.visibilityState === "visible") {
        try {
          const list = await loadJobs();
          if (cancelled) return;
          hasRunning = list.some((job) => isJobRunning(job.status));
          setJobs(list);
          setState("success");
        } catch {
          if (cancelled) return;
          hasRunning = false;
          setJobs(null);
          setState("error");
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

  return { jobs, state };
}

/** 実行中の一括取込ジョブ（取得できていない場合は null）。 */
export function useRunningBulkImports(): BulkImportJob[] | null {
  const { jobs } = useBulkImportJobs();
  return jobs ? jobs.filter((job) => isJobRunning(job.status)) : null;
}

export interface BulkImportWorkStatus {
  state: BulkImportListState;
  /** 確認待ち（新しい順）。スタッフの操作待ちで止まっているジョブ。 */
  awaiting: BulkImportJob[];
  /** 実行中（受付済み・処理中、新しい順）。 */
  running: BulkImportJob[];
  /** 直近のジョブ（無い場合は null）。 */
  latest: BulkImportJob | null;
}

function jobTime(job: BulkImportJob): number {
  const raw = job.createdAt || job.startedAt || job.finishedAt;
  const time = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(time) ? time : 0;
}

/**
 * ホームの「作業状況」用。確認待ちと実行中を優先順位どおりに返す。
 * 取得（データ・更新間隔）はサイドバーの実行中表示と同じものを使う。
 */
export function useBulkImportWorkStatus(): BulkImportWorkStatus {
  const { jobs, state } = useBulkImportJobs();
  if (!jobs) {
    return { state, awaiting: [], running: [], latest: null };
  }
  const sorted = [...jobs].sort((a, b) => jobTime(b) - jobTime(a));
  return {
    state,
    awaiting: sorted.filter((job) => job.status === "awaiting_confirmation"),
    running: sorted.filter((job) => isJobRunning(job.status)),
    latest: sorted[0] ?? null,
  };
}

export default useRunningBulkImports;