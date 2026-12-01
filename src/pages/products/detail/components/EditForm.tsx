import { useMemo, useState } from "react";
import FormField, { inputClass } from "@/pages/register/components/FormField";
import FormSection from "@/pages/register/components/FormSection";
import SneakerFields, {
  type SneakerValues,
} from "@/pages/register/components/SneakerFields";
import JewelryFields, {
  type JewelryValues,
} from "@/pages/register/components/JewelryFields";
import PokemonCardFields, {
  type PokemonCardValues,
} from "@/pages/register/components/PokemonCardFields";
import {
  categories,
  conditions,
  sneakerBrands,
  jewelryBrands,
  otherBrands,
  pokemonBrands,
  apparelBrands,
  fashionGoodsBrands,
  sneakerSizes,
  boxOptions,
  sneakerAccessories as accessoryOptions,
  type CategoryId,
} from "@/mocks/productForm";
import type { AdminProductDetail } from "@/pages/products/types";
import SaveStatusMessage from "@/components/base/SaveStatusMessage";
import {
  normalizeBoxValue,
  normalizeConditionValue,
  normalizeSneakerSizeValue,
  parseNumericValue,
  splitAccessoriesValue,
  toPriceInputValue,
  toTextValue,
  toYearValue,
} from "../lib/formInitValues";

interface EditFormProps {
  product: AdminProductDetail;
  saving: boolean;
  error: string;
  // AIドラフト（get_ai_product_draft）の candidate.price。
  // 本票の販売予定価格が未設定のときだけ編集可能な初期値として提示する。
  aiPriceSuggestion?: number | null;
  // 仕入台帳（来歴）で確定済みの仕入原価。手入力の「仕入価格」が未設定のときの
  // 参考表示にだけ使い、欄の値・保存内容には反映しない。
  ledgerCost?: number | null;
  onCancel: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}

const initialSneaker = (p: AdminProductDetail): SneakerValues => ({
  sku: toTextValue(p.sneaker_sku),
  size: normalizeSneakerSizeValue(p.sneaker_size, sneakerSizes),
  color: toTextValue(p.sneaker_colorway),
  box: normalizeBoxValue(p.sneaker_box, boxOptions),
  year: toYearValue(p.sneaker_release_year),
});

const initialJewelry = (p: AdminProductDetail): JewelryValues => ({
  type: p.jewelry_type ?? "",
  material: p.jewelry_material ?? "",
  carat: p.carat ?? "",
  shape: p.shape ?? "",
  color: p.color_grade ?? "",
  clarity: p.clarity ?? "",
  cut: p.cut ?? "",
  stone: p.main_stone ?? "",
  size: p.jewelry_size ?? "",
  weight: p.weight_g ?? "",
  certPresence: p.certificate_available ?? "",
  certNumber: p.certificate_number ?? "",
});

const initialPokemonCard = (p: AdminProductDetail): PokemonCardValues => ({
  card_name: p.pokemon_card?.card_name ?? "",
  set_name: p.pokemon_card?.set_name ?? "",
  card_number: p.pokemon_card?.card_number ?? "",
  rarity: p.pokemon_card?.rarity ?? "",
  language: p.pokemon_card?.language ?? "Japanese",
  grading_status:
    p.pokemon_card?.grading_status === "authenticated"
      ? "authenticated"
      : p.pokemon_card?.grading_status === "graded"
        ? "graded"
        : "ungraded",
  grader: p.pokemon_card?.grader ?? "",
  grade: p.pokemon_card?.grade ?? "",
  certification_number: p.pokemon_card?.certification_number ?? "",
  card_condition: p.pokemon_card?.card_condition ?? "",
});

export default function EditForm({
  product,
  saving,
  error,
  aiPriceSuggestion = null,
  ledgerCost = null,
  onCancel,
  onSave,
}: EditFormProps) {
  const category: CategoryId | "" = (product.category as CategoryId) ?? "";

  // 本票の販売予定価格が未設定（0・null）で、AI価格案が正の整数のときだけ、
  // その価格案を販売予定価格欄の初期値として提示する。
  // 本票価格が既に入っている場合は上書きしない（AI価格案は一切使わない）。
  const productPriceUnset =
    product.planned_sale_price == null || product.planned_sale_price <= 0;
  const showAiPriceSuggestion =
    productPriceUnset &&
    aiPriceSuggestion != null &&
    Number.isInteger(aiPriceSuggestion) &&
    aiPriceSuggestion > 0;

  const [name, setName] = useState(product.product_name ?? "");
  // 仕入台帳（オークション等）の商品番号。文字列のまま扱う（数値変換しない）。
  // 詳細APIが項目自体を返さない（古い応答・部分表示）場合は編集させない。
  const hasAuctionNumberField = Object.prototype.hasOwnProperty.call(
    product,
    "auction_item_number"
  );
  const [auctionItemNumber, setAuctionItemNumber] = useState(
    typeof product.auction_item_number === "string"
      ? product.auction_item_number
      : ""
  );
  const [brand, setBrand] = useState(toTextValue(product.brand));
  const [condition, setCondition] = useState(
    normalizeConditionValue(product.condition, conditions)
  );
  const [purchasePrice, setPurchasePrice] = useState(
    toPriceInputValue(product.purchase_price)
  );
  const [sellPrice, setSellPrice] = useState(
    toPriceInputValue(product.planned_sale_price) ||
      (showAiPriceSuggestion ? String(aiPriceSuggestion) : "")
  );
  const [storageLocation, setStorageLocation] = useState(
    toTextValue(product.storage_location)
  );
  const [description, setDescription] = useState(product.description ?? "");
  const [notes, setNotes] = useState(product.notes ?? "");

  const [sneaker, setSneaker] = useState<SneakerValues>(initialSneaker(product));
  const [sneakerAccessories, setSneakerAccessories] = useState<string[]>(
    splitAccessoriesValue(product.sneaker_accessories, accessoryOptions)
  );

  // 手入力の仕入価格が未設定で、仕入台帳（来歴）に確定済みの原価がある場合の参考表示。
  // 欄の値・保存内容には反映しない（台帳原価を手入力価格へ書き戻さない）。
  const manualPurchasePrice = parseNumericValue(product.purchase_price);
  const showLedgerCostNote =
    (manualPurchasePrice === null || manualPurchasePrice <= 0) &&
    ledgerCost != null &&
    ledgerCost > 0;
  const [jewelry, setJewelry] = useState<JewelryValues>(initialJewelry(product));
  const [pokemonCard, setPokemonCard] = useState<PokemonCardValues>(
    initialPokemonCard(product)
  );
  // Curry Kicks のギャラリー（展示ページ）へ掲載するか。ポケモンカードのみ表示し、
  // 初期値は未チェック（掲載しない）。保存時に商品更新と同じ payload で送る。
  const [galleryFeatured, setGalleryFeatured] = useState(
    product.gallery_featured === true
  );
  // 真贋鑑定のみ（authenticated）の必須入力チェック用。graded / ungraded の検証は従来どおり行わない。
  const [pokemonErrors, setPokemonErrors] = useState<{
    grader?: string;
    certification?: string;
  }>({});

  const brandOptions = useMemo(() => {
    let base: string[] = [];
    if (category === "sneaker") base = sneakerBrands;
    else if (category === "jewelry") base = jewelryBrands;
    else if (category === "pokemon_card") base = pokemonBrands;
    else if (category === "apparel") base = apparelBrands;
    else if (category === "fashion_goods") base = fashionGoodsBrands;
    else if (category === "other") base = otherBrands;
    // 保存済みのブランドが選択肢に無い場合も、その値を選択状態のまま表示できるようにする
    if (brand && !base.includes(brand)) return [...base, brand];
    return base;
  }, [category, brand]);

  const buildPayload = (): Record<string, unknown> => {
    const conditionLabel =
      conditions.find((c) => c.id === condition)?.label ?? condition;

    const payload: Record<string, unknown> = {
      category: category || null,
      brand: brand || null,
      product_name: name.trim() || null,
      // ポケモンカードは共通状態を使わず、専用の pokemon_card.card_condition を使う。
      // 共通状態は画面上で変更できないため、既存値をそのまま維持する。
      condition:
        category === "pokemon_card"
          ? product.condition ?? null
          : conditionLabel || null,
      purchase_price: purchasePrice || null,
      planned_sale_price: sellPrice || null,
      storage_location: storageLocation || null,
      description: description || null,
      notes: notes || null,
    };

    // 仕入台帳の商品番号は、取得できている場合のみ送る（項目を省略すればGAS側は既存値を維持）。
    // 画面上で空にしたときは "" を明示送信してクリアする。
    // 商品名など他項目だけの保存でも、現在値を送るため既存値は消えない。
    if (hasAuctionNumberField) {
      payload.auction_item_number = auctionItemNumber.trim();
    }

    if (category === "sneaker") {
      payload.sneaker_sku = sneaker.sku || null;
      payload.sneaker_size = sneaker.size || null;
      payload.sneaker_colorway = sneaker.color || null;
      payload.sneaker_box = sneaker.box || null;
      payload.sneaker_accessories =
        sneakerAccessories.length > 0 ? sneakerAccessories.join(", ") : null;
      payload.sneaker_release_year = sneaker.year || null;
    } else {
      payload.sneaker_sku = product.sneaker_sku ?? null;
      payload.sneaker_size = product.sneaker_size ?? null;
      payload.sneaker_colorway = product.sneaker_colorway ?? null;
      payload.sneaker_box = product.sneaker_box ?? null;
      payload.sneaker_accessories = product.sneaker_accessories ?? null;
      payload.sneaker_release_year = product.sneaker_release_year ?? null;
    }

    if (category === "jewelry") {
      payload.jewelry_type = jewelry.type || null;
      payload.jewelry_material = jewelry.material || null;
      payload.carat = jewelry.carat || null;
      payload.shape = jewelry.shape || null;
      payload.color_grade = jewelry.color || null;
      payload.clarity = jewelry.clarity || null;
      payload.cut = jewelry.cut || null;
      payload.main_stone = jewelry.stone || null;
      payload.jewelry_size = jewelry.size || null;
      payload.weight_g = jewelry.weight || null;
      payload.certificate_available = jewelry.certPresence || null;
      payload.certificate_number = jewelry.certNumber || null;
    } else {
      payload.jewelry_type = product.jewelry_type ?? null;
      payload.jewelry_material = product.jewelry_material ?? null;
      payload.carat = product.carat ?? null;
      payload.shape = product.shape ?? null;
      payload.color_grade = product.color_grade ?? null;
      payload.clarity = product.clarity ?? null;
      payload.cut = product.cut ?? null;
      payload.main_stone = product.main_stone ?? null;
      payload.jewelry_size = product.jewelry_size ?? null;
      payload.weight_g = product.weight_g ?? null;
      payload.certificate_available = product.certificate_available ?? null;
      payload.certificate_number = product.certificate_number ?? null;
    }

    if (category === "pokemon_card") {
      const isGraded = pokemonCard.grading_status === "graded";
      const isAuthenticated = pokemonCard.grading_status === "authenticated";
      const isCertified = isGraded || isAuthenticated;
      payload.pokemon_card = {
        card_name: pokemonCard.card_name.trim(),
        set_name: pokemonCard.set_name.trim(),
        card_number: pokemonCard.card_number.trim(),
        rarity: pokemonCard.rarity,
        language: pokemonCard.language,
        grading_status: pokemonCard.grading_status,
        grader: isCertified ? pokemonCard.grader : "",
        grade: isCertified ? pokemonCard.grade : "",
        certification_number: isCertified
          ? pokemonCard.certification_number
          : "",
        card_condition: isCertified ? "" : pokemonCard.card_condition,
      };
      // ギャラリー掲載はポケモンカードだけの項目。
      // 他カテゴリでは送らず、既存値をそのまま維持する。
      payload.gallery_featured = galleryFeatured;
    }

    return payload;
  };

  const handleSubmit = () => {
    if (category === "pokemon_card") {
      if (pokemonCard.grading_status === "authenticated") {
        const next: { grader?: string; certification?: string } = {};
        if (!pokemonCard.grader) next.grader = "鑑定機関を選択してください";
        if (!pokemonCard.certification_number.trim()) {
          next.certification = "認証番号を入力してください";
        }
        if (Object.keys(next).length > 0) {
          setPokemonErrors(next);
          return;
        }
      }
      setPokemonErrors({});
    }
    onSave(buildPayload());
  };

  return (
    <div className="min-w-0">
      <h2 className="text-[15px] font-semibold text-foreground-950">商品情報の編集</h2>

      <FormSection className="mt-4">
        <div className="flex flex-col gap-3">
        <FormField
          label="カテゴリー"
          hint="カテゴリは登録後に変更できません"
        >
          <select
            className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-60`}
            value={category}
            disabled
          >
            <option value="">選択してください</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="ブランド">
          <select
            className={inputClass}
            value={brand}
            disabled={!category}
            onChange={(e) => setBrand(e.target.value)}
          >
            <option value="">
              {category ? "選択してください" : "先にカテゴリを選択してください"}
            </option>
            {brandOptions.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="商品名">
          <input
            className={inputClass}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>

        <FormField
          label="仕入台帳の商品番号"
          badge="社内用"
          badgeColor="secondary"
          hint={
            hasAuctionNumberField
              ? "先頭のゼロやハイフンはそのまま保存されます。空欄にすると未設定に戻ります（この項目を変更しない保存では消えません）。"
              : "この商品では現在の値を取得できていないため、この欄は編集できません。他の項目を保存しても、登録済みの番号は変更されません。"
          }
        >
          <input
            className={`${inputClass} font-mono`}
            type="text"
            inputMode="text"
            autoComplete="off"
            placeholder="例: 00842-01"
            value={auctionItemNumber}
            disabled={!hasAuctionNumberField || saving}
            onChange={(e) => setAuctionItemNumber(e.target.value)}
          />
        </FormField>

        {/* ポケモンカードは専用の pokemon_card.card_condition（A/B/C）を使うため、
            共通の状態欄は表示しない（両方を状態として見せて矛盾させない）。 */}
        {category !== "pokemon_card" && (
          <FormField label="商品の状態">
            <select
              className={inputClass}
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
            >
              <option value="">選択してください</option>
              {conditions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </FormField>
        )}
        </div>
      </FormSection>

      {category === "sneaker" && (
        <>
          <div className="my-3 border-t border-background-200"></div>
          <FormSection title="スニーカー詳細" headingLevel="h3">
            <SneakerFields
              values={sneaker}
              accessories={sneakerAccessories}
              onChange={(patch) => setSneaker((prev) => ({ ...prev, ...patch }))}
              onAccessoriesChange={setSneakerAccessories}
            />
          </FormSection>
        </>
      )}

      {category === "jewelry" && (
        <>
          <div className="my-3 border-t border-background-200"></div>
          <FormSection title="ジュエリー詳細" headingLevel="h3">
            <JewelryFields
              values={jewelry}
              onChange={(patch) => setJewelry((prev) => ({ ...prev, ...patch }))}
            />
          </FormSection>
        </>
      )}

      {category === "pokemon_card" && (
        <>
          <div className="my-3 border-t border-background-200"></div>
          <FormSection title="ポケモンカード詳細" headingLevel="h3">
            <PokemonCardFields
              values={pokemonCard}
              graderError={pokemonErrors.grader}
              certificationError={pokemonErrors.certification}
              onChange={(patch) => {
                setPokemonCard((prev) => ({ ...prev, ...patch }));
                setPokemonErrors((prev) => {
                  const next = { ...prev };
                  if (patch.grader) delete next.grader;
                  if (patch.certification_number) delete next.certification;
                  return next;
                });
              }}
            />

            {/* ギャラリー（展示ページ）への掲載は、展示する商品だけを選ぶ。
                鑑定情報のすぐ下に置き、カード1枚ごとに判断できるようにする。 */}
            <label
              htmlFor="gallery-featured"
              className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-lg border border-background-200 bg-background-50 px-3 py-2.5 transition-colors hover:bg-background-100"
            >
              <input
                id="gallery-featured"
                type="checkbox"
                checked={galleryFeatured}
                disabled={saving}
                onChange={(e) => setGalleryFeatured(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary-500 disabled:cursor-not-allowed disabled:opacity-50"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground-900">
                  ギャラリーに展示する
                </span>
                <span className="mt-0.5 block text-[12px] leading-relaxed text-foreground-500">
                  Curry Kicks のギャラリー（展示ページ）に、この商品を問い合わせ対象として表示します。価格は表示されません。
                </span>
              </span>
            </label>
          </FormSection>
        </>
      )}

      <div className="my-3 border-t border-background-200"></div>

      <FormSection>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <FormField
          label="仕入価格 (円)"
          hint={
            category === "pokemon_card" && !purchasePrice
              ? "未設定"
              : undefined
          }
        >
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-foreground-400">
              ¥
            </span>
            <input
              className={`${inputClass} pl-7`}
              type="text"
              inputMode="numeric"
              placeholder={category === "pokemon_card" ? "-" : undefined}
              value={purchasePrice}
              onChange={(e) =>
                setPurchasePrice(e.target.value.replace(/[^0-9]/g, ""))
              }
            />
          </div>
        </FormField>

        <FormField label="販売予定価格 (円)">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-foreground-400">
              ¥
            </span>
            <input
              className={`${inputClass} pl-7`}
              type="text"
              inputMode="numeric"
              value={sellPrice}
              onChange={(e) =>
                setSellPrice(e.target.value.replace(/[^0-9]/g, ""))
              }
            />
          </div>
        </FormField>
      </div>

      {showLedgerCostNote && (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-background-200 bg-background-100 px-3 py-2 text-[12px] leading-relaxed text-foreground-600">
          <i className="ri-information-line mt-0.5 w-4 h-4 flex items-center justify-center shrink-0 text-foreground-400"></i>
          <span className="min-w-0 flex-1">
            仕入台帳（来歴）には
            <strong className="mx-1 font-semibold text-foreground-900">
              ¥{ledgerCost?.toLocaleString("ja-JP")}
            </strong>
            の原価が登録されています。上の「仕入価格」は手入力用の欄のため未設定のまま表示しています（台帳の金額は保存されません）。
          </span>
        </p>
      )}

      {showAiPriceSuggestion && (
        <div className="mt-3 flex flex-col gap-2 rounded-lg border border-accent-300 bg-accent-50/70 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <i className="ri-sparkling-line mt-0.5 w-4 h-4 flex items-center justify-center shrink-0 text-accent-600"></i>
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-foreground-900">
                AIの価格案
                <strong className="ml-1 font-semibold text-foreground-950">
                  ¥{aiPriceSuggestion?.toLocaleString()}
                </strong>
              </p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-foreground-500">
                本票の販売予定価格は未設定のため、上の欄にAI価格案を初期値として表示しています。必要に応じて修正してから保存してください（表示しただけでは保存されません）。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSellPrice(String(aiPriceSuggestion))}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-accent-300 bg-white px-3 py-1.5 text-xs font-semibold text-accent-800 transition-colors hover:bg-accent-100"
          >
            <i className="ri-price-tag-3-line w-3.5 h-3.5 flex items-center justify-center"></i>
            AI価格案を適用
          </button>
        </div>
      )}

      <div className="mt-3">
        <FormField label="保管場所">
          <input
            className={inputClass}
            type="text"
            value={storageLocation}
            onChange={(e) => setStorageLocation(e.target.value)}
          />
        </FormField>
      </div>
      </FormSection>

      <div className="my-3 border-t border-background-200"></div>

      <FormSection>
        <div className="flex flex-col gap-3">
        <FormField
          label="商品説明"
          badge="販売用"
          badgeColor="primary"
          hint={`${description.length} / 1000 文字`}
        >
          <textarea
            className={`${inputClass} min-h-[100px] resize-y`}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FormField>

        <FormField
          label="備考"
          badge="社内用"
          badgeColor="secondary"
          hint={`${notes.length} / 500 文字`}
        >
          <textarea
            className={`${inputClass} min-h-[80px] resize-y`}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>
        </div>
      </FormSection>

      {error && (
        <SaveStatusMessage tone="error" text={error} className="mt-4" />
      )}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-background-300 px-4 py-2 text-sm font-medium text-foreground-700 transition-colors hover:bg-background-100 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
        >
          キャンセル
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={saving}
          className="inline-flex min-h-[44px] min-w-[132px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary-500 px-4 py-2 text-sm font-bold text-background-50 transition-colors hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
        >
          {saving ? (
            <>
              <i className="ri-loader-4-line animate-spin w-4 h-4 flex items-center justify-center"></i>
              保存中...
            </>
          ) : (
            <>
              <i className="ri-save-line w-4 h-4 flex items-center justify-center"></i>
              変更を保存
            </>
          )}
        </button>
      </div>
    </div>
  );
}