import type { LayoutRecipe, LayoutSeedId, LayoutStructure } from '@/types/layout-template';

export const STRUCTURE_LABELS: Record<LayoutStructure, string> = {
  single: '单栏',
  'sidebar-left': '左侧栏',
  'sidebar-right': '右侧栏',
};

/** 元数据、可编辑配方和分栏提示共用结构。返回可编辑配方时需复制数组和页眉。 */
type BuiltinLayout = Readonly<Pick<LayoutRecipe,
  'structure' | 'sidebarWidth' | 'summaryPlacement' | 'contactsPlacement' | 'heading' | 'paper'
>> & {
  readonly header: Readonly<LayoutRecipe['header']>;
  readonly sidebarSections: readonly string[];
};

const single: BuiltinLayout = {
  structure: 'single',
  sidebarWidth: 32,
  sidebarSections: [],
  summaryPlacement: 'main',
  contactsPlacement: 'header',
  header: { variant: 'inline', align: 'start', avatar: 'end', fill: 'none' },
  heading: 'underline',
  paper: 'light',
};

export const BUILTIN_LAYOUTS: Readonly<Record<LayoutSeedId, BuiltinLayout>> = {
  modern: single,
  professional: {
    ...single, structure: 'sidebar-left', sidebarSections: ['education', 'skills'],
    summaryPlacement: 'sidebar', contactsPlacement: 'sidebar',
  },
  creative: {
    ...single, heading: 'accent',
    header: { ...single.header, variant: 'banner', fill: 'accent' },
  },
  minimal: {
    ...single, heading: 'plain',
    header: { ...single.header, variant: 'stacked', avatar: 'none' },
  },
  tech: { ...single, paper: 'dark', heading: 'plain' },
  'ai-agent': { ...single, header: { ...single.header, avatar: 'start' } },
  classic: {
    ...single, header: { ...single.header, variant: 'stacked', align: 'center', avatar: 'none' },
  },
  editorial: {
    ...single, structure: 'sidebar-right', sidebarWidth: 34, sidebarSections: ['skills', 'education'],
    summaryPlacement: 'sidebar', heading: 'accent',
  },
  engineer: { ...single, heading: 'accent' },
  executive: single,
  campus: { ...single, heading: 'accent', header: { ...single.header, avatar: 'start' } },
  compact: { ...single, heading: 'plain' },
  ledger: { ...single, heading: 'accent', header: { ...single.header, avatar: 'start' } },
  chronicle: {
    ...single, header: { ...single.header, variant: 'stacked', align: 'center', avatar: 'start' },
  },
  specialist: {
    ...single, structure: 'sidebar-left', sidebarWidth: 30, sidebarSections: ['skills', 'education'],
    heading: 'accent', header: { ...single.header, avatar: 'start' },
  },
  portfolio: {
    ...single, structure: 'sidebar-right', sidebarWidth: 31, sidebarSections: ['skills'],
    contactsPlacement: 'sidebar', heading: 'plain',
    header: { ...single.header, variant: 'banner', fill: 'accent' },
  },
};

export const BUILTIN_LAYOUT_IDS = Object.freeze(Object.keys(BUILTIN_LAYOUTS) as LayoutSeedId[]);

export function isLayoutSeedId(value: string): value is LayoutSeedId {
  return Object.prototype.hasOwnProperty.call(BUILTIN_LAYOUTS, value);
}
