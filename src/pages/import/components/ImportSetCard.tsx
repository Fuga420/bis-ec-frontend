import { Link } from "react-router-dom";
import IndeterminateProgressBar from "@/components/base/IndeterminateProgressBar";
import SetImageEditor from "@/pages/import/components/SetImageEditor";
import { inputClass } from "@/pages/register/components/FormField";
import { MAX_AI_ANALYSIS_IMAGES } from "@/pages/products/lib/aiBatch";
import {
  IMPORT_PAYLOAD_MISMATCH_CODE,
  POKECA_RAW_STORAGE_MODE,
  evaluateRejectionRisk,
  sameFiles,
  type ImportMode,
} from "@/pages/import/lib/multiImport";
import type {
  ImportSet,
  ImportSetStatus,
} from "@/pages/import/hooks/useMultiSetImport";

interface ImportSetCardProps {
  index: number;
  set: ImportSet;
  disabled: boolean;
  // 画面モード（従来の画像だけ取込 / ポケカ素地取込）。
  mode: ImportMode;
  onImagesChange: (files: File[]) => void;
  // 仕入台帳の商品番号（任意入力）の変更。文字列のまま扱う。
  onAuctionItemNumberChange: (value: string) => void;
  // ポケカ素地モードの箱番・枝番（必須）の変更。文字列のまま扱う。
  onBoxNumberChange: (value: string) => void;
  onBranchNumberChange: (value: string) => void;
  onRemove: () => void;
  onResend: () => void;
  // success:false のセットで内容を変更した後、新IDでの取り込みに進む前の明示承認。
  onAcknowledgeNewId: (acknowledged: boolean) => void;
  // AI解析に使う画像（最大3枚）の選択切り替え。
  onToggleAiImage: (file: File) => void;
  // AI解析用画像の保存だけを再試行する（商品は作成済み）。
  onRetryAiSelection: () => void;
}

const STATUS_LABELS: Record<ImportSetStatus, string> = {
  idle: "未取り込み",
  processing: "取り込み中",
  success: "下書きで取り込み済み",
  error: "取り込み失敗",
  unknown: "受付状況 不明",
};

const STATUS_STYLES: Record<ImportSetStatus, string> = {
  idle: "tone-neutral",
  processing: "tone-neutral",
  success: "tone-success",
  error: "tone-warning",
  unknown: "tone-warning",
};

export default function ImportSetCard({
  index,
  set,
  disabled,
  mode,
  onImagesChange,
  onAuctionItemNumberChange,
  onBoxNumberChange,
  onBranchNumberChange,
  onRemove,
  onResend,
  onAcknowledgeNewId,
  onToggleAiImage,
  onRetryAiSelection,
}: ImportSetCardProps) {
  const isProcessing = set.status === "processing";
  const isSuccess = set.status === "success";
  const isUnknown = set.status === "unknown";
  const isError = set.status === "error";
  const isIdle = set.status === "idle";

  // 取り込み中・成功・受付不明は編集不可（再送前に内容を変えないため）。
  const editorDisabled = disabled || isProcessing || isSuccess || isUnknown;

  // 送信済み（受付状況が不明 or success:false）＝ペイロードと attempt_id を保持している。
  const hadAttempt = set.retainedPayload !== null && set.attemptId !== null;
  // ポケカ素地モードか（識別情報の項目を切り替える）。
  const isPokeca = mode === POKECA_RAW_STORAGE_MODE;
  // 現在の画像・識別情報（商品番号 or 箱番・枝番）が「送信時の内容」と同一か。
  const identifierUnchanged = isPokeca
    ? (set.attemptBoxNumber ?? "").trim() === set.boxNumber.trim() &&
      (set.attemptBranchNumber ?? "").trim() === set.branchNumber.trim()
    : (set.attemptAuctionNumber ?? "").trim() === set.auctionItemNumber.trim();
  const contentUnchanged =
    sameFiles(set.attemptFiles, set.images) && identifierUnchanged;
  // 識別情報の入力可否（取り込み中・成功・受付不明は変更不可）。
  const identifierInputDisabled = editorDisabled;
  // 「前回の取込結果を確認した」というスタッフ承認が現在の内容に対して有効か。
  const acknowledged = sameFiles(set.newIdAckFiles, set.images);

  const risk = evaluateRejectionRisk(set.errorCode || "");
  const isPayloadMismatch = isError && risk.isPayloadMismatch;

  // 自動照合の結果表示用（商品登録の成否とは別扱い）。
  const autoLink = set.autoLink;
  const autoLinkPending =
    autoLink !== null &&
    (autoLink.status === "error" || autoLink.status === "unsupported");
  const autoLinkBoxClass = autoLink?.linked
    ? "border-primary-200 bg-primary-50"
    : autoLinkPending
      ? "border-background-300 bg-background-50"
      : "border-amber-300 bg-amber-50";
  const autoLinkTextClass = autoLink?.linked
    ? "text-primary-700"
    : autoLinkPending
      ? "text-foreground-700"
      : "text-amber-900";
  const autoLinkIcon = autoLink?.linked
    ? "ri-link"
    : autoLinkPending
      ? "ri-information-line"
      : "ri-error-warning-line";

  // success:false の後に内容を変更して「新しい取り込みID」で取り込もうとしている状態。
  const isNewIdAfterFailure = isError && hadAttempt && !contentUnchanged;
  // 送信時の内容のまま → 同一ID・同一ペイロードで再送できる（冪等・重複しない）。
  const canResendSameId = isError && hadAttempt && contentUnchanged;
  // 送信前に弾かれたローカルなエラー等（まだ一度も送信していない）。
  const isLocalError = isError && !hadAttempt;

  return (
    <div
      className={`ui-card ui-card-hover rounded-lg p-4 ${
        isProcessing ? "ring-2 ring-primary-300" : ""
      }`}
      aria-busy={isProcessing}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-background-100 text-xs font-bold text-foreground-700">
            {index + 1}
          </span>
          <h2 className="text-sm font-bold text-foreground-950">
            商品セット{index + 1}：
            <span className="font-medium text-foreground-600">
              画像{set.images.length}枚
            </span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${
              STATUS_STYLES[set.status]
            }`}
          >
            {isProcessing && (
              <i className="ri-loader-4-line w-3.5 h-3.5 animate-spin flex items-center justify-center"></i>
            )}
            {isSuccess && (
              <i className="ri-checkbox-circle-line w-3.5 h-3.5 flex items-center justify-center"></i>
            )}
            {isError && (
              <i className="ri-error-warning-line w-3.5 h-3.5 flex items-center justify-center"></i>
            )}
            {isUnknown && (
              <i className="ri-question-line w-3.5 h-3.5 flex items-center justify-center"></i>
            )}
            {STATUS_LABELS[set.status]}
          </span>
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled || isProcessing}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-background-300 text-foreground-500 transition-colors hover:bg-background-100 disabled:cursor-not-allowed disabled:opacity-40 md:h-7 md:w-7"
            title="このセットを削除"
          >
            <i className="ri-delete-bin-6-line w-4 h-4 flex items-center justify-center"></i>
          </button>
        </div>
      </div>

      {isPokeca ? (
        /* ポケカ素地モード：仕入台帳の商品番号の代わりに箱番・枝番（どちらも必須）を入力する。 */
        <div className="mt-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`box-number-${set.id}`}
                className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-medium text-foreground-700"
              >
                箱番
                <span
                  className="text-[13px] font-semibold leading-none text-red-500"
                  aria-label="必須"
                >
                  *
                </span>
              </label>
              <input
                id={`box-number-${set.id}`}
                type="text"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                className={`${inputClass} mt-1.5 font-mono`}
                placeholder="例: 042"
                value={set.boxNumber}
                disabled={identifierInputDisabled}
                aria-required="true"
                onChange={(e) => onBoxNumberChange(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor={`branch-number-${set.id}`}
                className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-medium text-foreground-700"
              >
                枝番
                <span
                  className="text-[13px] font-semibold leading-none text-red-500"
                  aria-label="必須"
                >
                  *
                </span>
              </label>
              <input
                id={`branch-number-${set.id}`}
                type="text"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                className={`${inputClass} mt-1.5 font-mono`}
                placeholder="例: 001"
                value={set.branchNumber}
                disabled={identifierInputDisabled}
                aria-required="true"
                onChange={(e) => onBranchNumberChange(e.target.value)}
              />
            </div>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-foreground-400">
            箱番・枝番は文字列としてそのまま送信されます（先頭のゼロも保持）。どちらも必須です。このセット1つが商品1件になります。
          </p>
        </div>
      ) : (
        /* 従来の画像だけ取込：仕入台帳の商品番号（任意入力）。商品ID・メーカー品番・型番とは別項目。 */
        <div className="mt-3">
          <label
            htmlFor={`auction-item-number-${set.id}`}
            className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-medium text-foreground-700"
          >
            仕入台帳の商品番号
            <span className="rounded border border-background-200 bg-background-50 px-1.5 py-0.5 text-[10px] font-medium text-foreground-500">
              任意
            </span>
          </label>
          <input
            id={`auction-item-number-${set.id}`}
            type="text"
            inputMode="text"
            autoComplete="off"
            className={`${inputClass} mt-1.5 font-mono`}
            placeholder="例: 00842-01"
            value={set.auctionItemNumber}
            disabled={identifierInputDisabled}
            onChange={(e) => onAuctionItemNumberChange(e.target.value)}
          />
          <p className="mt-1 text-[11px] leading-relaxed text-foreground-400">
            オークション等の仕入台帳にある商品番号を入力します。先頭のゼロやハイフンはそのまま保存されます（商品ID・メーカー品番・型番とは別項目）。空欄のままでも取り込めます。
          </p>
        </div>
      )}

      <div className="mt-3">
        <SetImageEditor
          images={set.images}
          onChange={onImagesChange}
          disabled={editorDisabled}
          aiSelectedFiles={set.aiSelectedFiles}
          onToggleAiImage={onToggleAiImage}
          aiMaxCount={MAX_AI_ANALYSIS_IMAGES}
          helperText={
            isPokeca
              ? "表の画像を先頭にすると、表が商品一覧のメイン画像になります。裏の画像も忘れずに追加してください。"
              : undefined
          }
        />
      </div>

      {/* 書類（請求書・領収書）：商品への直接アップロード導線は撤去済み。
          仕入書類は独立した書類台帳で取り込み、商品との照合を行う。 */}

      {/* 状態ごとの表示 */}
      {isProcessing && (
        <div
          className="mt-3 rounded-md border border-primary-200 bg-primary-50 px-3 py-2.5"
          role="status"
          aria-live="polite"
        >
          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary-700">
            <i className="ri-loader-4-line w-4 h-4 animate-spin flex items-center justify-center"></i>
            このセットを下書きとして取り込んでいます…
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-foreground-500">
            画像の送信と下書き登録をしています。完了するまでこの画面を開いたままにしてください。
          </p>
          <IndeterminateProgressBar
            label={`商品セット${index + 1}を取り込み中`}
            className="mt-2"
          />
        </div>
      )}

      {isIdle && set.images.length > 0 && (
        <p className="mt-3 flex items-start gap-1.5 rounded-md bg-background-50 px-3 py-2 text-[11px] leading-relaxed text-foreground-500">
          <i className="ri-time-line mt-0.5 w-4 h-4 flex items-center justify-center"></i>
          <span>
            まだ取り込んでいません。「まとめて取り込む」を押すと、このセットが1商品の下書きとして登録されます。
          </span>
        </p>
      )}

      {isSuccess && (
        <div className="mt-3 rounded-md border border-primary-200 bg-primary-50 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-sm font-bold text-primary-700">
            <i className="ri-checkbox-circle-line w-4 h-4 flex items-center justify-center"></i>
            下書きとして取り込みました
          </p>
          {set.productId && (
            <p className="mt-1 text-xs text-foreground-600">
              商品ID：
              <span className="font-mono text-foreground-950">
                {set.productId}
              </span>
            </p>
          )}
          {isPokeca ? (
            <p className="mt-1 text-xs text-foreground-600">
              箱番・枝番：
              <span className="font-mono text-foreground-950">
                {set.boxNumber.trim()} / {set.branchNumber.trim()}
              </span>
            </p>
          ) : (
            <p className="mt-1 text-xs text-foreground-600">
              仕入台帳の商品番号：
              {set.auctionItemNumber.trim() ? (
                <span className="font-mono text-foreground-950">
                  {set.auctionItemNumber.trim()}
                </span>
              ) : (
                <span className="text-foreground-400">未設定</span>
              )}
            </p>
          )}
          <p className="mt-1 text-[11px] text-foreground-500">
            ※ 商品情報（名前・状態・価格など）は未入力です。商品一覧の「一括AI生成」で生成できます。
          </p>
          {set.productId && (
            <Link
              to={`/products/${set.productId}`}
              className="mt-2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-primary-300 bg-white px-3 py-1.5 text-xs font-bold text-primary-700 transition-colors hover:bg-primary-100"
            >
              <i className="ri-article-line w-4 h-4 flex items-center justify-center"></i>
              商品詳細を見る
            </Link>
          )}
        </div>
      )}

      {/* 仕入台帳の商品番号による自動照合の結果（商品登録の成否とは独立して表示）。 */}
      {isSuccess && autoLink && (
        <div className={`mt-3 rounded-md border px-3 py-2.5 ${autoLinkBoxClass}`}>
          <p
            className={`flex items-start gap-1.5 text-xs font-medium ${autoLinkTextClass}`}
          >
            <i className={`mt-0.5 w-4 h-4 flex items-center justify-center ${autoLinkIcon}`}></i>
            <span className="min-w-0 flex-1 break-words">
              {autoLink.message ||
                (autoLink.linked
                  ? "仕入明細を自動照合して紐付けました。"
                  : "仕入明細は自動照合できませんでした。")}
            </span>
          </p>
          {autoLink.needsManualLink && (
            <p className="mt-1 pl-5 text-[11px] leading-relaxed text-foreground-600">
              自動で別の明細を選んだり、既存の紐付けを付け替えたりはしていません。商品詳細の「仕入・書類」タブにある「明細を探して紐付け」から手動で紐付けできます。
            </p>
          )}
          {autoLink.linked && set.productId && (
            <Link
              to={`/products/${set.productId}`}
              className="mt-2 ml-5 inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-primary-300 bg-white px-3 py-1.5 text-xs font-bold text-primary-700 transition-colors hover:bg-primary-100"
            >
              <i className="ri-links-line w-4 h-4 flex items-center justify-center"></i>
              仕入・書類を確認
            </Link>
          )}
        </div>
      )}

      {/* AI解析に使う画像（最大3枚）の保存状況 */}
      {isSuccess && set.aiSelectionStatus === "saving" && (
        <p
          className="mt-3 flex items-center gap-1.5 rounded-md border border-background-200 bg-background-50 px-3 py-2 text-[11px] text-foreground-600"
          role="status"
          aria-live="polite"
        >
          <i className="ri-loader-4-line w-3.5 h-3.5 animate-spin flex items-center justify-center"></i>
          AI解析用の画像を保存しています…
        </p>
      )}

      {isSuccess && set.aiSelectionStatus === "saved" && (
        <div className="mt-3 flex items-start gap-1.5 rounded-md border border-accent-200 bg-accent-50/70 px-3 py-2">
          <i className="ri-sparkling-line mt-0.5 w-3.5 h-3.5 flex items-center justify-center shrink-0 text-accent-600"></i>
          <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-foreground-600">
            AI解析に使う画像を
            <span className="font-bold text-foreground-900">
              {set.aiSelectedFileIds.length}枚
            </span>
            保存しました（保存後に再取得して確認済み）。販売用のメイン画像と画像の並び順は変わっていません。
          </p>
        </div>
      )}

      {isSuccess && set.aiSelectionStatus === "error" && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2.5">
          <p className="flex items-start gap-1.5 text-xs font-medium text-red-800">
            <i className="ri-error-warning-line mt-0.5 w-4 h-4 flex items-center justify-center"></i>
            <span className="min-w-0 flex-1 break-words">
              {set.aiSelectionError ||
                "AI解析用の画像を保存できませんでした。"}
            </span>
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-red-700">
            選択が保存されていないため、この商品は一括AI生成の対象から外しています。保存をやり直すと対象に戻ります（商品はすでに登録済みなので、取り込み直しは行いません）。
          </p>
          <button
            type="button"
            onClick={onRetryAiSelection}
            className="mt-2 inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-800 transition-colors hover:bg-red-100"
          >
            <i className="ri-refresh-line w-4 h-4 flex items-center justify-center"></i>
            AI解析用画像の保存を再試行
          </button>
        </div>
      )}

      {isSuccess && set.aiSelectionStatus === "none" && (
        <p className="mt-3 flex items-start gap-1.5 rounded-md bg-background-50 px-3 py-2 text-[11px] leading-relaxed text-foreground-500">
          <i className="ri-information-line mt-0.5 w-4 h-4 flex items-center justify-center"></i>
          <span>
            AI解析に使う画像を選んでいないため、先頭3枚を使って生成します。特定の画像を使いたい場合は、取り込み前にサムネイルの「AI」で最大
            {MAX_AI_ANALYSIS_IMAGES}枚まで選べます。
          </span>
        </p>
      )}

      {isError && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2.5">
          {/* エラー本体 */}
          <p className="flex items-start gap-1.5 text-xs font-medium text-red-800">
            <i className="ri-error-warning-line mt-0.5 w-4 h-4 flex items-center justify-center"></i>
            <span className="min-w-0 flex-1 break-words">
              {set.errorMessage || "取り込みに失敗しました。"}
              {set.errorCode && !isPayloadMismatch && (
                <span className="ml-1 font-mono text-[11px]">
                  （コード: {set.errorCode}）
                </span>
              )}
            </span>
          </p>

          {/* 同一IDで内容不一致（指紋照合）により中止されたケース */}
          {isPayloadMismatch && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-red-700">
              同じ取り込みID
              <span className="mx-0.5 font-mono">
                （{IMPORT_PAYLOAD_MISMATCH_CODE}）
              </span>
              で内容（画像の順序・内容・ファイル名）が変わっているため中止されました。新しいIDでの自動取り込みは行いません。先に商品一覧で前回の取込結果（重複の有無）を確認してください。
            </p>
          )}

          {/* 送信時の内容のまま → 同一ID・同一ペイロードで再送 */}
          {canResendSameId && (
            <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5">
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-900">
                <i className="ri-information-line mt-0.5 w-4 h-4 flex items-center justify-center"></i>
                <span>
                  Drive保存や本票書込みの「途中」で失敗した可能性があり、<span className="font-bold">前回の試行で商品が作成されている恐れ</span>があります。先に商品一覧で重複がないか確認してください。内容は送信時のままなので、同じ取り込みID・同じ画像で安全に再送できます（同じ商品として扱われます）。
                </span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  <i className="ri-list-check-2 w-4 h-4 flex items-center justify-center"></i>
                  商品一覧で結果を確認
                </Link>
                <button
                  type="button"
                  onClick={onResend}
                  disabled={disabled}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-primary-500 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <i className="ri-refresh-line w-4 h-4 flex items-center justify-center"></i>
                  同じ内容で再送（同一ID）
                </button>
              </div>
            </div>
          )}

          {/* 送信後に内容を変更 → 新ID。重複リスクを表示し、明示承認を必須にする */}
          {isNewIdAfterFailure && (
            <div className="mt-2 rounded-md border border-amber-400 bg-amber-50 px-3 py-2.5">
              <p className="flex items-start gap-1.5 text-xs font-bold text-amber-900">
                <i className="ri-alert-line mt-0.5 w-4 h-4 flex items-center justify-center"></i>
                <span>
                  内容を変更したため、次の取り込みは「新しい取り込みID」で登録されます。
                </span>
              </p>
              {risk.mayHaveCreated && (
                <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
                  前回の試行では Drive 保存や本票書込みの途中で失敗した可能性があり、
                  <span className="font-bold">
                    すでに同じ商品が作成されている恐れ
                  </span>
                  があります。その状態で新しいIDで取り込むと、同じ商品が
                  <span className="font-bold">重複して登録</span>
                  されます。新しいIDでの取り込みは自動では行いません。
                </p>
              )}
              <div className="mt-2">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  <i className="ri-list-check-2 w-4 h-4 flex items-center justify-center"></i>
                  商品一覧で前回の結果を確認
                </Link>
              </div>
              <label className="mt-2.5 flex cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => onAcknowledgeNewId(e.target.checked)}
                  disabled={disabled}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-amber-600"
                />
                <span className="text-[11px] leading-relaxed text-amber-900">
                  前回の取込結果を確認し、重複して登録される可能性を理解しました
                </span>
              </label>
              <button
                type="button"
                onClick={onResend}
                disabled={disabled || !acknowledged || set.images.length === 0}
                className="mt-2 inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-primary-500 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <i className="ri-add-circle-line w-4 h-4 flex items-center justify-center"></i>
                新しいIDで取り込む（重複に注意）
              </button>
            </div>
          )}

          {/* 送信前のローカルエラー等 → 通常の再取り込み */}
          {isLocalError && (
            <button
              type="button"
              onClick={onResend}
              disabled={disabled || set.images.length === 0}
              className="mt-2 inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-800 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <i className="ri-refresh-line w-4 h-4 flex items-center justify-center"></i>
              再取り込み
            </button>
          )}
        </div>
      )}

      {isUnknown && (
        <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5">
          <p className="flex items-start gap-1.5 text-xs font-medium text-amber-900">
            <i className="ri-question-line mt-0.5 w-4 h-4 flex items-center justify-center"></i>
            <span className="min-w-0 flex-1 break-words">
              {set.errorMessage ||
                "受付状況を確認できませんでした。受付済みの可能性があります。"}
            </span>
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-amber-800">
            受付済みか判断できないため、同じ取り込みID・同じ内容（画像の順序・ファイル・枚数）で再送します。
            再送するまでこのセットは編集できません（内容が変わると二重登録や拒否の原因になるため）。
          </p>
          <button
            type="button"
            onClick={onResend}
            disabled={disabled}
            className="mt-2 inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-amber-500 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <i className="ri-refresh-line w-4 h-4 flex items-center justify-center"></i>
            同じ内容で再送
          </button>
        </div>
      )}
    </div>
  );
}