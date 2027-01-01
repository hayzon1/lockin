// Small gold year tag shown next to the LOCKIN wordmark during the season.
export default function NewYearBadge({ year }: { year: number }) {
  return (
    <span className="ml-1.5 inline-flex items-center rounded-full border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-bold leading-none">
      <span className="ny-gold-text">{year}</span>
    </span>
  );
}
