import {
  confirmBulkImportViaApi,
  createBulkImportViaApi,
  getBulkImportViaApi,
  listBulkImportsViaApi,
  precheckBulkImportViaApi,
} from "@/config/productsApi";
import {
  normalizeBulkImportJob,
  normalizeBulkImportJobList,
  normalizePrecheck,
  type BulkImportJob,
  type BulkImportPrecheckResult,
} from "./bulkImportJob";

async function readJson(
  response: Response
): Promise<Record<string, unknown> | null> {
  try {
    const text = await response.text();
    if (!text) return null;
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function extractMessage(data: Record<string, unknown> | null): string {
  if (!data) return "";
  const meta = data.meta;
  if (meta && typeof meta === "object") {
    const record = meta as Record<string, unknown>;
    const message = record.message ?? record.detail;
    if (typeof message === "string" && message.trim()) return message.trim();
  }
  for (const key of ["message", "error", "error_message", "detail"]) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function toError(
  response: Response,
  data: Record<string, unknown> | null,
  fallback: string
): Error {
  if (response.status === 401) {
    return new Error(
      "管理パスワードの確認が必要です。ロック画面から再入力してください。"
    );
  }
  const message = extractMessage(data);
  if (message) return new Error(message);
  return new Error(`${fallback} (HTTP ${response.status})`);
}

function isFailedResponse(
  response: Response,
  data: Record<string, unknown> | null
): boolean {
  if (!response.ok) return true;
  return data?.success === false;
}

/** POST /bulk-imports/precheck */
export async function runBulkImportPrecheck(payload: Record<string, unknown>): Promise<BulkImportPrecheckResult> {
  const response = await precheckBulkImportViaApi(payload);
  const data = await readJson(response);
  if (isFailedResponse(response, data) || !data) {
    throw toError(response, data, "フォルダの事前チェックに失敗しました");
  }
  return normalizePrecheck(data);
}

/** POST /bulk-imports */
export async function startBulkImport(
  payload: Record<string, unknown>
): Promise<BulkImportJob> {
  const response = await createBulkImportViaApi(payload);
  const data = await readJson(response);
  if (isFailedResponse(response, data) || !data) {
    throw toError(response, data, "一括取込を開始できませんでした");
  }
  const job = normalizeBulkImportJob(data);
  if (!job.jobId) {
    throw new Error("取込ジョブの受付IDを取得できませんでした。");
  }
  return job;
}

/** GET /bulk-imports */
export async function fetchBulkImportJobs(
  limit = 100
): Promise<BulkImportJob[]> {
  const response = await listBulkImportsViaApi(limit);
  const data = await readJson(response);
  if (isFailedResponse(response, data) || !data) {
    throw toError(response, data, "取込履歴を取得できませんでした");
  }
  return normalizeBulkImportJobList(data);
}

/** GET /bulk-imports/:jobId */
export async function fetchBulkImportJob(jobId: string): Promise<BulkImportJob> {
  const response = await getBulkImportViaApi(jobId);
  const data = await readJson(response);
  if (isFailedResponse(response, data) || !data) {
    throw toError(response, data, "取込ジョブの詳細を取得できませんでした");
  }
  const job = normalizeBulkImportJob(data, jobId);
  return job;
}

/** POST /bulk-imports/:jobId/confirm */
export async function confirmBulkImportClusters(
  jobId: string,
  clusters: Record<string, unknown>[]
): Promise<BulkImportJob> {
  const response = await confirmBulkImportViaApi(jobId, { clusters });
  const data = await readJson(response);
  if (isFailedResponse(response, data) || !data) {
    throw toError(response, data, "数量管理の確定に失敗しました");
  }
  return normalizeBulkImportJob(data, jobId);
}