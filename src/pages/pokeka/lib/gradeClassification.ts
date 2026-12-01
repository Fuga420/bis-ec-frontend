import type { AdminProduct, PokemonCardData } from "@/pages/products/types";

/**
 * ポケカのグレード分類。
 *
 * 一覧API（mode=admin）の各商品に、ポケモンカードカテゴリのみ pokemon_card が付く。
 * その値だけで判定し、推測でどちらの区分にも振り分けない。
 *
 *   グレードあり: pokemon_card があり、grading_status が graded または authenticated
 *   グレードなし: それ以外（pokemon_card が無い／ungraded）
 */

/** グレード（鑑定済み）として扱う鑑定状態。 */
const GRADED_STATUSES: ReadonlyArray<PokemonCardData["grading_status"]> = [
  "graded",
  "authenticated",
];

/** グレードありの商品かどうか。 */
export function isGradedPokecaProduct(product: {
  pokemon_card?: PokemonCardData | null;
}): boolean {
  const card = product.pokemon_card;
  if (!card) return false;
  return GRADED_STATUSES.includes(card.grading_status);
}

/** グレードあり／なしに振り分ける（分類条件は isGradedPokecaProduct の1か所だけ）。 */
export function splitPokecaByGrade(products: AdminProduct[]): {
  graded: AdminProduct[];
  ungraded: AdminProduct[];
} {
  const graded: AdminProduct[] = [];
  const ungraded: AdminProduct[] = [];
  products.forEach((product) => {
    if (isGradedPokecaProduct(product)) graded.push(product);
    else ungraded.push(product);
  });
  return { graded, ungraded };
}

/**
 * 一覧の検索に使う認証番号。鑑定情報が無い商品は空文字。
 * 数字だけとは限らない（VSSの番号など）ため、そのまま文字列として扱う。
 */
export function readCertificationNumber(product: {
  pokemon_card?: PokemonCardData | null;
}): string {
  const card = product.pokemon_card;
  if (!card) return "";
  return (card.certification_number ?? "").trim();
}

/** 一覧に出す鑑定情報。値が無い項目は空文字のまま（記号を補わない）。 */
export interface PokecaGradeInfo {
  /** 鑑定機関（PSA / VSS など） */
  grader: string;
  /** グレード値（graded のときだけ値がある。authenticated は空） */
  grade: string;
  /** 認証番号 */
  certificationNumber: string;
  status: PokemonCardData["grading_status"];
  /** 鑑定済み（authenticated）かどうか。グレード値が無いことを画面で区別する。 */
  isAuthenticatedOnly: boolean;
}

export function readGradeInfo(product: {
  pokemon_card?: PokemonCardData | null;
}): PokecaGradeInfo | null {
  const card = product.pokemon_card;
  if (!card || !isGradedPokecaProduct(product)) return null;
  const grader = (card.grader ?? "").trim();
  const grade = (card.grade ?? "").trim();
  return {
    grader,
    grade,
    certificationNumber: (card.certification_number ?? "").trim(),
    status: card.grading_status,
    isAuthenticatedOnly: card.grading_status === "authenticated",
  };
}

/**
 * 鑑定情報の表示ラベル。
 * graded は「PSA 10」、authenticated（グレード値なし）は「VSS 鑑定済み」。
 * 機関名が無い場合は機関名を省き、状態だけを出す（推測で機関名を補わない）。
 */
export function formatGradeLabel(info: PokecaGradeInfo | null): string {
  if (!info) return "";
  if (info.grade) {
    return info.grader ? `${info.grader} ${info.grade}` : info.grade;
  }
  if (info.grader) return `${info.grader} 鑑定済み`;
  return "鑑定済み";
}

/** 一覧の絞り込みに使う鑑定機関の選択肢（多い順・空は除外）。 */
export function collectGraderOptions(products: AdminProduct[]): string[] {
  const counts = new Map<string, number>();
  products.forEach((product) => {
    const info = readGradeInfo(product);
    if (!info?.grader) return;
    counts.set(info.grader, (counts.get(info.grader) ?? 0) + 1);
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"))
    .map(([grader]) => grader);
}