import "./galleryFeaturedToggle.css";

interface GalleryFeaturedToggleProps {
  checked: boolean;
  /** 行全体の操作ロック（一括処理中など） */
  disabled?: boolean;
  /** この行の保存中 */
  saving?: boolean;
  /** 保存に失敗した理由（成功時は空文字） */
  errorMessage?: string;
  /** 商品名（読み上げ用ラベルに使う） */
  productName: string;
  onToggle: () => void;
}

/**
 * 「ギャラリーに表示」の行内スイッチ。
 *
 * 行全体が商品詳細へのリンクのため、スイッチはリンクの外側に置く前提。
 * 保存中は操作できず、失敗時はその場に短い注意書きを出す。
 */
export default function GalleryFeaturedToggle({
  checked,
  disabled = false,
  saving = false,
  errorMessage = "",
  productName,
  onToggle,
}: GalleryFeaturedToggleProps) {
  const isDisabled = disabled || saving;
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={`${productName} をギャラリーに表示`}
        disabled={isDisabled}
        onClick={onToggle}
        title={
          checked
            ? "ギャラリーに展示しています（クリックで外す）"
            : "ギャラリーに展示していません（クリックで展示する）"
        }
        className="gallery-toggle-btn inline-flex cursor-pointer items-center gap-1.5 rounded-md disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className={`gallery-toggle-track relative inline-flex h-[18px] w-[32px] shrink-0 items-center rounded-full transition-colors ${
            checked ? "is-on" : "bg-background-300"
          }`}
        >
          <span
            className={`gallery-toggle-knob absolute top-[2px] h-[14px] w-[14px] rounded-full transition-transform duration-150 ${
              checked ? "translate-x-[16px]" : "translate-x-[2px]"
            }`}
          ></span>
        </span>
        <span
          className={`whitespace-nowrap text-[10px] leading-none ${
            checked
              ? "font-semibold text-foreground-900"
              : "font-medium text-foreground-500"
          }`}
        >
          ギャラリーに表示
        </span>
      </button>
      {saving && (
        <span className="inline-flex items-center gap-1 text-[10px] leading-none text-foreground-400">
          <i className="ri-loader-4-line flex h-3 w-3 animate-spin items-center justify-center text-[11px]"></i>
          保存中
        </span>
      )}
      {!saving && errorMessage && (
        <span
          className="inline-flex items-center gap-1 text-[10px] leading-none text-red-700"
          title={errorMessage}
        >
          <i className="ri-error-warning-line flex h-3 w-3 items-center justify-center text-[11px]"></i>
          保存に失敗
        </span>
      )}
    </span>
  );
}