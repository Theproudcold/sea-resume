import type { LayoutSeedId } from '@/types/layout-template';

export type PdfLayoutVariant = LayoutSeedId;

export interface PdfTemplateLayout {
  id: PdfLayoutVariant;
  variant: PdfLayoutVariant;
  accent: string;
  ink: string;
  muted: string;
  headerFill?: string;
  headerText?: string;
  sidebarSections?: string[];
  sidebarSide?: 'left' | 'right';
  entryStyle?: 'inline' | 'dated';
  pageMargin: number;
  compact?: boolean;
}
