/**
 * Shared class recipes so buttons, links-as-buttons and inputs stay
 * consistent. Kept as strings (not components) so they work on <Link>,
 * <button> and <a> alike.
 */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-accent-solid text-on-accent hover:brightness-95 active:brightness-90",
  secondary: "border border-line-strong bg-surface text-fg hover:bg-surface-2",
  ghost: "text-fg-2 hover:bg-surface-2 hover:text-fg",
  danger: "border border-line-strong bg-surface text-loss hover:bg-surface-2",
};

const sizes: Record<ButtonSize, string> = {
  md: "h-11 px-4 text-sm",
  sm: "h-10 px-3 text-sm",
};

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md"): string {
  return `${base} ${variants[variant]} ${sizes[size]}`;
}

export const inputClass =
  "h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-base text-fg placeholder:text-muted focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus/25 aria-[invalid=true]:border-loss";

export const selectClass = `${inputClass} appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-9 bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")]`;

export const panelClass = "rounded-xl border border-line bg-surface";
