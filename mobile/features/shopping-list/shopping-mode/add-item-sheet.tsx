import { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { sheetScrim } from "@/design-system/theme";
import { colors, radius, spacing, typography } from "@/design-system/tokens";
import { CategoryChips } from "@/features/shopping-item/category-chips";
import {
  detailFieldAfterPick,
  editNameAfterPick,
  pickCatalogProduct,
  type CatalogPick,
} from "@/features/shopping-item/catalog-pick";
import { ProductNameFieldWithClear, ProductNameSuggestions } from "@/features/shopping-item/product-name-suggestions";
import type { ShoppingCategory } from "@/features/shopping-item/schemas";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { useSheetBottomPadding } from "@/hooks/useSafeAreaLayout";
import {
  resolveCatalogLabel,
  type CatalogProduct,
} from "@shared/product-catalog";
import { resolveAppLocale } from "@/lib/i18n";

type Props = {
  visible: boolean;
  onClose: () => void;
  onSubmit: (input: {
    name: string;
    amount?: string;
    note?: string;
    category: ShoppingCategory;
  }) => void;
  defaultCategory?: ShoppingCategory;
};

export function AddItemSheet({
  visible,
  onClose,
  onSubmit,
  defaultCategory = "other",
}: Props) {
  const { t, i18n } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const keyboardHeight = useKeyboardHeight(visible);
  const bottomPad = useSheetBottomPadding(spacing[4] + spacing[2], keyboardHeight);
  const nameRef = useRef<TextInput>(null);
  const amountRef = useRef<TextInput>(null);
  const noteRef = useRef<TextInput>(null);
  /** A held catalog suggestion waiting for an amount or a note. */
  const catalogPickRef = useRef<CatalogPick | null>(null);

  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<ShoppingCategory>(defaultCategory);
  const [nameFieldFocused, setNameFieldFocused] = useState(false);
  const nameBlurHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => nameRef.current?.focus(), 350);
    return () => clearTimeout(timer);
  }, [visible]);

  useEffect(() => {
    return () => {
      if (nameBlurHideTimerRef.current) {
        clearTimeout(nameBlurHideTimerRef.current);
      }
    };
  }, []);

  const reset = () => {
    catalogPickRef.current = null;
    setName("");
    setAmount("");
    setNote("");
    setCategory(defaultCategory);
    setNameFieldFocused(false);
  };

  const changeName = (next: string) => {
    setName(next);
    const pick = catalogPickRef.current;
    if (!pick) return;
    const after = editNameAfterPick(pick, next, category);
    catalogPickRef.current = after.pick;
    setCategory(after.category);
  };

  const changeCategory = (next: ShoppingCategory) => {
    // A chip chosen by hand outlives the held product's category.
    catalogPickRef.current = null;
    setCategory(next);
  };

  const pickProduct = (product: CatalogProduct) => {
    if (nameBlurHideTimerRef.current) {
      clearTimeout(nameBlurHideTimerRef.current);
      nameBlurHideTimerRef.current = null;
    }
    setNameFieldFocused(false);
    const picked = pickCatalogProduct(
      resolveCatalogLabel(product, resolveAppLocale(i18n.language)),
      product.category as ShoppingCategory,
      category,
    );
    catalogPickRef.current = picked.pick;
    setName(picked.name);
    setCategory(picked.category);
    const detailRef =
      detailFieldAfterPick(amount, note) === "note" ? noteRef : amountRef;
    // Next frame: the list is gone and the field sits right under the name.
    requestAnimationFrame(() => detailRef.current?.focus());
  };

  const close = () => {
    Keyboard.dismiss();
    reset();
    onClose();
  };

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit({
      name: trimmed,
      amount: amount.trim() || undefined,
      note: note.trim() || undefined,
      category,
    });
    reset();
    Keyboard.dismiss();
    onClose();
  };

  const fieldStyle = {
    marginTop: spacing[2],
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: radius.md,
    padding: spacing[3],
    color: theme.text,
    backgroundColor: theme.bg,
  } as const;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("workspace.cancel")}
          onPress={close}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: sheetScrim(scheme, "rgba(0,0,0,0.35)"),
          }}
        />

        <View
          style={{
            backgroundColor: theme.surface,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            maxHeight: "92%",
            paddingTop: spacing[6],
            paddingHorizontal: spacing[6],
            paddingBottom: bottomPad,
            marginBottom: keyboardHeight,
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
            bounces={false}
            contentContainerStyle={{ paddingBottom: spacing[2] }}
          >
            <Text style={{ ...typography.headline, color: theme.text }}>
              {t("shoppingMode.addItem")}
            </Text>

            <ProductNameFieldWithClear
              query={name}
              focused={nameFieldFocused}
              onClear={() => changeName("")}
              style={{ marginTop: spacing[4] }}
            >
              {(clearVisible) => (
                <TextInput
                  ref={nameRef}
                  value={name}
                  onChangeText={changeName}
                  onFocus={() => {
                    if (nameBlurHideTimerRef.current) {
                      clearTimeout(nameBlurHideTimerRef.current);
                      nameBlurHideTimerRef.current = null;
                    }
                    setNameFieldFocused(true);
                  }}
                  onBlur={() => {
                    nameBlurHideTimerRef.current = setTimeout(() => {
                      setNameFieldFocused(false);
                      nameBlurHideTimerRef.current = null;
                    }, 180);
                  }}
                  placeholder={t("list.namePlaceholder")}
                  placeholderTextColor={theme.textMuted}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => amountRef.current?.focus()}
                  style={{
                    ...fieldStyle,
                    marginTop: 0,
                    paddingRight: clearVisible
                      ? spacing[3] + 36
                      : spacing[3],
                  }}
                />
              )}
            </ProductNameFieldWithClear>
            <ProductNameSuggestions
              query={name}
              visible={nameFieldFocused}
              onSelect={(product: CatalogProduct) => {
                if (nameBlurHideTimerRef.current) {
                  clearTimeout(nameBlurHideTimerRef.current);
                  nameBlurHideTimerRef.current = null;
                }
                setNameFieldFocused(false);
                const locale = resolveAppLocale(i18n.language);
                onSubmit({
                  name: resolveCatalogLabel(product, locale),
                  amount: amount.trim() || undefined,
                  note: note.trim() || undefined,
                  category: product.category as ShoppingCategory,
                });
                reset();
                Keyboard.dismiss();
                onClose();
              }}
              onPick={pickProduct}
            />
            <View
              style={{
                flexDirection: "row",
                alignItems: "stretch",
                gap: spacing[2],
                marginTop: spacing[2],
              }}
            >
              <TextInput
                ref={amountRef}
                value={amount}
                onChangeText={setAmount}
                placeholder={t("list.amountPlaceholderShort")}
                placeholderTextColor={theme.textMuted}
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => noteRef.current?.focus()}
                style={{
                  ...fieldStyle,
                  marginTop: 0,
                  flexGrow: 35,
                  flexShrink: 1,
                  flexBasis: 0,
                  // Web: an <input> does not shrink below its own width without it.
                  minWidth: 0,
                }}
              />
              <TextInput
                ref={noteRef}
                value={note}
                onChangeText={setNote}
                placeholder={t("list.notePlaceholderShort")}
                placeholderTextColor={theme.textMuted}
                returnKeyType="done"
                onSubmitEditing={submit}
                style={{
                  ...fieldStyle,
                  marginTop: 0,
                  flexGrow: 65,
                  flexShrink: 1,
                  flexBasis: 0,
                  minWidth: 0,
                }}
              />
            </View>

            <View style={{ marginTop: spacing[5] }}>
              <CategoryChips value={category} onChange={changeCategory} />
            </View>

            <Pressable
              onPress={submit}
              style={{
                marginTop: spacing[6],
                backgroundColor: theme.primary,
                borderRadius: radius.md,
                paddingVertical: spacing[4],
                alignItems: "center",
                opacity: name.trim() ? 1 : 0.6,
              }}
            >
              <Text style={{ ...typography.label, color: theme.onPrimary }}>
                {t("list.addItem")}
              </Text>
            </Pressable>
            <Pressable
              onPress={close}
              style={{
                marginTop: spacing[3],
                alignItems: "center",
                minHeight: 44,
                justifyContent: "center",
              }}
            >
              <Text style={{ ...typography.label, color: theme.textMuted }}>
                {t("workspace.cancel")}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
