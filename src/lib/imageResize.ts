// 商品画像をブラウザ側で縮小・再エンコードする共通ヘルパー。
// 目的：高解像度の写真（1枚5MB超・送信合計サイズ過大）を送信前に軽くする。
//
// 仕様：
// - 長辺が 1,600px を超える場合は長辺 1,600px に縮小する（拡大はしない）。
// - JPEG 品質 0.8 で再エンコードする。PNG / WebP も JPEG に変換する。
// - 長辺 1,600px 以下かつ JPEG のファイルは元のまま返す（再エンコードしない）。
// - ファイル名は元の名前を維持し、JPEG 化した場合だけ拡張子を .jpg に変える。
// - 失敗した場合は元のファイルをそのまま返す（アップロード自体は止めない）。

/** 縮小後の長辺の上限（px）。 */
export const IMAGE_RESIZE_MAX_EDGE = 1600;

/** 再エンコード時の JPEG 品質。 */
export const IMAGE_RESIZE_JPEG_QUALITY = 0.8;

// 変換対象の形式。これ以外（GIF など）は既存の受け入れ条件の判定に任せるため触らない。
const RESIZABLE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * ファイル名の拡張子を .jpg に置き換える。拡張子が無い場合はそのまま付け足す。
 * 例："photo.PNG" → "photo.jpg" / "scan" → "scan.jpg"
 */
export function toJpegFileName(name: string): string {
  const trimmed = name.trim();
  const dotIndex = trimmed.lastIndexOf(".");
  const base =
    dotIndex > 0 ? trimmed.slice(0, dotIndex) : trimmed || "image";
  return `${base}.jpg`;
}

function canUseCanvas(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof createImageBitmap === "function" &&
    typeof HTMLCanvasElement !== "undefined" &&
    typeof HTMLCanvasElement.prototype.toBlob === "function"
  );
}

/**
 * 送信前に画像をリサイズする。失敗時は元の File をそのまま返す。
 * 呼び出し側は戻り値に対して既存の受け入れ条件（形式・サイズ・枚数）を判定すること。
 */
export async function resizeImageForUpload(file: File): Promise<File> {
  try {
    if (!RESIZABLE_TYPES.includes(file.type)) return file;
    if (!canUseCanvas()) return file;

    const bitmap = await createImageBitmap(file);
    try {
      const sourceWidth = bitmap.width;
      const sourceHeight = bitmap.height;
      if (!sourceWidth || !sourceHeight) return file;

      const longEdge = Math.max(sourceWidth, sourceHeight);
      const needsResize = longEdge > IMAGE_RESIZE_MAX_EDGE;
      // JPEG かつ縮小不要なら再エンコードしない。
      if (!needsResize && file.type === "image/jpeg") return file;

      const scale = needsResize ? IMAGE_RESIZE_MAX_EDGE / longEdge : 1;
      const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
      const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      // JPEG は透過を持てないため、透過部分は白で埋める。
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(
          (result) => resolve(result),
          "image/jpeg",
          IMAGE_RESIZE_JPEG_QUALITY
        );
      });
      if (!blob) return file;

      return new File([blob], toJpegFileName(file.name), {
        type: "image/jpeg",
        lastModified: file.lastModified,
      });
    } finally {
      bitmap.close();
    }
  } catch {
    // リサイズに失敗してもアップロードは止めない（元のファイルをそのまま送る）。
    return file;
  }
}

/** 複数枚をまとめてリサイズする（順序は維持）。 */
export async function resizeImagesForUpload(files: File[]): Promise<File[]> {
  return Promise.all(files.map((file) => resizeImageForUpload(file)));
}