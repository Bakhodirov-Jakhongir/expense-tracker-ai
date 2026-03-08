import { Category, CATEGORY_BG, CATEGORY_ICONS } from '@/types/expense';

interface Props {
  category: Category;
  showIcon?: boolean;
  size?: 'sm' | 'md';
}

export default function CategoryBadge({ category, showIcon = true, size = 'md' }: Props) {
  const sizeClass = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-1';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-medium ${CATEGORY_BG[category]} ${sizeClass}`}>
      {showIcon && <span>{CATEGORY_ICONS[category]}</span>}
      {category}
    </span>
  );
}
