interface ProductSearchFieldProps {
  value: string;
  onChange: (next: string) => void;
  /** 検索を確定する（検索ボタンの押下・Enter キー）。入力中は呼ばれない。 */
  onSubmit: () => void;
  /**
   * クリア操作。未指定の場合は入力を空にするだけ。
   * 一覧側では「未検索状態（全件表示）に戻す」処理を渡す。
   */
  onClear?: () => void;
  placeholder: string;
  ariaLabel: string;
  disabled?: boolean;
  /** クリア操作の読み上げラベル（省略時は既定文言） */
  clearLabel?: string;
  /** 検索ボタンの表示ラベル（省略時は「検索」） */
  submitLabel?: string;
}

/**
 * 商品一覧・Pokémon Card・カテゴリ別一覧で共通に使う検索入力欄。
 *
 * 入力中は検索を実行せず、検索ボタンの押下または Enter キーで確定する
 * （入力のたびに通信・絞り込みが走る状態を避ける）。クリアは即時に全件表示へ戻す。
 *
 * 見た目は BIS デザインシステムのフォーム仕様（.bis-field: 高さ40px・角丸8px・
 * 枠線1px・文字14px）に従い、検索欄用の左アイコン余白（.bis-field-search）と
 * クリア操作（.bis-field-clear）を組み合わせるだけの小さな表示部品。
 * 検索条件・API呼び出しなどの処理は各画面側が持ち、ここでは持たない。
 */
export default function ProductSearchField({
  value,
  onChange,
  onSubmit,
  onClear,
  placeholder,
  ariaLabel,
  disabled = false,
  clearLabel = "検索文字列をクリア",
  submitLabel = "検索",
}: ProductSearchFieldProps) {
  const handleClear = () => {
    if (onClear) {
      onClear();
      return;
    }
    onChange("");
  };

  return (
    <div className="flex w-full min-w-0 items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <i
          className="ri-search-line pointer-events-none absolute left-3 top-1/2 flex h-4 w-4 -translate-y-1/2 items-center justify-center text-[14px] text-foreground-400"
          aria-hidden="true"
        ></i>
        <input
          type="text"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            // Enter は検索の確定だけに使う（フォーム送信や改行を発生させない）
            event.preventDefault();
            onSubmit();
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="bis-field bis-field-search w-full"
        />
        {value !== "" && (
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled}
            aria-label={clearLabel}
            className="bis-field-clear absolute right-1 top-1/2 -translate-y-1/2"
          >
            <i
              className="ri-close-line flex h-3.5 w-3.5 items-center justify-center text-[13px]"
              aria-hidden="true"
            ></i>
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onSubmit}
        disabled={disabled}
        className="bis-btn bis-btn-secondary shrink-0 px-3"
      >
        {submitLabel}
      </button>
    </div>
  );
}