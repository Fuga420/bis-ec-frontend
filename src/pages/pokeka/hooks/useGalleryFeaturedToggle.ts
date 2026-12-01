import { useCallback, useRef, useState } from "react";
import type { AdminProduct } from "@/pages/products/types";
import { saveGalleryFeatured } from "../lib/galleryFeatured";

/** 一覧コンポーネントへ渡す、ギャラリー掲載トグルの操作一式。 */
export interface GalleryFeaturedToggleState {
  /** いま表示すべき状態（保存した変更があればそれを優先する）。 */
  isOn: (product: AdminProduct) => boolean;
  /** 保存中かどうか（保存中はその行のトグルを操作できない）。 */
  isSaving: (productId: string) => boolean;
  /** 保存に失敗した理由（成功していれば空文字）。 */
  getError: (productId: string) => string;
  /** トグルを切り替えて保存する。失敗したら元の状態に戻す。 */
  toggle: (product: AdminProduct) => void;
}

function readInitialValue(product: AdminProduct): boolean {
  return product.gallery_featured === true;
}

/**
 * 一覧の行内で「ギャラリーに展示する」を切り替えるための状態管理。
 *
 * - 一覧の再読み込みは行わず、行ごとの変更値だけを保持する
 *   （行が消えたり、並び順・ページングが変わらないようにするため）。
 * - 切り替えた直後に表示を反映して保存し、失敗したら元の値へ戻す。
 * - 保存中の二重送信は、同じ商品IDの処理中フラグで防ぐ。
 */
export function useGalleryFeaturedToggle(): GalleryFeaturedToggleState {
  // 変更した商品だけの値。未変更の商品は一覧APIの gallery_featured を使う。
  const [values, setValues] = useState<Record<string, boolean>>({});
  const [savingIds, setSavingIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const inFlightRef = useRef<Set<string>>(new Set());

  const resolveValue = useCallback(
    (product: AdminProduct): boolean => {
      const id = product.product_id;
      if (Object.prototype.hasOwnProperty.call(values, id)) {
        return values[id];
      }
      return readInitialValue(product);
    },
    [values]
  );

  const isSaving = useCallback(
    (productId: string) => savingIds.includes(productId),
    [savingIds]
  );

  const getError = useCallback(
    (productId: string) => errors[productId] ?? "",
    [errors]
  );

  const toggle = useCallback(
    async (product: AdminProduct) => {
      const id = product.product_id;
      if (inFlightRef.current.has(id)) return;

      const current = Object.prototype.hasOwnProperty.call(values, id)
        ? values[id]
        : readInitialValue(product);
      const next = !current;

      inFlightRef.current.add(id);
      setSavingIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      setErrors((prev) => {
        if (!(id in prev)) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      // 先に表示を切り替え、保存に失敗したときだけ元へ戻す。
      setValues((prev) => ({ ...prev, [id]: next }));

      try {
        await saveGalleryFeatured(product, next);
      } catch (err) {
        setValues((prev) => ({ ...prev, [id]: current }));
        setErrors((prev) => ({
          ...prev,
          [id]:
            err instanceof Error && err.message
              ? err.message
              : "ギャラリー掲載の保存に失敗しました",
        }));
      } finally {
        inFlightRef.current.delete(id);
        setSavingIds((prev) => prev.filter((value) => value !== id));
      }
    },
    [values]
  );

  return {
    isOn: resolveValue,
    isSaving,
    getError,
    toggle: (product) => {
      void toggle(product);
    },
  };
}