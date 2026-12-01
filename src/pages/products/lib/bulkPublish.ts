import { postProductActionViaApi } from "@/config/productsApi";
import type {
  AdminProduct,
  BulkPublishResultItem,
  BulkPublishStatus,
  PublishStatusUpdateResponse,
  SquarePaymentLinkResponse,
  SquareProductionProductResponse,
} from "@/pages/products/types";

/**
 * 一括公開（Square商品作成 → 公開 → 決済リンク生成）の共通処理。
 *
 * 商品一覧（/products）とカテゴリ別一覧（/sneakers など）で同じ処理を共有するために
 * 画面から切り出したもの。送信先は Google Sheets（GAS）ではなく Cloud Run 商品API のルートで、
 * 応答形式（success / square_variation_id / message / error_code）は GAS 版と同一のまま扱う。
 */

// 既存 action 名をそのまま再利用（新しいactionは追加しない）
export async function callUpdatePublishStatus(
  productId: string
): Promise<{ ok: boolean; message?: string }> {
  try {
    const response = await postProductActionViaApi({
      action: "update_publish_status",
      product_id: productId,
      publish_status: "published",
    });
    let data: PublishStatusUpdateResponse | null = null;
    try {
      data = (await response.json()) as PublishStatusUpdateResponse;
    } catch {
      data = null;
    }
    if (response.ok && data && data.success === true) {
      return { ok: true };
    }
    // バックエンドの安全なエラー理由を保持して表示する（汎用文で隠さない）
    const message = (data?.message ?? data?.error ?? "").toString().trim();
    const code = (data?.error_code ?? "").toString().trim();
    if (message && code) return { ok: false, message: `${message}（コード: ${code}）` };
    if (message) return { ok: false, message };
    if (code) return { ok: false, message: `公開に失敗しました（コード: ${code}）` };
    return { ok: false };
  } catch (err) {
    console.error("update_publish_status failed:", err);
    return { ok: false };
  }
}

export async function callCreateSquarePaymentLink(
  productId: string
): Promise<boolean> {
  try {
    const response = await postProductActionViaApi({
      action: "create_square_payment_link",
      product_id: productId,
    });
    const data = response.ok
      ? ((await response.json()) as SquarePaymentLinkResponse)
      : null;
    return Boolean(response.ok && data && data.success === true);
  } catch (err) {
    console.error("create_square_payment_link failed:", err);
    return false;
  }
}

// Square未連携の商品を Square 本番（Production）へ新規作成する。
// 登録フロー・商品詳細画面と同じ既存 action（create_square_production_product）を再利用する。
// 成功時は Variation ID を返し、取得できなかった場合は後続処理へ進めない。
export async function callCreateSquareProductionProduct(
  productId: string
): Promise<{ ok: boolean; variationId?: string; message?: string }> {
  try {
    const response = await postProductActionViaApi({
      action: "create_square_production_product",
      product_id: productId,
    });
    let data: SquareProductionProductResponse | null = null;
    try {
      data = (await response.json()) as SquareProductionProductResponse;
    } catch {
      data = null;
    }
    if (response.ok && data && data.success === true) {
      const variationId = (data.square_variation_id ?? "").toString().trim();
      return { ok: true, variationId };
    }
    // バックエンドの安全なエラー理由を保持して表示する（汎用文で隠さない）
    const message = (data?.message ?? data?.error ?? "").toString().trim();
    const code = (data?.error_code ?? "").toString().trim();
    if (message && code) return { ok: false, message: `${message}（コード: ${code}）` };
    if (message) return { ok: false, message };
    if (code) {
      return { ok: false, message: `Square商品の作成に失敗しました（コード: ${code}）` };
    }
    return { ok: false };
  } catch (err) {
    console.error("create_square_production_product failed:", err);
    return { ok: false };
  }
}

// 公開前のスニーカーサイズ確認。未入力なら「公開対象外」の理由を返す（対象外でなければ null）。
export function sneakerSizeBlockReason(product: AdminProduct): string | null {
  if (product.category !== "sneaker") return null;
  const size = product.sneaker_size;
  const hasSize =
    size != null && String(size).trim() !== "" && String(size).trim() !== "0";
  return hasSize ? null : "公開前にサイズを入力してください";
}

// ギャラリー（展示ページ）掲載商品か。展示・問い合わせのみで販売価格を使わない。
// 未設定（項目なし）は従来どおり非掲載として扱う。
export function isGalleryFeatured(product: AdminProduct): boolean {
  return product.gallery_featured === true;
}

// ギャラリー掲載かつ販売価格が未設定の商品。
// 価格を使わないため、Square商品作成・決済リンク生成は行わず公開だけを行う。
export function isGalleryWithoutPrice(product: AdminProduct): boolean {
  return isGalleryFeatured(product) && !((product.planned_sale_price ?? 0) > 0);
}

export function isBaseEligible(product: AdminProduct): boolean {
  return (
    !product.is_test &&
    product.record_status === "active" &&
    product.inventory_status === "in_stock" &&
    // ギャラリー掲載商品は価格未設定でも公開できる（展示・問い合わせのみ）。
    (((product.planned_sale_price ?? 0) > 0) || isGalleryWithoutPrice(product))
  );
}

export function baseSkipReason(product: AdminProduct): string {
  if (product.is_test) return "テスト商品のため公開対象外";
  if (product.record_status !== "active") return "アーカイブ済みの商品のため対象外";
  if (product.inventory_status !== "in_stock") {
    return "在庫状態が「在庫あり」ではないため対象外";
  }
  if (!((product.planned_sale_price ?? 0) > 0) && !isGalleryWithoutPrice(product)) {
    return "販売予定価格が未設定のため対象外";
  }
  return "対象条件を満たしていないため対象外";
}

// 商品1件を直列処理する。HTTPレスポンスだけでなく data.success === true まで確認済み。
// 処理順: 必要ならSquare商品作成 → Variation ID取得確認 → 公開 → 決済リンクONなら生成。
// Square未連携の商品は、決済リンクの有無にかかわらず必ず Square 本番へ新規作成する。
// 連携済み（square_variation_id あり）の商品は既存IDを再利用し、重複作成しない。
export async function processOneProduct(
  product: AdminProduct,
  withPaymentLink: boolean
): Promise<BulkPublishResultItem> {
  const base = {
    product_id: product.product_id,
    product_name: product.product_name || "（商品名なし）",
  };

  // 条件不適合はAPIを呼ばず skipped
  if (!isBaseEligible(product)) {
    return { ...base, status: "skipped", reason: baseSkipReason(product) };
  }

  // 価格未設定のギャラリー掲載商品は、Square商品作成・決済リンク生成を行わず公開だけを行う。
  const galleryWithoutPrice = isGalleryWithoutPrice(product);
  const needsSquareLink = !product.square_variation_id && !galleryWithoutPrice;
  const needsPublish = product.publish_status !== "published";
  const wantsLink =
    withPaymentLink && !product.square_checkout_url && !galleryWithoutPrice;

  // すでに連携・公開・決済リンク生成が済んでいる場合は何もしない
  if (!needsSquareLink && !needsPublish && !wantsLink) {
    return {
      ...base,
      status: "already_completed",
      reason: "Square連携・公開・決済リンク生成済み",
    };
  }

  // 公開前にスニーカーサイズ必須。未入力ならAPIを呼ばずに対象外とする（対象商品ごとに判定）。
  if (needsPublish) {
    const sizeReason = sneakerSizeBlockReason(product);
    if (sizeReason) {
      return { ...base, status: "skipped", reason: sizeReason };
    }
  }

  // 1. Square商品作成（未連携のときだけ）。連携済みは既存IDを再利用し、ここは通らない。
  let squareVariationId = (product.square_variation_id ?? "").toString().trim();
  if (needsSquareLink) {
    const createResult = await callCreateSquareProductionProduct(
      product.product_id
    );
    if (!createResult.ok) {
      // 商品作成に失敗したら、この商品の後続処理（公開・決済リンク）は行わない
      return {
        ...base,
        status: "failed",
        reason: createResult.message || "Square商品の作成に失敗しました",
      };
    }
    // Variation IDが取得できたことを確認する（取れなければ後続へ進めない）
    if (!createResult.variationId) {
      return {
        ...base,
        status: "failed",
        reason:
          "Square商品は作成されましたが、Variation IDを取得できませんでした",
      };
    }
    squareVariationId = createResult.variationId;
  }

  // 2. 公開ステップ（必要なときだけ）
  if (needsPublish) {
    const publishResult = await callUpdatePublishStatus(product.product_id);
    if (!publishResult.ok) {
      // Square商品は作成済みだが公開に失敗したため、決済リンクへは進まない
      return {
        ...base,
        status: "failed",
        reason: publishResult.message || "公開に失敗しました",
      };
    }
  }

  // 3. 決済リンク生成ステップ（チェックON かつ 未生成のときだけ）
  if (wantsLink) {
    if (!squareVariationId) {
      return {
        ...base,
        status: "partial_success",
        reason:
          "Square連携（Variation ID）がないため決済リンクを生成できません",
      };
    }
    const linkOk = await callCreateSquarePaymentLink(product.product_id);
    if (linkOk) {
      return { ...base, status: "success" };
    }
    return {
      ...base,
      status: "partial_success",
      reason:
        "決済リンクの生成に失敗しました。Square連携・公開は完了しています。",
    };
  }

  // 決済リンク不要：Square作成・公開までが成功
  return { ...base, status: "success" };
}

export interface BulkPlan {
  squareCreate: number;
  publish: number;
  linkOnly: number;
  completed: number;
  skipped: number;
}

export function computePlan(
  products: AdminProduct[],
  withPaymentLink: boolean
): BulkPlan {
  const plan: BulkPlan = {
    squareCreate: 0,
    publish: 0,
    linkOnly: 0,
    completed: 0,
    skipped: 0,
  };
  products.forEach((product) => {
    if (!isBaseEligible(product)) {
      plan.skipped += 1;
      return;
    }
    const galleryWithoutPrice = isGalleryWithoutPrice(product);
    const needsSquareLink = !product.square_variation_id && !galleryWithoutPrice;
    const needsPublish = product.publish_status !== "published";
    const wantsLink =
      withPaymentLink && !product.square_checkout_url && !galleryWithoutPrice;

    if (!needsSquareLink && !needsPublish && !wantsLink) {
      plan.completed += 1;
      return;
    }

    // 公開前のスニーカーサイズ未入力はスキップとして数える（対象商品ごとに判定）
    if (needsPublish && sneakerSizeBlockReason(product)) {
      plan.skipped += 1;
      return;
    }

    if (needsSquareLink) plan.squareCreate += 1;
    if (needsPublish) {
      plan.publish += 1;
    } else if (wantsLink) {
      plan.linkOnly += 1;
    }
  });
  return plan;
}

export const BULK_PUBLISH_STATUS_LABELS: Record<BulkPublishStatus, string> = {
  success: "成功",
  partial_success: "一部成功",
  already_completed: "処理不要（完了済み）",
  skipped: "スキップ",
  failed: "失敗",
};

export const BULK_PUBLISH_STATUS_STYLES: Record<BulkPublishStatus, string> = {
  success: "tone-success",
  partial_success: "tone-warning",
  already_completed: "tone-neutral",
  skipped: "tone-neutral",
  failed: "tone-warning",
};

export const BULK_PUBLISH_RESULT_ORDER: BulkPublishStatus[] = [
  "success",
  "partial_success",
  "already_completed",
  "skipped",
  "failed",
];

/** 結果一覧からステータス別の件数を数える（結果モーダル表示用） */
export function countBulkResults(
  results: BulkPublishResultItem[]
): Record<BulkPublishStatus, number> {
  const counts: Record<BulkPublishStatus, number> = {
    success: 0,
    partial_success: 0,
    already_completed: 0,
    skipped: 0,
    failed: 0,
  };
  results.forEach((item) => {
    counts[item.status] += 1;
  });
  return counts;
}