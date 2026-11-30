import type { BulkImportPrecheckResult } from "../lib/bulkImportJob";

interface StepPrecheckProps {
  loadState: "loading" | "success" | "error";
  result: BulkImportPrecheckResult | null;
  errorMessage: string;
  onReload: () => void;
  onBack: () => void;
  onStart: () => void;
  isStarting: boolean;
  startError: string;
}

function FileList({ files, tone }: { files: string[]; tone: "warn" | "muted" }) {
  if (files.length === 0) return null;
  return (
    <ul
      className={`mt-1.5 max-h-[180px] overflow-y-auto rounded-md border px-2.5 py-2 ${
        tone === "warn"
          ? "border-amber-200 bg-amber-50/60"
          : "border-background-200 bg-background-50"
      }`}
    >
      {files.map((file) => (
        <li
          key={file}
          className={`truncate py-0.5 font-mono text-[11.5px] ${
            tone === "warn" ? "text-amber-900" : "text-foreground-600"
          }`}
          title={file}
        >
          {file}
        </li>
      ))}
    </ul>
  );
}

export default function StepPrecheck({
  loadState,
  result,
  errorMessage,
  onReload,
  onBack,
  onStart,
  isStarting,
  startError,
}: StepPrecheckProps) {
  if (loadState === "loading") {
    return (
      <div className="ui-card flex items-center justify-center gap-2 rounded-lg px-6 py-14 text-[12px] text-foreground-500">
        <i className="ri-loader-4-line flex h-4 w-4 animate-spin items-center justify-center text-[15px]"></i>
        フォルダを確認しています
      </div>
    );
  }

  if (loadState === "error" || !result) {
    return (
      <div className="ui-card flex flex-col items-center gap-3 rounded-lg px-6 py-12 text-center">
        <i className="ri-error-warning-line text-[22px] text-amber-500"></i>
        <p className="text-[13px] font-medium text-foreground-800">
          事前チェックに失敗しました
        </p>
        {errorMessage && (
          <p className="max-w-lg break-words text-[11.5px] leading-relaxed text-amber-800">
            {errorMessage}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onBack} className="bis-btn bis-btn-secondary">
            戻る
          </button>
          <button type="button" onClick={onReload} className="bis-btn bis-btn-primary">
            再試行
          </button>
        </div>
      </div>
    );
  }

  const stats = [
    { label: "総ファイル数", value: result.totalFilesCount, tone: "" },
    { label: "取込対象", value: result.targetCount, tone: "" },
    { label: "取込済み", value: result.alreadyImportedCount, tone: "text-foreground-600" },
    {
      label: "形式外れ",
      value: result.invalidFiles.length,
      tone: result.invalidFiles.length > 0 ? "text-amber-700" : "",
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="ui-card rounded-lg p-4 md:p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-md bg-background-100 px-3 py-2">
              <p className="text-[11px] leading-none text-foreground-500">
                {stat.label}
              </p>
              <p
                className={`admin-numeric mt-1.5 text-[18px] font-semibold leading-none ${
                  stat.tone || "text-foreground-950"
                }`}
              >
                {stat.value.toLocaleString("ja-JP")}
                <span className="ml-0.5 text-[11px] font-normal text-foreground-400">
                  件
                </span>
              </p>
            </div>
          ))}
        </div>

        {result.invalidFiles.length > 0 && (
          <div className="mt-3">
            <p className="text-[12px] font-medium text-foreground-700">
              形式外れのファイル
            </p>
            <FileList files={result.invalidFiles} tone="warn" />
            <p className="mt-1.5 text-[11px] leading-relaxed text-foreground-500">
              形式外れのファイルは取り込まれません。このまま進めると、形式に合うファイルだけが取り込まれます。
            </p>
          </div>
        )}

        {result.alreadyImportedFiles.length > 0 && (
          <details className="group mt-3">
            <summary className="flex cursor-pointer list-none items-center gap-1 text-[12px] font-medium text-foreground-700 [&::-webkit-details-marker]:hidden">
              <i className="ri-arrow-right-s-line flex h-4 w-4 items-center justify-center transition-transform group-open:rotate-90"></i>
              取込済みのファイル（{result.alreadyImportedFiles.length}件）
            </summary>
            <FileList files={result.alreadyImportedFiles} tone="muted" />
          </details>
        )}

        {result.targetCount === 0 && (
          <p className="mt-3 flex items-start gap-1.5 rounded-md bg-background-50 px-3 py-2 text-[11.5px] leading-relaxed text-foreground-600">
            <i className="ri-information-line mt-0.5 flex h-4 w-4 items-center justify-center"></i>
            取り込み対象のファイルがありません。フォルダと解析ルールを確認してください。
          </p>
        )}

        {startError && (
          <p className="mt-3 break-words rounded-md bg-red-50 px-3 py-2 text-[11.5px] leading-relaxed text-red-700">
            {startError}
          </p>
        )}
      </div>

      <div className="flex justify-between gap-2">
        <button type="button" onClick={onBack} className="bis-btn bis-btn-secondary">
          戻る
        </button>
        <button
          type="button"
          onClick={onStart}
          disabled={isStarting || result.targetCount === 0}
          className="bis-btn bis-btn-primary"
        >
          {isStarting ? (
            <>
              <i className="ri-loader-4-line animate-spin"></i>
              開始中...
            </>
          ) : (
            "取り込みを開始"
          )}
        </button>
      </div>
    </div>
  );
}