import { useEffect, useMemo, useRef, useState } from "react";
import {
  IMPORT_ALLOWED_IMAGE_TYPES,
  IMPORT_MAX_IMAGE_SIZE,
  IMPORT_MAX_IMAGES,
} from "@/pages/import/lib/multiImport";
import { resizeImagesForUpload } from "@/lib/imageResize";

interface SetImageEditorProps {
  images: File[];
  onChange: (files: File[]) => void;
  // 取り込み中・成功・受付不明のセットは編集させない（再送前に内容を変えないため）。
  disabled?: boolean;
  error?: string;
  // AI解析に使う画像（最大3枚）。未選択なら先頭3枚が使われる。
  aiSelectedFiles?: File[];
  onToggleAiImage?: (file: File) => void;
  aiMaxCount?: number;
  // モード固有の短い案内（ポケカ素地モードの表裏画像の説明など）。
  helperText?: string;
}

/**
 * 1商品セット分の画像を編集する。
 * 画面の並び順がそのまま送信順になり、先頭がメイン画像になる。
 * 画像0枚のときは広いドロップエリア、追加後はサムネイルのグリッドを表示する。
 * 追加 / 並べ替え / 削除 / メイン画像変更 ができる（検証・上限は従来どおり）。
 */
export default function SetImageEditor({
  images,
  onChange,
  disabled = false,
  error,
  aiSelectedFiles = [],
  onToggleAiImage,
  aiMaxCount = 3,
  helperText,
}: SetImageEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState("");

  // 連続追加でも枚数の判定がずれないよう、最新の選択内容を同期的に参照する。
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  const previews = useMemo(
    () => images.map((f) => URL.createObjectURL(f)),
    [images]
  );

  useEffect(() => {
    const urls = previews;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [previews]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || disabled) return;
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    // 対応形式の判定は元のファイルで行う（非対応形式を勝手に JPEG 化しない）。
    const wrongType = incoming.filter(
      (f) => !IMPORT_ALLOWED_IMAGE_TYPES.includes(f.type)
    );
    if (wrongType.length > 0) {
      setLocalError(
        "対応していない画像形式があります（JPG / PNG / WEBP のみ）。"
      );
      return;
    }

    const remaining = IMPORT_MAX_IMAGES - imagesRef.current.length;
    if (remaining <= 0) {
      setLocalError(`1セットに取り込める画像は最大${IMPORT_MAX_IMAGES}枚です。`);
      return;
    }

    // 送信前にリサイズする（失敗時は元のファイルがそのまま返る）。
    const resized = await resizeImagesForUpload(incoming);

    // サイズ上限の最終判定はリサイズ後のファイルに対して行う。
    const oversize = resized.filter((f) => f.size > IMPORT_MAX_IMAGE_SIZE);
    if (oversize.length > 0) {
      setLocalError("1枚あたり5MBを超える画像は取り込めません。");
      return;
    }

    const current = imagesRef.current;
    const next = [...current, ...resized].slice(0, IMPORT_MAX_IMAGES);
    imagesRef.current = next;
    onChange(next);
    setLocalError(
      resized.length > IMPORT_MAX_IMAGES - current.length
        ? `1セットに取り込める画像は最大${IMPORT_MAX_IMAGES}枚です。`
        : ""
    );
  };

  const openPicker = () => {
    if (disabled) return;
    inputRef.current?.click();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    handleFiles(e.dataTransfer.files);
  };

  const removeImage = (index: number) => {
    if (disabled) return;
    setLocalError("");
    onChange(images.filter((_, i) => i !== index));
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    if (disabled) return;
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  const setMainImage = (index: number) => {
    if (disabled || index <= 0) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.unshift(moved);
    onChange(next);
  };

  const message = error || localError;
  const isEmpty = images.length === 0;
  const canAddMore = !disabled && images.length < IMPORT_MAX_IMAGES;

  const dragHandlers = {
    onDragOver: (e: React.DragEvent) => {
      if (disabled) return;
      e.preventDefault();
      setIsDragging(true);
    },
    onDragLeave: () => setIsDragging(false),
    onDrop: handleDrop,
  };

  return (
    <div className="flex flex-col gap-2">
      {helperText && (
        <p className="flex items-start gap-1.5 rounded-md bg-background-50 px-2.5 py-2 text-[11px] leading-relaxed text-foreground-600">
          <i className="ri-information-line mt-0.5 w-3.5 h-3.5 shrink-0 flex items-center justify-center text-foreground-400"></i>
          <span className="min-w-0 flex-1">{helperText}</span>
        </p>
      )}
      {isEmpty ? (
        // 画像0枚：横幅いっぱいのドロップエリア
        disabled ? (
          <div className="flex min-h-[180px] w-full items-center justify-center rounded-lg border-2 border-dashed border-background-300 bg-background-50 text-xs text-foreground-400">
            画像は登録されていません。
          </div>
        ) : (
          <div
            {...dragHandlers}
            onClick={openPicker}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openPicker();
              }
            }}
            className={`flex min-h-[180px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors ${
              isDragging
                ? "border-primary-400 bg-primary-50"
                : "border-background-400 bg-white hover:border-primary-300 hover:bg-background-50"
            }`}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-background-100">
              <i className="ri-image-add-line text-2xl text-foreground-400"></i>
            </span>
            <p className="mt-1 text-sm font-medium text-foreground-800">
              画像をドラッグ＆ドロップ
            </p>
            <p className="text-xs text-foreground-500">
              またはクリックしてファイルを選択
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openPicker();
              }}
              className="mt-2 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-background-400 bg-white px-4 py-2 text-sm font-medium text-foreground-700 transition-colors hover:border-primary-400 hover:bg-primary-50 hover:text-primary-700"
            >
              <i className="ri-upload-2-line w-4 h-4 flex items-center justify-center"></i>
              画像を選択
            </button>
            <p className="mt-2 text-[11px] leading-relaxed text-foreground-400">
              画像1〜{IMPORT_MAX_IMAGES}枚・1枚5MBまで（JPG / PNG / WEBP）
              <br className="hidden sm:block" />
              1枚目がメイン画像になります
            </p>
          </div>
        )
      ) : (
        // 画像追加済み：サムネイルのグリッド
        <div
          {...dragHandlers}
          className={`rounded-lg border p-2 transition-colors ${
            isDragging
              ? "border-primary-400 bg-primary-50"
              : "border-transparent"
          }`}
        >
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {images.map((file, index) => (
              <div
                key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                className="group relative aspect-square overflow-hidden rounded-lg border border-background-300 bg-background-100"
              >
                <img
                  src={previews[index]}
                  alt={`商品画像 ${index + 1}`}
                  className="h-full w-full object-cover object-top"
                />
                {index === 0 && (
                  <span className="absolute left-1 top-1 rounded bg-primary-500 px-1.5 py-0.5 text-[10px] font-bold text-background-50">
                    メイン
                  </span>
                )}
                {onToggleAiImage && (
                  <button
                    type="button"
                    onClick={() => onToggleAiImage(file)}
                    disabled={disabled}
                    aria-pressed={aiSelectedFiles.includes(file)}
                    title={
                      aiSelectedFiles.includes(file)
                        ? "AI解析に使う画像から外す"
                        : "この画像をAI解析に使う"
                    }
                    className={`absolute right-1 top-1 flex h-5 items-center justify-center rounded px-1.5 text-[10px] font-bold transition-colors ${
                      aiSelectedFiles.includes(file)
                        ? "bg-accent-500 text-background-50"
                        : "bg-white/90 text-foreground-600 hover:bg-white"
                    } ${disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                  >
                    AI
                  </button>
                )}
                {!disabled && (
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-0.5 bg-black/50 px-1 py-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveImage(index, -1)}
                        disabled={index === 0}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-background-50 transition-colors hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-30 md:h-5 md:w-5"
                        title="前へ移動"
                      >
                        <i className="ri-arrow-left-s-line text-[12px]"></i>
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(index, 1)}
                        disabled={index === images.length - 1}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-background-50 transition-colors hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-30 md:h-5 md:w-5"
                        title="後へ移動"
                      >
                        <i className="ri-arrow-right-s-line text-[12px]"></i>
                      </button>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setMainImage(index)}
                        disabled={index === 0}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-background-50 transition-colors hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-30 md:h-5 md:w-5"
                        title="メイン画像にする"
                      >
                        <i className="ri-star-line text-[12px]"></i>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-background-50 transition-colors hover:bg-white/25 md:h-5 md:w-5"
                        title="削除"
                      >
                        <i className="ri-close-line text-[12px]"></i>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {canAddMore && (
              <button
                type="button"
                onClick={openPicker}
                className="flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-dashed border-background-400 bg-white transition-colors hover:border-primary-400 hover:bg-primary-50"
              >
                <i className="ri-add-line text-xl text-foreground-400"></i>
                <span className="text-[10px] text-foreground-500">追加</span>
              </button>
            )}
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {!isEmpty && (
        <p className="text-[11px] text-foreground-400">
          画像 {images.length} / {IMPORT_MAX_IMAGES}枚・ドラッグ＆ドロップ可・
          <span className="text-foreground-500">1枚目がメイン画像</span>
          （JPG / PNG / WEBP・1枚5MBまで）
        </p>
      )}
      {onToggleAiImage && !isEmpty && (
        <p className="flex flex-wrap items-center gap-1.5 text-[11px] leading-relaxed text-foreground-500">
          <span className="inline-flex items-center gap-1 rounded bg-accent-100 px-1.5 py-0.5 text-[10px] font-bold text-accent-900">
            AI
          </span>
          <span>
            AI解析に使う画像 {aiSelectedFiles.length} / {aiMaxCount}枚
            {aiSelectedFiles.length === 0
              ? "（未選択のときは先頭3枚を使用します）"
              : ""}
          </span>
        </p>
      )}
      {message && (
        <p className="flex items-center gap-1 text-xs text-red-600">
          <i className="ri-error-warning-line w-4 h-4 flex items-center justify-center"></i>
          {message}
        </p>
      )}
    </div>
  );
}