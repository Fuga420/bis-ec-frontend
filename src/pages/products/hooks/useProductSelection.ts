import { useEffect, useMemo, useRef, useState } from "react";
import type { AdminProduct } from "@/pages/products/types";

/**
 * カテゴリ別一覧（Sneakers / Chrome Hearts / Apparel / Pokémon Card）で共通に使う
 * 商品の複数選択。保持の考え方は商品一覧（/products）に揃えている。
 *
 * - 選択はページを跨いで保持する（ページ送りで解除しない）
 * - ヘッダーの全選択は「表示中のページ」を対象にする
 * - 検索・絞り込み・並び替えが変わったときは、呼び出し側が clearSelection を呼んで解除する
 */
export function useProductSelection(
  pageProducts: AdminProduct[],
  disabled = false
) {
  const [selectedMap, setSelectedMap] = useState<Map<string, AdminProduct>>(
    () => new Map()
  );
  const selectAllRef = useRef<HTMLInputElement>(null);

  const selectedIds = useMemo(
    () => new Set(selectedMap.keys()),
    [selectedMap]
  );
  const selectedProducts = useMemo(
    () => Array.from(selectedMap.values()),
    [selectedMap]
  );

  const pageSelectedCount = useMemo(
    () => pageProducts.filter((product) => selectedIds.has(product.product_id)).length,
    [pageProducts, selectedIds]
  );
  const isAllPageSelected =
    pageProducts.length > 0 && pageSelectedCount === pageProducts.length;
  const isPagePartlySelected =
    pageSelectedCount > 0 && pageSelectedCount < pageProducts.length;

  // 全選択チェックボックスの「一部選択」表示
  useEffect(() => {
    const el = selectAllRef.current;
    if (!el) return;
    el.indeterminate = isPagePartlySelected;
  }, [isPagePartlySelected]);

  // 表示中のページの商品情報が更新されたら、選択済みの内容も最新へ差し替える
  useEffect(() => {
    if (pageProducts.length === 0) return;
    setSelectedMap((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Map(prev);
      pageProducts.forEach((product) => {
        if (next.has(product.product_id) && next.get(product.product_id) !== product) {
          next.set(product.product_id, product);
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [pageProducts]);

  const toggleSelect = (productId: string) => {
    if (disabled) return;
    const found = pageProducts.find((product) => product.product_id === productId);
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else if (found) {
        next.set(productId, found);
      }
      return next;
    });
  };

  // 表示中のページをまとめて選択・解除する
  const toggleSelectAll = () => {
    if (disabled) return;
    const allSelected =
      pageProducts.length > 0 &&
      pageProducts.every((product) => selectedIds.has(product.product_id));
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (allSelected) {
        pageProducts.forEach((product) => next.delete(product.product_id));
      } else {
        pageProducts.forEach((product) => next.set(product.product_id, product));
      }
      return next;
    });
  };

  const clearSelection = () => setSelectedMap(new Map());

  return {
    selectedIds,
    selectedProducts,
    selectedCount: selectedIds.size,
    hasSelection: selectedIds.size > 0,
    pageSelectedCount,
    isAllPageSelected,
    isPagePartlySelected,
    selectAllRef,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
  };
}