type Tone = "neutral" | "accent" | "gain" | "loss" | "warn" | "info";

const tones: Record<Tone, string> = {
  neutral: "border-line-strong text-fg-2",
  accent: "border-accent/40 text-accent",
  gain: "border-gain/40 text-gain",
  loss: "border-loss/40 text-loss",
  warn: "border-transparent bg-warn-bg text-warn-fg",
  info: "border-transparent bg-info-bg text-info-fg",
};

export function Badge({
  tone = "neutral",
  children,
  title,
  className = "",
}: {
  tone?: Tone;
  children: React.ReactNode;
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex h-5 shrink-0 items-center gap-1 rounded border px-1.5 text-[11px] leading-none font-semibold tracking-wide uppercase ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
