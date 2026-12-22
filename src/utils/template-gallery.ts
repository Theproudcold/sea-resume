import type { TemplateMetadata } from '@/types/resume';
import { STRUCTURE_LABELS } from '@/resume/builtinLayouts';

export { STRUCTURE_LABELS };

export type TemplateSortKey = 'recommended' | 'name' | 'recent';
export type TemplateColumns = 'all' | 'single' | 'double';
export type TemplateUsageMap = Record<string, number>;

interface TemplateFilterOptions {
  category: TemplateMetadata['category'] | 'all';
  search: string;
  columns?: TemplateColumns;
}

/** 卡片和预览都单独标明分栏，关键词留给岗位和风格。 */
export function displayKeywords(template: TemplateMetadata): string[] {
  return template.keywords.filter(word => word !== STRUCTURE_LABELS[template.structure] && word !== '双栏').slice(0, 2);
}

const byRecommended = (a: TemplateMetadata, b: TemplateMetadata): number => {
  if (a.recommendedOrder !== b.recommendedOrder) {
    return a.recommendedOrder - b.recommendedOrder;
  }
  return a.name.localeCompare(b.name, 'zh-Hans-CN');
};

export function filterTemplates(
  templates: TemplateMetadata[],
  { category, search, columns = 'all' }: TemplateFilterOptions,
): TemplateMetadata[] {
  const terms = search.toLowerCase().split(/\s+/).filter(Boolean);

  return templates.filter((template) => {
    if (category !== 'all' && template.category !== category) {
      return false;
    }

    const single = template.structure === 'single';
    if (columns !== 'all' && (columns === 'single') !== single) return false;
    if (!terms.length) return true;

    const searchable = [
      template.name,
      template.description,
      template.categoryLabel,
      STRUCTURE_LABELS[template.structure],
      single ? '单栏' : '双栏',
      ...template.keywords,
    ]
      .join(' ')
      .toLowerCase();

    return terms.every(term => searchable.includes(term));
  });
}

export function sortTemplates(
  templates: TemplateMetadata[],
  sortKey: TemplateSortKey,
  usage: TemplateUsageMap = {},
): TemplateMetadata[] {
  const list = [...templates];

  if (sortKey === 'name') {
    return list.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
  }

  if (sortKey === 'recent') {
    return list.sort((a, b) => {
      const bUsage = usage[b.id] ?? 0;
      const aUsage = usage[a.id] ?? 0;
      if (bUsage !== aUsage) {
        return bUsage - aUsage;
      }
      return byRecommended(a, b);
    });
  }

  return list.sort(byRecommended);
}

export function buildTemplateResumeTitle(templateName: string, date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${templateName}简历 - ${year}-${month}-${day}`;
}
