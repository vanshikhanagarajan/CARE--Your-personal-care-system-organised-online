export function CategoryList({ items }: { items: readonly string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map(item => (
        <li key={item} className="rounded-full bg-[#e0ecdf] px-4 py-2 text-sm">{item}</li>
      ))}
    </ul>
  );
}
