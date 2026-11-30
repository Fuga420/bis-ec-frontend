import { GOOGLE_SHEETS_WEBHOOK_URL } from "./googleSheets";
import { getBackendWriteAuthHeaders } from "@/lib/supabaseClient";
import {
  getAdminReadHeaders,
  notifyAdminUnauthorized,
} from "@/lib/adminAuth";

/**
 * Cloud Run 管理API向けの認証ヘッダー。
 * - Readdy Backend の接続資格情報・セッションJWT（apikey / Authorization）
 * - 管理画面の共有パスワード（X-Admin-Password。localStorage の bis.admin.lock.v1）
 * の両方をマージして返す。AIバッチ系は管理パスワードが無いと 401 になるため必須。
 */
async function getCloudRunAuthHeaders(): Promise<Record<string, string>> {
  const backendHeaders = await getBackendWriteAuthHeaders();
  return { ...backendHeaders, ...getAdminReadHeaders() };
}

/**
 * 商品マスターAPI（Cloud Run + Supabase）のエンドポイント。
 * - 一覧・検索・詳細のGET読取はこちらを優先利用する（ログイン不要・ブラウザへの秘密鍵埋め込みなし）。
 * - Phase 2 Unit 1: Square連携を伴わない下書き商品の新規登録（POST /products）および
 *   下書き商品の編集（POST /products/:productId/update）は Cloud Run + Supabase を書込正本とする。
 * - Phase 2 Unit 2: 複数画像からの商品取込（POST /products/import）および
 *   商品画像の追加・並べ替え・削除（POST /products/:productId/images）は Cloud Run + Supabase を書込正本とする
 *   （画像ファイル本体の保存先は既存の Google Drive フォルダを維持）。
 * - Phase 2 Unit 3: Square未連携の下書き商品の在庫状態変更（POST /products/:productId/inventory-status）、
 *   アーカイブ・復元（POST /products/:productId/record-status）、一覧の一括アーカイブは Cloud Run + Supabase を書込正本とする。
 * - Phase 2 Unit 4: 単品AI下書き生成（POST /products/:productId/ai-draft/generate）、
 *   単品AI下書き取得（GET /products/:productId/ai-draft）、単品AI下書き確定（POST /products/:productId/ai-draft/confirm）、
 *   およびAI解析用画像選択保存（POST /products/:productId/ai-selected-images）は Cloud Run + Supabase を正本とする。
 * - Phase 2 Unit 5: 手動AI一括生成の受付（POST /ai-batches）、進捗・結果取得（GET /ai-batches/:batchId）、
 *   失敗分のみ再実行（POST /ai-batches/:batchId/retry）は Cloud Run + Supabase キューを正本とする。
 * - 商品データの正本は Supabase。保存は Cloud Run 経由で Supabase へ直接書き込む。
 * - 旧構成（Google Sheets が正本）で使っていた「GAS保存後の読取DB即時反映」は廃止済み。
 *   syncProductToReadDb() は呼び出し側の互換のために残しており、通信せず常に成功を返す。
 */
export const PRODUCTS_READ_API_URL = (
  (import.meta.env.VITE_PRODUCTS_API_URL as string | undefined) ||
  "https://bis-ec-products-api-345911340347.asia-northeast1.run.app"
)
  .trim()
  .replace(/\/+$/, "");

export interface ProductSyncResult {
  ok: boolean;
  status?: number;
  error?: string;
}

/**
 * Cloud Run 商品読取APIへGETリクエストを送る。
 * - 商品データの正本は Supabase のため、読取は Cloud Run API をそのまま利用する。
 * - Cloud Run のネットワーク障害・5xx 時は保持中の Google Sheets（GAS）へ自動フォールバックする。
 */
export async function fetchProductsReadApi(queryString: string): Promise<Response> {
  const cleanQuery = queryString.replace(/^\?+/, "");

  if (PRODUCTS_READ_API_URL) {
    try {
      // 管理画面の共有パスワードは、保持していればヘッダでそのまま送る。
      // 判定はしない（正誤はAPIが401で返す）。
      const response = await fetch(`${PRODUCTS_READ_API_URL}/?${cleanQuery}`, {
        method: "GET",
        headers: getAdminReadHeaders(),
      });
      // 401 = パスワード不一致・期限切れ。保持を消してロック画面へ戻す。
      // ここで GAS フォールバックへ流すと認証をすり抜けてしまうため、必ず返す。
      if (response.status === 401) {
        notifyAdminUnauthorized();
        return response;
      }
      if (response.ok) {
        return response;
      }
      if (response.status < 500) {
        return response;
      }
    } catch {
      // Cloud Run 側の一時障害時は下の GAS フォールバックへ進む
    }
  }

  return fetch(`${GOOGLE_SHEETS_WEBHOOK_URL}?${cleanQuery}`, {
    method: "GET",
  });
}

/**
 * 保存後の旧・読取DB即時同期（互換のためのスタブ）。
 * - 2026-11-20 の本番切替で商品データの正本が Supabase になり、保存は Cloud Run 経由で直接書き込まれる。
 * - そのため、旧構成（Sheets が正本）で使っていた POST /sync/:productId の呼び出しは不要になった。
 * - 呼び出し箇所が多数あるため、関数名・引数・戻り値の型は変えず、通信せずに常に成功を返す。
 */
export async function syncProductToReadDb(
  _productId: string | null | undefined,
  _options?: { allowDelete?: boolean }
): Promise<ProductSyncResult> {
  return { ok: true };
}

/**
 * Cloud Run 商品APIのルート（POST）へ、GAS と同じ action 形式のリクエストを送る。
 * - 一括公開（update_publish_status / create_square_production_product / create_square_payment_link）を
 *   Google Sheets（GAS）ではなく Supabase 正本へ直接反映させるための共通入口。
 * - action 名・リクエストボディ・応答の形は GAS 版と同一のため、呼び出し側の読み方は変えない。
 */
export async function postProductActionViaApi(
  payload: Record<string, unknown>
): Promise<Response> {
  if (!PRODUCTS_READ_API_URL) {
    // 商品APIのベースURLが未設定の環境のみ、従来のGASへフォールバックする
    return fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });
  }
  const authHeaders = await getCloudRunAuthHeaders();
  const response = await fetch(`${PRODUCTS_READ_API_URL}/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });
  // 401 = パスワード不一致・期限切れ。保持を消してロック画面へ戻す。
  if (response.status === 401) {
    notifyAdminUnauthorized();
  }
  return response;
}

/**
 * 対象商品が「Square連携を伴わない下書き商品」であり、Cloud Run + Supabase 書込APIの対象かを判定する。
 * - 一度公開して Square Item / Variation / Payment Link / Checkout URL が紐付いた商品は
 *   Square 在庫・決済リンク・アーカイブ同期が関わるため除外し、従来の GAS 経路を維持する。
 */
export function canUseCloudRunDraftUpdate(product: {
  publish_status?: string | null;
  square_item_id?: string | null;
  square_variation_id?: string | null;
  square_payment_link_id?: string | null;
  square_checkout_url?: string | null;
}): boolean {
  if (!PRODUCTS_READ_API_URL) return false;
  const pubStatus = (product.publish_status ?? "draft").trim() || "draft";
  const hasSquareLink =
    Boolean((product.square_item_id ?? "").trim()) ||
    Boolean((product.square_variation_id ?? "").trim()) ||
    Boolean((product.square_payment_link_id ?? "").trim()) ||
    Boolean((product.square_checkout_url ?? "").trim());
  return pubStatus === "draft" && !hasSquareLink;
}

/**
 * 保存済み商品の未同期マーク解除（互換のためのスタブ）。
 * 旧読取DB同期の廃止に伴い、保持する状態は無い。呼び出し側の互換のため残している。
 */
export function markDraftProductSyncedInSession(
  _productId: string | null | undefined
): void {
  // 何もしない（未同期マーカーの管理は廃止）
}

/**
 * Phase 2 Unit 1: Square連携を伴わない下書き商品の新規登録（Cloud Run -> Supabase 正本保存 + Drive画像保存）。
 */
export async function createDraftProductViaApi(
  payload: Record<string, unknown>
): Promise<Response> {
  if (!PRODUCTS_READ_API_URL) {
    return fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });
  }
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(`${PRODUCTS_READ_API_URL}/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });
}

/**
 * Phase 2 Unit 1: Square連携を伴わない下書き商品の編集（Cloud Run -> Supabase 正本更新 + Sheets互換ミラー）。
 */
export async function updateDraftProductViaApi(
  productId: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const id = productId.trim();
  if (!PRODUCTS_READ_API_URL) {
    return fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        ...payload,
        action: "update_product",
        product_id: id,
      }),
    });
  }
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/products/${encodeURIComponent(id)}/update`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...authHeaders,
      },
      body: JSON.stringify(payload),
    }
  );
}

/**
 * Phase 2 Unit 2: 複数画像からの商品取込（Cloud Run -> Supabase 冪等管理・正本保存 + Google Drive 画像保存）。
 */
export async function importProductByImagesViaApi(
  payload: Record<string, unknown>
): Promise<Response> {
  if (!PRODUCTS_READ_API_URL) {
    return fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "import_product_by_images",
        ...payload,
      }),
    });
  }
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(`${PRODUCTS_READ_API_URL}/products/import`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });
}

/**
 * Phase 2 Unit 2: 商品画像の追加・並べ替え・削除（Cloud Run -> Google Drive 更新 + Supabase 正本更新）。
 */
export async function updateProductImagesViaApi(
  productId: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const id = productId.trim();
  if (!PRODUCTS_READ_API_URL) {
    return fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        ...payload,
        action: "update_product_images",
        product_id: id,
      }),
    });
  }
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/products/${encodeURIComponent(id)}/images`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...authHeaders,
      },
      body: JSON.stringify(payload),
    }
  );
}

/**
 * Phase 2 Unit 3: Square未連携の下書き商品の在庫状態変更（Cloud Run -> Supabase 正本更新 + Sheets互換ミラー）。
 */
export async function updateDraftInventoryStatusViaApi(
  productId: string,
  inventoryStatus: string
): Promise<Response> {
  const id = productId.trim();
  if (!PRODUCTS_READ_API_URL) {
    return fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "update_inventory_status",
        product_id: id,
        inventory_status: inventoryStatus,
      }),
    });
  }
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/products/${encodeURIComponent(
      id
    )}/inventory-status`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...authHeaders,
      },
      body: JSON.stringify({ inventory_status: inventoryStatus }),
    }
  );
}

/**
 * Phase 2 Unit 3: Square未連携の下書き商品のアーカイブ・復元（Cloud Run -> Supabase 正本更新 + Sheets互換ミラー）。
 */
export async function updateDraftRecordStatusViaApi(
  productId: string,
  recordStatus: "active" | "archived"
): Promise<Response> {
  const id = productId.trim();
  if (!PRODUCTS_READ_API_URL) {
    return fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "update_record_status",
        product_id: id,
        record_status: recordStatus,
      }),
    });
  }
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/products/${encodeURIComponent(id)}/record-status`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...authHeaders,
      },
      body: JSON.stringify({ record_status: recordStatus }),
    }
  );
}

/**
 * Phase 2 Unit 4: 単品AI下書き生成（Cloud Run -> Gemini Search Grounding + Supabase 正本保存 + Sheets互換ミラー）。
 * 単品生成は常にスタッフ確認前のドラフト（auto_apply: false）として保存し、公開状態は変更しない。
 */
export async function generateProductAiDraftViaApi(
  productId: string,
  payload?: Record<string, unknown>
): Promise<Response> {
  const id = productId.trim();
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/products/${encodeURIComponent(id)}/ai-draft/generate`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...authHeaders,
      },
      body: JSON.stringify({
        product_id: id,
        ...(payload ?? {}),
      }),
    }
  );
}

/**
 * Phase 2 Unit 4: 単品AI下書き確定（Cloud Run -> Supabase 正本更新 + Sheets / 翻訳 / ポケカ / 指紋 互換ミラー）。
 * 既存の下書き商品を確定更新するだけで、公開処理は行わない。
 */
export async function confirmProductAiDraftViaApi(
  productId: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const id = productId.trim();
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/products/${encodeURIComponent(id)}/ai-draft/confirm`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...authHeaders,
      },
      body: JSON.stringify(payload),
    }
  );
}

/**
 * Phase 2 Unit 4: 単品AI下書き取得（Cloud Run -> Supabase 正本参照、未同期時はGASからオンデマンド補完）。
 */
export async function getProductAiDraftViaApi(
  productId: string,
  draftId?: string
): Promise<Response> {
  const id = productId.trim();
  const trimmedDraftId = (draftId ?? "").trim();
  const query = trimmedDraftId
    ? `?draft_id=${encodeURIComponent(trimmedDraftId)}`
    : "";
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/products/${encodeURIComponent(id)}/ai-draft${query}`,
    {
      method: "GET",
      headers: {
        ...authHeaders,
      },
    }
  );
}

/**
 * Phase 2 Unit 4: AI解析用画像の選択保存（Cloud Run -> Drive実在検証 + Supabase 正本保存 + GAS一括生成向け互換ミラー）。
 */
export async function saveProductAiSelectedImagesViaApi(
  productId: string,
  selectedImageIds: string[]
): Promise<Response> {
  const id = productId.trim();
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/products/${encodeURIComponent(id)}/ai-selected-images`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...authHeaders,
      },
      body: JSON.stringify({
        selected_image_ids: selectedImageIds,
      }),
    }
  );
}

/**
 * Phase 2 Unit 5: 手動AI一括生成の受付（Cloud Run -> 確定原価解決 + Supabase キュー登録 + 非同期ワーカー起動）。
 * 成功商品はワーカーが下書き商品へ自動確定反映し、公開・Square登録は行わない。
 */
export async function createProductAiDraftBatchViaApi(
  payload: Record<string, unknown>
): Promise<Response> {
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(`${PRODUCTS_READ_API_URL}/ai-batches`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });
}

/**
 * Phase 2 Unit 5: AI一括生成バッチの進捗・商品別結果取得（Cloud Run -> Supabase キュー参照）。
 */
export async function getProductAiDraftBatchViaApi(
  batchId: string,
  testOnly?: boolean
): Promise<Response> {
  const id = batchId.trim();
  const authHeaders = await getCloudRunAuthHeaders();
  const query =
    typeof testOnly === "boolean"
      ? `?test_only=${testOnly ? "true" : "false"}`
      : "";
  const response = await fetch(
    `${PRODUCTS_READ_API_URL}/ai-batches/${encodeURIComponent(id)}${query}`,
    {
      method: "GET",
      headers: {
        ...authHeaders,
      },
    }
  );
  // 401 = パスワード不一致・期限切れ。保持を消してロック画面へ戻す。
  if (response.status === 401) {
    notifyAdminUnauthorized();
  }
  return response;
}

/**
 * Phase 2 Unit 5: AI一括生成の失敗商品のみ再実行（Cloud Run -> Supabase キュー再投入 + 非同期ワーカー起動）。
 */
export async function retryProductAiDraftBatchViaApi(
  batchId: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const id = batchId.trim();
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/ai-batches/${encodeURIComponent(id)}/retry`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...authHeaders,
      },
      body: JSON.stringify(payload),
    }
  );
}

/**
 * 日時指定によるAI一括生成の予約作成（Cloud Run -> Supabase `ai_batch_schedules` 保存）。
 * 選択した商品IDを固定して保存し、指定時刻にサーバー側ディスパッチャーが確定原価を取得して起動する。
 */
export async function createAiBatchScheduleViaApi(
  payload: Record<string, unknown>
): Promise<Response> {
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(`${PRODUCTS_READ_API_URL}/ai-batch-schedules`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });
}

/**
 * 即時実行・日時指定予約の両方を含む統合AI一括生成ジョブ一覧・進捗サマリー取得（マルチデバイス対応）。
 */
export async function listAiBatchRunsViaApi(params: {
  testOnly?: boolean;
  limit?: number;
}): Promise<Response> {
  const authHeaders = await getCloudRunAuthHeaders();
  const search = new URLSearchParams();
  search.set("test_only", params.testOnly === true ? "true" : "false");
  if (params.limit != null) {
    search.set("limit", String(params.limit));
  }
  const response = await fetch(
    `${PRODUCTS_READ_API_URL}/ai-batch-runs?${search.toString()}`,
    {
      method: "GET",
      headers: {
        ...authHeaders,
      },
    }
  );
  // 401 = パスワード不一致・期限切れ。保持を消してロック画面へ戻す。
  if (response.status === 401) {
    notifyAdminUnauthorized();
  }
  return response;
}

/**
 * 現在の動作モード（通常 / テスト）のAI一括生成予約一覧・結果サマリー取得。
 */
export async function listAiBatchSchedulesViaApi(params: {
  testOnly?: boolean;
  limit?: number;
}): Promise<Response> {
  const authHeaders = await getCloudRunAuthHeaders();
  const search = new URLSearchParams();
  search.set("test_only", params.testOnly === true ? "true" : "false");
  if (params.limit != null) {
    search.set("limit", String(params.limit));
  }
  return fetch(
    `${PRODUCTS_READ_API_URL}/ai-batch-schedules?${search.toString()}`,
    {
      method: "GET",
      headers: {
        ...authHeaders,
      },
    }
  );
}

/**
 * AI一括生成予約の詳細・進捗・除外理由・商品別結果取得。
 */
export async function getAiBatchScheduleViaApi(
  scheduleId: string,
  testOnly?: boolean
): Promise<Response> {
  const id = scheduleId.trim();
  const authHeaders = await getCloudRunAuthHeaders();
  const query =
    typeof testOnly === "boolean"
      ? `?test_only=${testOnly ? "true" : "false"}`
      : "";
  return fetch(
    `${PRODUCTS_READ_API_URL}/ai-batch-schedules/${encodeURIComponent(id)}${query}`,
    {
      method: "GET",
      headers: {
        ...authHeaders,
      },
    }
  );
}

/**
 * 開始前のAI一括生成予約の取り消し。
 */
export async function cancelAiBatchScheduleViaApi(
  scheduleId: string,
  testOnly?: boolean
): Promise<Response> {
  const id = scheduleId.trim();
  const authHeaders = await getCloudRunAuthHeaders();
  return fetch(
    `${PRODUCTS_READ_API_URL}/ai-batch-schedules/${encodeURIComponent(id)}/cancel`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...authHeaders,
      },
      body: JSON.stringify(
        typeof testOnly === "boolean" ? { test_only: testOnly } : {}
      ),
    }
  );
}

/**
 * AI一括生成の実行履歴1件の明細取得（通常版・ライト版の両方）。
 * 確定形状: バッチ明細は GET /ai-batches/<batch_id> から取得する。
 * items[].status に "skipped" が含まれ、スキップ・失敗の理由は
 * error_code / error_message に入る。skipped_count / processed_count も返る。
 */
export async function getAiBatchDetailViaApi(
  batchId: string
): Promise<Response> {
  const id = batchId.trim();
  const authHeaders = await getCloudRunAuthHeaders();
  const response = await fetch(
    `${PRODUCTS_READ_API_URL}/ai-batches/${encodeURIComponent(id)}`,
    {
      method: "GET",
      headers: {
        ...authHeaders,
      },
    }
  );
  // 401 = パスワード不一致・期限切れ。保持を消してロック画面へ戻す。
  if (response.status === 401) {
    notifyAdminUnauthorized();
  }
  return response;
}


// =============================================================================
// ポケカ一括取込（DriveフォルダのスキャンPDF）
// AIバッチ系と同じ認証（接続資格情報 + 管理パスワード）で呼び出す。
// 401 は保持を消してロック画面へ戻す。
// =============================================================================

async function fetchCloudRun(
  path: string,
  init?: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown }
): Promise<Response> {
  const authHeaders = await getCloudRunAuthHeaders();
  const hasBody = init?.body !== undefined;
  const response = await fetch(`${PRODUCTS_READ_API_URL}${path}`, {
    method: init?.method ?? "GET",
    headers: {
      ...(hasBody
        ? { "Content-Type": "application/json; charset=utf-8" }
        : {}),
      ...authHeaders,
    },
    body: hasBody ? JSON.stringify(init?.body) : undefined,
  });
  if (response.status === 401) {
    notifyAdminUnauthorized();
  }
  return response;
}

/**
 * POST /bulk-imports/precheck
 * フォルダ内のPDF件数・取込対象・形式外れ・取込済みの事前確認と、サンプルファイル名の取得。
 */
export async function precheckBulkImportViaApi(
  payload: Record<string, unknown>
): Promise<Response> {
  return fetchCloudRun("/bulk-imports/precheck", {
    method: "POST",
    body: payload,
  });
}

/**
 * POST /bulk-imports
 * 一括取込ジョブの開始。
 */
export async function createBulkImportViaApi(
  payload: Record<string, unknown>
): Promise<Response> {
  return fetchCloudRun("/bulk-imports", { method: "POST", body: payload });
}

/**
 * GET /bulk-imports
 * 一括取込ジョブの履歴一覧。
 */
export async function listBulkImportsViaApi(
  limit?: number
): Promise<Response> {
  const query =
    typeof limit === "number" && Number.isFinite(limit)
      ? `?limit=${encodeURIComponent(String(limit))}`
      : "";
  return fetchCloudRun(`/bulk-imports${query}`);
}

/**
 * GET /bulk-imports/:jobId
 * ジョブ詳細（items、数量管理は clusters を含む）。
 */
export async function getBulkImportViaApi(
  jobId: string
): Promise<Response> {
  const id = jobId.trim();
  return fetchCloudRun(`/bulk-imports/${encodeURIComponent(id)}`);
}

/**
 * POST /bulk-imports/:jobId/confirm
 * 数量管理ジョブのクラスタ確認結果を確定する。
 */
export async function confirmBulkImportViaApi(
  jobId: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const id = jobId.trim();
  return fetchCloudRun(
    `/bulk-imports/${encodeURIComponent(id)}/confirm`,
    { method: "POST", body: payload }
  );
}

/**
 * POST /products/:productId/stock-quantity
 * 数量管理商品の在庫数量を保存する。
 */
export async function updateProductStockQuantityViaApi(
  productId: string,
  stockQuantity: number
): Promise<Response> {
  const id = productId.trim();
  return fetchCloudRun(
    `/products/${encodeURIComponent(id)}/stock-quantity`,
    { method: "POST", body: { stock_quantity: stockQuantity } }
  );
}

// =============================================================================
// シリーズ名対応表（セット記号 → シリーズ名）
// ポケカ一括取込の数量管理で使う対応表を管理画面から参照・更新する。
// =============================================================================

/** GET /series-name-map（set_code 昇順） */
export async function listSeriesNameMapViaApi(): Promise<Response> {
  return fetchCloudRun("/series-name-map");
}

/** POST /series-name-map（重複は 409） */
export async function createSeriesNameMapEntryViaApi(
  payload: Record<string, unknown>
): Promise<Response> {
  return fetchCloudRun("/series-name-map", { method: "POST", body: payload });
}

/** PATCH /series-name-map/:set_code（部分更新） */
export async function updateSeriesNameMapEntryViaApi(
  setCode: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const code = setCode.trim();
  return fetchCloudRun(`/series-name-map/${encodeURIComponent(code)}`, {
    method: "PATCH",
    body: payload,
  });
}

/** DELETE /series-name-map/:set_code */
export async function deleteSeriesNameMapEntryViaApi(
  setCode: string
): Promise<Response> {
  const code = setCode.trim();
  return fetchCloudRun(`/series-name-map/${encodeURIComponent(code)}`, {
    method: "DELETE",
  });
}