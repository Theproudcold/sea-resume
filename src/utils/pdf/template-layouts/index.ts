import type { PdfTemplateLayout, PdfLayoutVariant } from './types';
import { BUILTIN_LAYOUTS, isLayoutSeedId } from '@/resume/builtinLayouts';
import { aiAgentPdfLayout } from './ai-agent';
import { campusPdfLayout } from './campus';
import { classicPdfLayout } from './classic';
import { creativePdfLayout } from './creative';
import { editorialPdfLayout } from './editorial';
import { engineerPdfLayout } from './engineer';
import { executivePdfLayout } from './executive';
import { minimalPdfLayout } from './minimal';
import { modernPdfLayout } from './modern';
import { professionalPdfLayout } from './professional';
import { techPdfLayout } from './tech';

export type { PdfTemplateLayout, PdfLayoutVariant } from './types';

/** 从预览的版式定义读取侧栏方向与模块，不再为每套排版维护第二份分栏表。 */
function preset(id: PdfLayoutVariant, options: Partial<PdfTemplateLayout> = {}): PdfTemplateLayout {
  const seed = BUILTIN_LAYOUTS[id];
  return {
    ...modernPdfLayout,
    id,
    variant: id,
    ...(seed.structure !== 'single' ? {
      sidebarSections: [...seed.sidebarSections],
      sidebarSide: seed.structure === 'sidebar-right' ? 'right' : 'left',
    } : {}),
    ...options,
  };
}

export const pdfTemplateLayouts: Record<PdfLayoutVariant, PdfTemplateLayout> = {
  modern: modernPdfLayout,
  professional: professionalPdfLayout,
  creative: creativePdfLayout,
  minimal: minimalPdfLayout,
  tech: techPdfLayout,
  'ai-agent': aiAgentPdfLayout,
  classic: classicPdfLayout,
  editorial: editorialPdfLayout,
  engineer: engineerPdfLayout,
  executive: executivePdfLayout,
  campus: campusPdfLayout,
  compact: preset('compact', { compact: true, entryStyle: 'inline' }),
  ledger: preset('ledger', { entryStyle: 'inline' }),
  chronicle: preset('chronicle', { entryStyle: 'dated' }),
  specialist: preset('specialist'),
  portfolio: preset('portfolio', { headerFill: '#162433', headerText: '#ffffff' }),
};

export function getPdfTemplateLayout(templateId: string): PdfTemplateLayout {
  return isLayoutSeedId(templateId) ? pdfTemplateLayouts[templateId] : modernPdfLayout;
}
