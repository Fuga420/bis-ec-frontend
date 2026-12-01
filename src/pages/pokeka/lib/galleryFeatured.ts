import { GOOGLE_SHEETS_WEBHOOK_URL } from "@/config/googleSheets";
import {
  canUseCloudRunDraftUpdate,
  markDraftProductSyncedInSession,
  syncProductToReadDb,
  updateDraftProductViaApi,
} from "@/config/productsApi";
import type { AdminProduct } from "@/pages/products/types";

/** 商品更新APIの応答（成功・失敗の理由を取り出すための最小の形）。 */
interface GalleryUpdateResponse {
  success?: boolean;
  error?: string;
  message?: string;
  error_code?: string;
}

function extractErrorMessage(
  data: GalleryUpdateResponse | null,
  fallback: string
): string {
  if (!data) return fallback;
  const message = (data.message ?? data.error ?? "").toString().trim();
  const code = (data.error_code ?? "").toString().trim();
  if (message && code) return `${message}（コード: ${code}）`;
  if (message) return message;
  if (code) return `${fallback}（コード: ${code}）`;
  return fallback;
}

/**
 * 「ギャラリーに展示する」フラグだけを商品更新APIへ保存する。
 *
 * 商品編集画面と同じ経路を使う（下書き・Square未連携の商品は
 * POST /products/:product_id/update、それ以外は従来の update_product）。
 * 送る項目は gallery_featured だけの部分更新で、他の項目は変更しない。
 * 公開状態・価格・在庫とは独立した項目のため、値の変更は行わない。
 */
export async function saveGalleryFeatured(
  product: AdminProduct,
  featured: boolean
): Promise<void> {
  const payload = { gallery_featured: featured };
  const useDraftWriteApi = canUseCloudRunDraftUpdate(product);

  const response = useDraftWriteApi
    ? await updateDraftProductViaApi(product.product_id, payload)
    : await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "update_product",
          product_id: product.product_id,
          ...payload,
        }),
      });

  let data: GalleryUpdateResponse | null = null;
  try {
    data = (await response.json()) as GalleryUpdateResponse;
  } catch {
    data = null;
  }

  if (!response.ok || !data || data.success !== true) {
    throw new Error(
      extractErrorMessage(data, "ギャラリー掲載の保存に失敗しました")
    );
  }

  // 成功時は保存済みの状態だけを整える（一覧の再取得は行わない）。
  if (useDraftWriteApi) {
    markDraftProductSyncedInSession(product.product_id);
  } else {
    await syncProductToReadDb(product.product_id);
  }
}