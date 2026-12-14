export default function Loading() {
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,320px)_1fr]" aria-busy="true" aria-label="Loading card">
      <div className="mx-auto aspect-[63/88] w-full max-w-[280px] animate-pulse rounded-xl bg-surface-2 md:max-w-none" />
      <div className="flex flex-col gap-4">
        <div className="h-10 w-2/3 animate-pulse rounded-lg bg-surface-2" />
        <div className="h-24 animate-pulse rounded-lg bg-surface-2" />
        <div className="h-72 animate-pulse rounded-xl bg-surface-2" />
      </div>
    </div>
  );
}
