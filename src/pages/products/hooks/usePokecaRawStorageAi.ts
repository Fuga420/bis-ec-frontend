import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchPokecaLightStatus,
  runPokecaLight,
  type PokecaLightWorkerState,
} from "@/pages/products/lib/pokecaRawStorageAi";

/** 進捗のポーリング間隔（ライト版はバックグラウンド実行のため控えめにする）。 */
export const POKECA_LIGHT_POLL_INTERVAL_MS = 5000;

/**
 * ライト版バーを閉じたジョブの識別子を保存するキー。
 * 通常版の `ai_batch_run_dismissed_v2` と同じ考え方で、同じジョブでは再表示しない。
 */
export const POKECA_LIGHT_DISMISSED_KEY = "pokeca_light_run_dismissed_v1";
const MAX_DISMISSED_RUNS = 50;

/**
 * ライト版ジョブの識別子候補（同じジョブを指す値をすべて返す）。
 *
 * ステータス取得のタイミングによって `run_id`（jobId）が含まれたり含まれなかったりするため、
 * 1つに絞らず「取得できている識別子すべて」を候補として扱い、
 * 閉じたときは候補を全部保存し、表示判定は候補のいずれかが一致したら閉じたとみなす。
 * （例: 実行中は jobId 無しで `start:...` だけでも、完了後は `job:...` と一致する）
 */
export function buildPokecaLightRunKeys(
  worker: PokecaLightWorkerState | null | undefined
): string[] {
  if (!worker) return [];
  const keys: string[] = [];
  if (worker.jobId) keys.push(`job:${worker.jobId}`);
  if (worker.startedAt) keys.push(`start:${worker.startedAt}`);
  if (worker.finishedAt) keys.push(`finish:${worker.finishedAt}`);
  // 時刻・ジョブIDが一切返らない応答でも閉じた状態を保てるよう、対象商品の組み合わせを保険にする。
  if (keys.length === 0 && worker.productIds.length > 0) {
    keys.push(`ids:${worker.productIds.slice().sort().join("|")}`);
  }
  return keys;
}

/** 代表となる識別子（jobId 優先）。保存・表示の互換用。 */
export function buildPokecaLightRunKey(
  worker: PokecaLightWorkerState | null | undefined
): string | null {
  return buildPokecaLightRunKeys(worker)[0] ?? null;
}

function readDismissedRunKeys(): string[] {
  try {
    const raw = window.localStorage.getItem(POKECA_LIGHT_DISMISSED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

/** 保存済み識別子のいずれかと一致すれば「閉じたジョブ」。 */
function isRunKeyDismissed(runKeys: string[]): boolean {
  if (runKeys.length === 0) return false;
  const stored = readDismissedRunKeys();
  if (stored.length === 0) return false;
  return runKeys.some((key) => stored.includes(key));
}

/** 表示中のジョブの識別子候補をすべて保存する。 */
function persistDismissedRunKeys(runKeys: string[]): void {
  if (runKeys.length === 0) return;
  try {
    const list = readDismissedRunKeys();
    let changed = false;
    for (const key of runKeys) {
      if (!list.includes(key)) {
        list.push(key);
        changed = true;
      }
    }
    if (!changed) return;
    window.localStorage.setItem(
      POKECA_LIGHT_DISMISSED_KEY,
      JSON.stringify(list.slice(-MAX_DISMISSED_RUNS))
    );
  } catch {
    // 保存できなくても処理は継続する
  }
}

export type PokecaLightStartResult = "started" | "already_running" | "failed";

interface UsePokecaLightOptions {
  isTestMode: boolean;
  /** 実行が完了（または失敗で終了）したときに商品一覧を再読み込みする */
  onFinished?: () => void;
  /**
   * 実行中ジョブが無いときにも GET status を追従する間隔（ミリ秒）。
   * 0 または未指定なら追従しない（従来の挙動）。
   * 別画面（/products など）で開始された実行を同じ表示に反映するために使う。
   */
  idleFollowMs?: number;
}

/**
 * ライト版（旧裏ストレージ向け）AI生成の開始と進捗。
 *
 * - 画面を開き直した場合・別デバイスで開いた場合も GET status から進行中ジョブを復元する
 * - worker_state.is_test が現在の画面モードと一致する実行だけを表示する
 * - already_running は「今回の選択が開始された」ことを意味しないため成功表示にしない
 */
export function usePokecaRawStorageAi({
  isTestMode,
  onFinished,
  idleFollowMs = 0,
}: UsePokecaLightOptions) {
  const [worker, setWorker] = useState<PokecaLightWorkerState | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [isHidden, setIsHidden] = useState(false);

  const wasRunningRef = useRef(false);
  const onFinishedRef = useRef(onFinished);
  const modeRef = useRef(isTestMode);
  // 最後に取得成功したワーカー状態。
  // 「×」を押した時点の状態（React state の反映待ちが起きうる）に依存せず識別子を保存するために使う。
  const lastWorkerRef = useRef<PokecaLightWorkerState | null>(null);

  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    modeRef.current = isTestMode;
  }, [isTestMode]);

  const refresh = useCallback(async (): Promise<PokecaLightWorkerState | null> => {
    setIsRefreshing(true);
    try {
      const result = await fetchPokecaLightStatus();
      const state = result.workerState;
      // 現在の画面モードと一致しない実行は表示しない
      if (state && state.isTest !== modeRef.current) {
        setWorker(null);
        return null;
      }
      setWorker(state);
      lastWorkerRef.current = state;
      setErrorMessage("");
      // 閉じたジョブ（識別子候補のいずれかが一致）は再表示しない。
      // 新しいジョブなら識別子が変わるため表示する。
      setIsHidden(isRunKeyDismissed(buildPokecaLightRunKeys(state)));
      return state;
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : "ライト版の進捗を取得できませんでした。"
      );
      return null;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // 画面表示時・モード切替時に進行中ジョブを復元する（別デバイスでも同じ表示になる）
  useEffect(() => {
    setWorker(null);
    lastWorkerRef.current = null;
    setErrorMessage("");
    void refresh();
  }, [isTestMode, refresh]);

  // 実行中だけ定期取得する（タブ復帰時も即座に最新化する）
  const isRunning = worker?.status === "running";
  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = window.setInterval(() => {
      void refresh();
    }, POKECA_LIGHT_POLL_INTERVAL_MS);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isRunning, refresh]);

  // 実行中ジョブが無いときも、指定があれば控えめに追従する。
  // 別画面で開始された実行をこの画面の状態表示・結果確認に反映するため。
  useEffect(() => {
    if (isRunning || idleFollowMs <= 0) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refresh();
    }, idleFollowMs);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isRunning, idleFollowMs, refresh]);

  // 実行中→完了に変わったタイミングで商品一覧を再読み込みし、生成された商品名を反映する
  useEffect(() => {
    const running = worker?.status === "running";
    if (wasRunningRef.current && !running && worker) {
      if (worker.status === "completed" || worker.status === "failed") {
        onFinishedRef.current?.();
      }
    }
    wasRunningRef.current = running;
  }, [worker]);

  const start = useCallback(
    async (productIds: string[]): Promise<PokecaLightStartResult> => {
      if (productIds.length === 0) return "failed";
      setIsStarting(true);
      setErrorMessage("");
      setNoticeMessage("");
      try {
        const result = await runPokecaLight({
          productIds,
          isTest: modeRef.current,
        });
        setIsHidden(false);

        if (result.alreadyRunning) {
          // 既存の実行中ジョブを表示するだけ。今回は何も開始していない。
          setNoticeMessage(
            "既にライト版の処理が実行中です。今回の選択は新たに開始していません。実行中のジョブを表示しています。"
          );
          if (result.workerState) setWorker(result.workerState);
          void refresh();
          return "already_running";
        }

        setNoticeMessage(
          "ライト版の処理を開始しました。画面を閉じても処理は継続します。"
        );
        if (result.workerState) setWorker(result.workerState);
        void refresh();
        return "started";
      } catch (err) {
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : "ライト版の開始に失敗しました。"
        );
        return "failed";
      } finally {
        setIsStarting(false);
      }
    },
    [refresh]
  );

  const dismiss = useCallback(() => {
    // 表示中の run の識別子候補をすべて保存する（取得タイミングで jobId が増えても一致する）。
    const current = worker ?? lastWorkerRef.current;
    persistDismissedRunKeys(buildPokecaLightRunKeys(current));
    setIsHidden(true);
    setNoticeMessage("");
  }, [worker]);

  const clearNotice = useCallback(() => {
    setNoticeMessage("");
  }, []);

  return {
    worker,
    isRunning,
    isStarting,
    isRefreshing,
    errorMessage,
    noticeMessage,
    isHidden,
    start,
    refresh,
    dismiss,
    clearNotice,
  };
}