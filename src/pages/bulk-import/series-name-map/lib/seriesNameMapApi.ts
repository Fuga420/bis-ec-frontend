import {
  createSeriesNameMapEntryViaApi,
  deleteSeriesNameMapEntryViaApi,
  listSeriesNameMapViaApi,
  updateSeriesNameMapEntryViaApi,
} from "@/config/productsApi";

/** 対応表の1行（画面用に正規化した形） */
export interface SeriesNameMapEntry {
  setCode: string;
  seriesName: string;
  era: string;
  releaseYear: number | null;
  note: string;
  createdAt: string;
  updatedAt: string;
}

/** 新規登録・編集で送る値 */
export interface SeriesNameMapInput {
  setCode: string;
  seriesName: string;
  era: string;
  releaseYear: number | null;
  note: string;
}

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
  if (response.status === 409) {
    return new Error(
      extractMessage(data) || "このセット記号はすでに登録されています。"
    );
  }
  const message = extractMessage(data);
  if (message) return new Error(message);
  return new Error(`${fallback} (HTTP ${response.status})`);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNullableString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function asReleaseYear(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeEntry(raw: unknown): SeriesNameMapEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const setCode = asString(record.set_code ?? record.setCode).trim();
  const seriesName = asString(
    record.series_name ?? record.seriesName
  ).trim();
  if (!setCode) return null;
  return {
    setCode,
    seriesName,
    era: asNullableString(record.era).trim(),
    releaseYear: asReleaseYear(record.release_year ?? record.releaseYear),
    note: asNullableString(record.note).trim(),
    createdAt: asString(record.created_at ?? record.createdAt),
    updatedAt: asString(record.updated_at ?? record.updatedAt),
  };
}

/** GET /series-name-map */
export async function fetchSeriesNameMap(): Promise<SeriesNameMapEntry[]> {
  const response = await listSeriesNameMapViaApi();
  const data = await readJson(response);
  if (!response.ok || !data || data.success === false) {
    throw toError(response, data, "シリーズ名対応表を取得できませんでした");
  }
  const rawEntries: unknown[] = Array.isArray(data.entries)
    ? data.entries
    : Array.isArray(data.items)
      ? data.items
      : Array.isArray(data.data)
        ? data.data
        : [];
  const entries = rawEntries
    .map(normalizeEntry)
    .filter((entry): entry is SeriesNameMapEntry => entry !== null);
  return entries.sort((a, b) => a.setCode.localeCompare(b.setCode));
}

/** POST /series-name-map */
export async function createSeriesNameMapEntry(
  input: SeriesNameMapInput
): Promise<void> {
  const payload: Record<string, unknown> = {
    set_code: input.setCode.trim(),
    series_name: input.seriesName.trim(),
  };
  if (input.era.trim()) payload.era = input.era.trim();
  if (input.releaseYear !== null) payload.release_year = input.releaseYear;
  if (input.note.trim()) payload.note = input.note.trim();

  const response = await createSeriesNameMapEntryViaApi(payload);
  const data = await readJson(response);
  if (!response.ok || (data && data.success === false)) {
    throw toError(response, data, "登録できませんでした");
  }
}

/** PATCH /series-name-map/:set_code */
export async function updateSeriesNameMapEntry(
  setCode: string,
  patch: Omit<SeriesNameMapInput, "setCode">
): Promise<void> {
  const payload: Record<string, unknown> = {
    series_name: patch.seriesName.trim(),
    era: patch.era.trim() || null,
    release_year: patch.releaseYear,
    note: patch.note.trim() || null,
  };

  const response = await updateSeriesNameMapEntryViaApi(setCode, payload);
  const data = await readJson(response);
  if (!response.ok || (data && data.success === false)) {
    throw toError(response, data, "更新できませんでした");
  }
}

/** DELETE /series-name-map/:set_code */
export async function deleteSeriesNameMapEntry(
  setCode: string
): Promise<void> {
  const response = await deleteSeriesNameMapEntryViaApi(setCode);
  const data = await readJson(response);
  if (!response.ok || (data && data.success === false)) {
    throw toError(response, data, "削除できませんでした");
  }
}

export function errorMessageOf(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}