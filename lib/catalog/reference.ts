import type { ConditionCode, LanguageCode } from "@/types/catalog";

export const CONDITIONS: { code: ConditionCode; label: string; description: string }[] = [
  { code: "NM", label: "Near Mint", description: "Pack-fresh or nearly so" },
  { code: "LP", label: "Lightly Played", description: "Minor edge or surface wear" },
  { code: "MP", label: "Moderately Played", description: "Visible wear, no major damage" },
  { code: "HP", label: "Heavily Played", description: "Heavy wear, creases possible" },
  { code: "DMG", label: "Damaged", description: "Tears, water or major creases" },
];

export const DEFAULT_CONDITION: ConditionCode = "NM";

export function isCondition(value: unknown): value is ConditionCode {
  return CONDITIONS.some((c) => c.code === value);
}

export function conditionLabel(code: ConditionCode): string {
  return CONDITIONS.find((c) => c.code === code)?.label ?? code;
}

export const LANGUAGES: { code: LanguageCode; label: string; short: string }[] = [
  { code: "en", label: "English", short: "EN" },
  { code: "ja", label: "Japanese", short: "JP" },
  { code: "zh", label: "Chinese", short: "CN" },
  { code: "ko", label: "Korean", short: "KR" },
  { code: "fr", label: "French", short: "FR" },
  { code: "de", label: "German", short: "DE" },
  { code: "it", label: "Italian", short: "IT" },
  { code: "es", label: "Spanish", short: "ES" },
  { code: "pt", label: "Portuguese", short: "PT" },
];

export function isLanguage(value: unknown): value is LanguageCode {
  return LANGUAGES.some((l) => l.code === value);
}

export function languageShort(code: LanguageCode): string {
  return LANGUAGES.find((l) => l.code === code)?.short ?? code.toUpperCase();
}

export function languageLabel(code: LanguageCode): string {
  return LANGUAGES.find((l) => l.code === code)?.label ?? code;
}
