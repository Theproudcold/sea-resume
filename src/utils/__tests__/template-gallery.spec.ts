import { describe, expect, it } from 'vitest';
import { buildTemplateResumeTitle, filterTemplates, sortTemplates } from '@/utils/template-gallery';
import type { TemplateMetadata } from '@/types/resume';

const templates: TemplateMetadata[] = [
  {
    id: 'modern',
    name: '现代简约',
    description: '单栏布局',
    category: 'modern',
    structure: 'single',
    categoryLabel: '现代',
    keywords: ['前端', '互联网'],
    recommendedOrder: 2,
  },
  {
    id: 'professional',
    name: '商务专业',
    description: '双栏布局',
    category: 'professional',
    structure: 'sidebar-left',
    categoryLabel: '商务',
    keywords: ['金融', '咨询'],
    recommendedOrder: 1,
  },
  {
    id: 'creative',
    name: '创意设计',
    description: '卡片式布局',
    category: 'creative',
    structure: 'single',
    categoryLabel: '创意',
    keywords: ['设计', '品牌'],
    recommendedOrder: 3,
  },
];

describe('template-gallery helpers', () => {
  it('按分类和关键词过滤模板', () => {
    const byCategory = filterTemplates(templates, { category: 'professional', search: '' });
    expect(byCategory.map((item) => item.id)).toEqual(['professional']);

    const resumeSnapshots = filterTemplates([
      ...templates,
      {
        id: 'mine',
        name: '校招通用版',
        description: '从当前简历保存',
        category: 'custom',
        structure: 'single',
        categoryLabel: '我的',
        keywords: ['自定义'],
        recommendedOrder: -1,
        source: 'custom',
      },
    ], { category: 'custom', search: '校招' });
    expect(resumeSnapshots.map((item) => item.id)).toEqual(['mine']);

    const byKeyword = filterTemplates(templates, { category: 'all', search: '设计' });
    expect(byKeyword.map((item) => item.id)).toEqual(['creative']);
  });

  it('按最近使用排序，未使用时回退推荐顺序', () => {
    const usage = {
      modern: 10,
      professional: 10,
    };

    const sorted = sortTemplates(templates, 'recent', usage);
    expect(sorted.map((item) => item.id)).toEqual(['professional', 'modern', 'creative']);
  });

  it('栏数、分类与多关键词取交集，能搜左右侧栏，不依赖文案里是否提到栏数', () => {
    const all = { category: 'all' as const, search: '' };
    const list = [...templates, { ...templates[2]!, id: 'folio', name: '作品精选', structure: 'sidebar-right' as const }];
    expect(filterTemplates(list, { ...all, columns: 'double' }).map(item => item.id)).toEqual(['professional', 'folio']);
    expect(filterTemplates(list, { ...all, columns: 'single', category: 'creative' }).map(item => item.id)).toEqual(['creative']);
    expect(filterTemplates(list, { ...all, search: '  右侧栏  设计 ' }).map(item => item.id)).toEqual(['folio']);
    expect(filterTemplates(list, { ...all, search: '双栏 金融' }).map(item => item.id)).toEqual(['professional']);
    expect(filterTemplates(list, { ...all, columns: 'single', search: '金融' })).toEqual([]);
  });

  it('根据模板名和日期生成稳定默认标题', () => {
    const date = new Date(2026, 0, 5, 9, 30, 0);
    expect(buildTemplateResumeTitle('现代简约', date)).toBe('现代简约简历 - 2026-01-05');
  });
});
