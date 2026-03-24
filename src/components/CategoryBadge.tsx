import { CATEGORY_BG, CATEGORY_ICONS, CustomCategory } from '@/types/expense';

interface Props {
  category: string;
  showIcon?: boolean;
  size?: 'sm' | 'md';
  customCategories?: CustomCategory[];
}

export default function CategoryBadge({ category, showIcon = true, size = 'md', customCategories = [] }: Props) {
  const sizeClass = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-1';
  const icon = CATEGORY_ICONS[category] ?? customCategories.find((c) => c.name === category)?.icon ?? '🏷️';
  const builtinBg = CATEGORY_BG[category];

  if (builtinBg) {
    return (
      <span className={`inline-flex items-center gap-1 rounded-full font-medium ${builtinBg} ${sizeClass}`}>
        {showIcon && <span>{icon}</span>}
        {category}
      </span>
    );
  }

  const color = customCategories.find((c) => c.name === category)?.color ?? '#6b7280';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${sizeClass}`}
      style={{ backgroundColor: `${color}22`, color }}
    >
      {showIcon && <span>{icon}</span>}
      {category}
    </span>
  );
}
