import type { BulkImportKind } from "../lib/bulkImportJob";
import { BULK_IMPORT_KIND_LABELS } from "../lib/bulkImportJob";

interface StepFolderProps {
  folderInput: string;
  onFolderInputChange: (value: string) => void;
  importKind: BulkImportKind;
  onImportKindChange: (value: BulkImportKind) => void;
  storagePrefix: string;
  onStoragePrefixChange: (value: string) => void;
  onNext: () => void;
}

const KIND_OPTIONS: BulkImportKind[] = ["single", "quantity"];

export default function StepFolder({
  folderInput,
  onFolderInputChange,
  importKind,
  onImportKindChange,
  storagePrefix,
  onStoragePrefixChange,
  onNext,
}: StepFolderProps) {
  const canProceed = folderInput.trim() !== "";

  return (
    <div className="ui-card rounded-lg p-4 md:p-5">
      <div className="flex flex-col gap-4">
        <div>
          <label
            htmlFor="bulk-import-folder"
            className="text-[12px] font-medium text-foreground-700"
          >
            DriveフォルダのURLまたはフォルダID
          </label>
          <input
            id="bulk-import-folder"
            type="text"
            value={folderInput}
            onChange={(event) => onFolderInputChange(event.target.value)}
            placeholder="https://drive.google.com/drive/folders/..."
            autoComplete="off"
            spellCheck={false}
            className="bis-field mt-1.5 w-full"
          />
        </div>

        <div>
          <p className="text-[12px] font-medium text-foreground-700">取り込み種別</p>
          <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-background-100 p-1">
            {KIND_OPTIONS.map((kind) => {
              const active = importKind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onImportKindChange(kind)}
                  aria-pressed={active}
                  className={`h-8 cursor-pointer whitespace-nowrap rounded-full px-4 text-[12.5px] transition-colors ${
                    active
                      ? "bg-white font-semibold text-foreground-950"
                      : "font-medium text-foreground-600 hover:text-foreground-900"
                  }`}
                >
                  {BULK_IMPORT_KIND_LABELS[kind]}
                </button>
              );
            })}
          </div>
        </div>

        {importKind === "single" && (
          <div>
            <label
              htmlFor="bulk-import-storage-prefix"
              className="text-[12px] font-medium text-foreground-700"
            >
              保管場所プレフィックス
              <span className="ml-1.5 text-[11px] font-normal text-foreground-400">
                任意
              </span>
            </label>
            <input
              id="bulk-import-storage-prefix"
              type="text"
              value={storagePrefix}
              onChange={(event) => onStoragePrefixChange(event.target.value)}
              placeholder="旧裏ストレージ"
              autoComplete="off"
              className="bis-field mt-1.5 w-full"
            />
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onNext}
            disabled={!canProceed}
            className="bis-btn bis-btn-primary"
          >
            次へ
            <i className="ri-arrow-right-line"></i>
          </button>
        </div>
      </div>
    </div>
  );
}