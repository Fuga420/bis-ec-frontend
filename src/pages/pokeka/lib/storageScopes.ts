import { isPokecaRawStorageProduct } from "@/pages/products/lib/pokecaRawStorage";
import {
  isCurrentStorageProduct,
  pickCurrentStorageProducts,
  pickRawStorageProducts,
} from "./rawStorage";
import type { AdminProduct } from "@/pages/products/types";

/**
 * ストレージ内の区分（サブタブ）。
 *
 * 分類条件をここ1か所に集約する。
 *   旧裏: storage_location が「旧裏ストレージ/」で始まる商品
 *   現行: 数量管理商品（stock_quantity が null でない商品）から旧裏を除いたもの
 *   すべて: 旧裏と現行の合計（どちらにも該当しない商品は含めない）
 */
export type StorageScopeKey = "all" | "old" | "current";

export interface StorageScopeDefinition {
  key: StorageScopeKey;
  label: string;
  /** 一覧の対象として分類条件が確定しているか */
  classified: boolean;
  /** ライト版AI（旧裏ストレージ向け）の実行対象と一致するか */
  supportsLightAi: boolean;
  /** サブタブ選択時に添える短い説明 */
  hint: string;
}

export const STORAGE_SCOPES: StorageScopeDefinition[] = [
  {
    key: "all",
    label: "すべて",
    classified: true,
    supportsLightAi: false,
    hint: "旧裏ストレージと現行ストレージの商品をまとめて表示しています",
  },
  {
    key: "old",
    label: "旧裏",
    classified: true,
    supportsLightAi: true,
    hint: "保管場所が「旧裏ストレージ/」で始まる商品",
  },
  {
    key: "current",
    label: "現行",
    classified: true,
    supportsLightAi: false,
    hint: "数量が登録されている商品（数量管理商品）",
  },
];

/** 初期表示は「旧裏」。既存の旧裏ストレージ一覧をそのまま開く。 */
export const DEFAULT_STORAGE_SCOPE: StorageScopeKey = "old";

export function getStorageScope(
  key: StorageScopeKey
): StorageScopeDefinition {
  return (
    STORAGE_SCOPES.find((scope) => scope.key === key) ?? STORAGE_SCOPES[0]
  );
}

/**
 * 区分ごとの一覧対象を返す。
 *
 * 「旧裏」= storage_location が「旧裏ストレージ/」で始まる商品。
 * 「現行」= 数量管理商品（stock_quantity が null でない）から旧裏を除いた商品。
 * 「すべて」= 旧裏と現行の合計（同じ商品を二重に数えない）。
 */
export function filterProductsByScope(
  products: AdminProduct[],
  scope: StorageScopeKey
): AdminProduct[] {
  if (scope === "old") return pickRawStorageProducts(products);
  if (scope === "current") return pickCurrentStorageProducts(products);
  return products.filter(
    (product) =>
      isCurrentStorageProduct(product) ||
      isPokecaRawStorageProduct(product)
  );
}