import { useEffect, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface BulkResultModalShellProps {
  /** 見出し要素の id（aria-labelledby 用） */
  labelledBy?: string;
  /**
   * 背景クリック・Esc で閉じる処理。
   * 処理中など閉じてはいけない場合は未指定にする（閉じる操作を無効化する）。
   */
  onClose?: () => void;
  children: ReactNode;
}

// モーダルが複数重なった場合でも、最後の1枚が閉じるまで背景スクロールを止める。
let openModalCount = 0;

/**
 * 一括操作（一括公開・一括アーカイブ）の結果モーダルの共通の枠。
 *
 * ページ内の要素として描画すると、祖先の transform / overflow の影響で
 * 「画面の中央」からずれることがあるため、body 直下へポータルで描画し、
 * 常にビューポート全体に対して中央固定する。
 * 背景の減光を強め、パネルに影と軽い出現アニメーションを付けて、
 * 出現したことが一目で分かるようにしている。
 */
export default function BulkResultModalShell({
  labelledBy,
  onClose,
  children,
}: BulkResultModalShellProps) {
  // 表示中は背景のスクロールを止める（モーダルの位置が動かないようにする）。
  useEffect(() => {
    openModalCount += 1;
    document.body.classList.add("bis-scroll-locked");
    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.classList.remove("bis-scroll-locked");
      }
    };
  }, []);

  // Esc キーで閉じる（閉じてよいモーダルだけ）。
  useEffect(() => {
    if (!onClose) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleOverlayClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onClose) return;
    if (event.target === event.currentTarget) onClose();
  };

  return createPortal(
    <div
      className="bis-result-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onClick={handleOverlayClick}
    >
      <div className="bis-result-panel">{children}</div>
    </div>,
    document.body
  );
}