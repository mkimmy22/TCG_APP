export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading cards">
      <div className="h-14 w-48 animate-pulse rounded-lg bg-surface-2" />
      <div className="h-11 animate-pulse rounded-lg bg-surface-2" />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <li key={i} className="aspect-[63/88] animate-pulse rounded-lg bg-surface-2" />
        ))}
      </ul>
    </div>
  );
}
