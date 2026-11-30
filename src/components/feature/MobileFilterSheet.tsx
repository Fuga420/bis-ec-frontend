import { useEffect, type ReactNode } from "react";

interface MobileFilterSheetProps {
  open: boolean;
  onClose: () => void;
  /** パネル見出し（既定は「絞り込み」） */
  title?: string;
  /** 適用中の条件数（0のときは件数を出さない） */
  activeCount: number;
  /** 条件クリア。未指定ならクリア操作を出さない */
  onClear?: () => void;
  /** 絞り込み項目（既存のセレクトをそのまま並べる） */
  children: ReactNode;
}

/**
 * スマートフォン（767px以下）専用の絞り込みパネル。
 *
 * 画面下部から開くシートで、既存の絞り込み項目をそのまま並べるだけの表示部品。
 * 絞り込みの判定・API 呼び出しは各画面が持ち、ここでは持たない。
 * 条件は変更と同時に確定するため、閉じても適用中の条件は保持される。
 * PC（768px以上）では描画しない（各画面の横並びセレクトを使う）。
 */
export default function MobileFilterSheet({
  open,
  onClose,
  title = "絞り込み",
  activeCount,
  onClear,
  children,
}: MobileFilterSheetProps) {
  // 表示中だけ、Escape で閉じる・背景スクロールを止める。
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="閉じる"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/40"
      />
      <div className="absolute inset-x-0 bottom-0 flex max-h-[80dvh] flex-col rounded-t-lg border-t border-background-200 bg-white">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-background-200 px-4 py-2">
          <p className="min-w-0 truncate text-[14px] font-semibold text-foreground-950">
            {title}
            {activeCount > 0 && (
              <span className="admin-numeric ml-1.5 font-medium text-foreground-500">
                {activeCount}
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="絞り込みを閉じる"
            className="bis-icon-btn shrink-0"
          >
            <i className="ri-close-line"></i>
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {children}
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-background-200 px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              disabled={activeCount === 0}
              className="bis-btn bis-btn-secondary flex-1"
            >
              条件をクリア
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="bis-btn bis-btn-primary flex-1"
          >
            表示
          </button>
        </div>
      </div>
    </div>
  );
}