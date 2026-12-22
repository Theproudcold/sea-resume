import type { Column, Content, Node as PdfNode, NodeQueries, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { LayoutRecipe } from '@/types/layout-template';
import type { ResumeData } from '@/types/resume';
import { BUILTIN_LAYOUTS } from '@/resume/builtinLayouts';
import { readLayoutRecipe, splitSections } from '@/utils/layout-template';
import { getResumeSmartFields } from '@/utils/resumeSmartFields';
import { buildResumeSections, type PdfResumeSection } from './sections';
import { getPdfTemplateLayout, type PdfTemplateLayout } from './template-layouts';
import { richTextToPdfContent } from './richText';

// 与 pdfmake 的竖版 A4 纸张尺寸一致，单位为磅。
const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;

function validColor(value: string | undefined, fallback: string): string {
  return value && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value) ? value : fallback;
}

function pxToPt(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(72, value * 0.75));
}

function safeLink(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value, 'https://resume.invalid');
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol) ? value : undefined;
  } catch {
    return undefined;
  }
}

function contactRuns(data: ResumeData, color: string): Content[] {
  const values: Array<{ label: string; value?: string; href?: string }> = [
    { label: '电话', value: data.basic.phone, href: data.basic.phone ? `tel:${data.basic.phone.replace(/[^\d+]/g, '')}` : undefined },
    { label: '邮箱', value: data.basic.email, href: data.basic.email ? `mailto:${data.basic.email}` : undefined },
    { label: '所在地', value: data.basic.location },
    { label: '主页', value: data.basic.website, href: safeLink(data.basic.website) },
    ...(data.basic.customContacts ?? []).map((contact) => ({ label: contact.label, value: contact.value })),
  ].filter((item) => item.value?.trim());

  const runs: Content[] = [];
  values.forEach((item, index) => {
    if (index) runs.push({ text: '  ·  ', color });
    const link = item.href ? safeLink(item.href) : undefined;
    runs.push({
      text: item.label ? `${item.label}：${item.value}` : item.value!,
      color,
      ...(link ? { link, decoration: 'underline' } : {}),
    });
  });
  // 只使用用户开启的计算结果，生日原值不写入文档。
  const { age, workExperience } = getResumeSmartFields(data);
  for (const text of [age !== null && `${age} 岁`, workExperience && `工作经验 ${workExperience}`]) {
    if (!text) continue;
    if (runs.length) runs.push({ text: '  ·  ', color });
    runs.push({ text, color });
  }
  return runs;
}

/**
 * 列宽根据纸张和边距计算，避免长网址把 * 列的最小宽度撑到纸面外。
 * 反白页眉的底色放在表格单元上，pdfmake 不会给 columns 自身绘制底色。
 */
function headerColumns(profile: Content[], options: {
  pageMargin: number;
  avatar?: string;
  avatarFirst: boolean;
  fill?: string;
  alignment?: 'left' | 'center';
}): Content {
  const { pageMargin, avatar, avatarFirst, fill, alignment = 'left' } = options;
  const size = 58;
  const columnGap = 14;
  const padding = fill ? 12 : 0;
  const width = A4_WIDTH_PT - 2 * (pageMargin + padding) - (avatar ? size + columnGap : 0);
  const image: Column[] = avatar ? [{ image: avatar, width: size, fit: [size, size], alignment: 'center' }] : [];
  const text: Column = { stack: profile, width, alignment };
  const columns = avatarFirst ? [...image, text] : [text, ...image];
  if (!fill) return { columns, columnGap, margin: [0, 0, 0, 13] };
  return {
    table: {
      widths: ['100%'],
      body: [[{ columns, columnGap, fillColor: fill, margin: padding }]],
    },
    layout: 'noBorders',
    margin: [0, 0, 0, 14],
  };
}

function createHeader(data: ResumeData, layout: PdfTemplateLayout, pageMargin: number, avatar?: string): Content {
  const headerText = layout.headerText ?? layout.ink;
  const seed = BUILTIN_LAYOUTS[layout.variant];
  const contacts = seed.contactsPlacement === 'header' ? contactRuns(data, headerText) : [];
  const centered = seed.header.align === 'center';
  const align = centered ? { alignment: 'center' as const } : {};
  const profile: Content[] = [
    { text: data.basic.name || data.title || '简历', style: 'resumeName', color: headerText, ...align },
    ...(data.basic.title ? [{ text: data.basic.title, style: 'resumeHeadline', color: headerText, ...align } as Content] : []),
    ...(contacts.length
      ? [{ text: contacts, style: 'contactLine', margin: [0, 5, 0, 0], ...align } as Content]
      : []),
  ];
  if (centered) {
    return {
      stack: [
        ...(avatar ? [{ image: avatar, fit: [54, 54], alignment: 'center' as const, margin: [0, 0, 0, 6] } as Content] : []),
        ...profile,
      ],
      margin: [0, 0, 0, 13],
    };
  }
  return headerColumns(profile, {
    pageMargin, avatar, avatarFirst: seed.header.avatar === 'start', fill: layout.headerFill,
  });
}

function createSectionHeading(section: PdfResumeSection, layout: PdfTemplateLayout, topMargin: number): Content {
  const accentOnly = BUILTIN_LAYOUTS[layout.variant].heading === 'accent'
    || layout.variant === 'tech'
    || layout.variant === 'compact'
    || layout.variant === 'portfolio';
  return {
    text: section.title,
    style: 'sectionHeader',
    color: accentOnly ? layout.accent : layout.ink,
    margin: [0, topMargin, 0, 5],
    ...(!accentOnly ? { decoration: 'underline' as const, decorationColor: layout.accent, decorationStyle: 'solid' as const } : {}),
  };
}

function renderSections(sections: PdfResumeSection[], layout: PdfTemplateLayout, topMargin: number): Content[] {
  if (layout.variant === 'ledger') {
    return sections.map(section => ({
      columns: [
        { width: '17%', text: section.title, style: 'sectionHeader', color: layout.accent },
        { width: '83%', stack: section.content },
      ],
      columnGap: 12,
      margin: [0, topMargin, 0, 0],
    }));
  }
  return sections.flatMap((section) => [
    createSectionHeading(section, layout, topMargin),
    ...section.content,
  ]);
}

function createTwoColumnBody(
  data: ResumeData,
  sections: PdfResumeSection[],
  layout: PdfTemplateLayout,
  topMargin: number,
): Content {
  const sidebarSections = new Set(layout.sidebarSections ?? []);
  const sidebar = sections.filter((section) => sidebarSections.has(section.id));
  const main = sections.filter((section) => !sidebarSections.has(section.id));
  const seed = BUILTIN_LAYOUTS[layout.variant];
  const summary = richTextToPdfContent(data.basic.summary);
  const includeContactsInSidebar = seed.contactsPlacement === 'sidebar';
  const contactContent = includeContactsInSidebar ? contactRuns(data, layout.ink) : [];
  const contacts = contactContent.length
    ? [{ text: '联系方式', style: 'sidebarHeader', color: layout.accent } as Content, { text: contactContent, style: 'sidebarContact', margin: [0, 0, 0, 8] } as Content]
    : [];
  const sideStack: Content[] = [
    ...(seed.summaryPlacement === 'sidebar' && summary.length
      ? [{ text: '个人简介', style: 'sidebarHeader', color: layout.accent } as Content, ...summary] : []),
    ...contacts,
    ...renderSections(sidebar, layout, topMargin),
  ];
  // pdfmake 会让 * 列至少占满最长单词的宽度。两列都给定比例，超长链接才能在栏内换行。
  const sideCol: Column = { width: `${seed.sidebarWidth}%`, stack: sideStack };
  const mainCol: Column = {
    width: `${100 - seed.sidebarWidth}%`,
    stack: [...(seed.summaryPlacement === 'main' ? summary : []), ...renderSections(main, layout, topMargin)],
  };
  return {
    columns: layout.sidebarSide === 'right' ? [mainCol, sideCol] : [sideCol, mainCol],
    columnGap: 18,
  };
}

function recipeHeading(section: PdfResumeSection, recipe: LayoutRecipe, accent: string, ink: string, topMargin: number): Content {
  const color = recipe.heading === 'accent' ? accent : ink;
  return {
    text: section.title,
    style: 'sectionHeader',
    color,
    margin: [0, topMargin, 0, 5],
    ...(recipe.heading === 'underline' ? { decoration: 'underline' as const, decorationColor: accent, decorationStyle: 'solid' as const } : {}),
  };
}

function recipeSectionStack(sections: PdfResumeSection[], recipe: LayoutRecipe, accent: string, ink: string, topMargin: number): Content[] {
  return sections.flatMap((section) => [recipeHeading(section, recipe, accent, ink, topMargin), ...section.content]);
}

/** 自定义版式和 DOM 预览读同一份配方，内置排印细节不影响已经保存的配方。 */
function createRecipePdfDefinition(data: ResumeData, recipe: LayoutRecipe, avatarDataUrl?: string): TDocumentDefinitions {
  const accent = validColor(data.theme.color, recipe.tokens.accent);
  const ink = validColor(recipe.tokens.ink, '#1f2937');
  const muted = validColor(recipe.tokens.muted, '#64748b');
  const dark = recipe.paper === 'dark';
  const headerText = recipe.header.fill === 'accent' ? '#ffffff' : ink;
  const single = recipe.structure === 'single';
  const sections = buildResumeSections(data, { sidebarSections: single ? [] : recipe.sidebarSections });
  const columns = splitSections(recipe, sections.map((section) => section.id));
  const byId = new Map(sections.map((section) => [section.id, section]));
  const pick = (ids: string[]) => ids.flatMap((id) => byId.get(id) ? [byId.get(id)!] : []);
  const margin = pxToPt(data.theme.pageMargins, 32);
  const sectionGap = pxToPt(data.theme.moduleMargins.bottom, 12);
  const contacts = contactRuns(data, single || recipe.contactsPlacement === 'header' ? headerText : ink);
  const summary = data.basic.summary && recipe.summaryPlacement !== 'hidden' ? richTextToPdfContent(data.basic.summary) : [];
  const profile: Content[] = [
    { text: data.basic.name || data.title || '简历', style: 'resumeName', color: headerText },
    ...(data.basic.title ? [{ text: data.basic.title, style: 'resumeHeadline', color: headerText } as Content] : []),
    ...((single || recipe.contactsPlacement === 'header') && contacts.length ? [{ text: contacts, style: 'contactLine', margin: [0, 5, 0, 0] } as Content] : []),
  ];
  const content: Content[] = [headerColumns(profile, {
    pageMargin: margin,
    avatar: recipe.header.avatar === 'none' ? undefined : avatarDataUrl,
    avatarFirst: recipe.header.avatar === 'start',
    alignment: recipe.header.align === 'center' ? 'center' : 'left',
    fill: recipe.header.fill === 'accent' ? accent : undefined,
  })];
  const main = recipeSectionStack(pick(columns.main), recipe, accent, ink, sectionGap);
  if (!single) {
    const sidebarSections = pick(columns.sidebar);
    const sidebar: Content[] = [
      ...(recipe.summaryPlacement === 'sidebar' ? summary : []),
      ...(recipe.contactsPlacement === 'sidebar' && contacts.length ? [{ text: contacts, style: 'sidebarContact', margin: [0, 0, 0, 8] } as Content] : []),
      ...recipeSectionStack(sidebarSections, recipe, accent, ink, sectionGap),
    ];
    const sidebarColumn: Column = { width: `${recipe.sidebarWidth}%`, stack: sidebar };
    const mainColumn: Column = { width: `${100 - recipe.sidebarWidth}%`, stack: [...(recipe.summaryPlacement === 'main' ? summary : []), ...main] };
    content.push({
      columns: recipe.structure === 'sidebar-right' ? [mainColumn, sidebarColumn] : [sidebarColumn, mainColumn],
      columnGap: 18,
    });
  } else {
    if (recipe.summaryPlacement !== 'hidden') content.push(...summary);
    content.push(...main);
  }
  const fontSize = Math.max(7, Math.min(18, pxToPt(data.theme.fontSize, 10) || 10));
  const lineHeight = Math.max(1, Math.min(2, Number(data.theme.lineHeight) || 1.35));
  return {
    pageSize: 'A4',
    pageMargins: [margin, margin, margin, margin],
    ...(dark ? { background: { canvas: [{ type: 'rect', x: 0, y: 0, w: A4_WIDTH_PT, h: A4_HEIGHT_PT, color: '#18232d' }] } } : {}),
    info: { title: `${data.basic.name || data.title || '简历'} - 简历`, author: data.basic.name || '', subject: '简历' },
    defaultStyle: { font: 'NotoSansSC', fontSize, color: ink, lineHeight },
    styles: {
      resumeName: { fontSize: 22, bold: true, margin: [0, 0, 0, 2] },
      resumeHeadline: { fontSize: 11, color: recipe.header.fill === 'accent' ? '#ffffff' : muted, margin: [0, 0, 0, 1] },
      contactLine: { fontSize: 8, lineHeight: 1.2 },
      sidebarContact: { fontSize: 7.5, lineHeight: 1.3, color: ink },
      sectionHeader: { fontSize: 11, bold: true, color: accent },
      entryTitle: { fontSize, bold: true, color: ink },
      entryDate: { fontSize: Math.max(7, fontSize - 1), color: muted, alignment: 'right' },
      entrySubtitle: { fontSize: Math.max(7, fontSize - 0.5), color: muted },
      bodyText: { fontSize, lineHeight, color: ink },
      richList: { fontSize, lineHeight, margin: [8, 0, 0, 0], color: ink },
    },
    content,
  };
}

/** Build a searchable A4 PDF definition directly from resume data, without rendering the Vue DOM. */
export function createResumePdfDefinition(data: ResumeData, avatarDataUrl?: string): TDocumentDefinitions {
  const recipe = readLayoutRecipe(data.layout);
  if (recipe) return createRecipePdfDefinition(data, recipe, avatarDataUrl);
  const baseLayout = getPdfTemplateLayout(data.templateId);
  const layout: PdfTemplateLayout = {
    ...baseLayout,
    accent: validColor(data.theme.color, baseLayout.accent),
  };
  const sections = buildResumeSections(data, layout);
  const margin = pxToPt(data.theme.pageMargins, layout.pageMargin);
  const sectionGap = pxToPt(data.theme.moduleMargins.bottom, layout.compact ? 8 : 12);
  const content: Content[] = [createHeader(data, layout, margin, avatarDataUrl)];

  if (layout.sidebarSections?.length) {
    content.push(createTwoColumnBody(data, sections, layout, sectionGap));
  } else {
    const summary = richTextToPdfContent(data.basic.summary);
    if (summary.length && layout.variant === 'ledger') {
      sections.unshift({ id: 'summary', title: '个人简介', content: summary });
    } else {
      content.push(...summary);
    }
    content.push(...renderSections(sections, layout, sectionGap));
  }

  const fontSize = Math.max(7, Math.min(18, pxToPt(data.theme.fontSize, 10) || 10));
  const lineHeight = Math.max(1, Math.min(2, Number(data.theme.lineHeight) || 1.35));
  const definitions: TDocumentDefinitions = {
    pageSize: 'A4',
    pageMargins: [margin, margin, margin, margin],
    info: {
      title: `${data.basic.name || data.title || '简历'} - 简历`,
      author: data.basic.name || '',
      subject: '简历',
    },
    defaultStyle: { font: 'NotoSansSC', fontSize, color: layout.ink, lineHeight },
    styles: {
      resumeName: { fontSize: layout.compact ? 20 : 23, bold: true, margin: [0, 0, 0, 2] },
      resumeHeadline: { fontSize: layout.compact ? 10 : 11, color: layout.muted, margin: [0, 0, 0, 1] },
      contactLine: { fontSize: layout.compact ? 7 : 8, lineHeight: 1.2 },
      sidebarContact: { fontSize: 7.5, lineHeight: 1.3 },
      sectionHeader: { fontSize: layout.compact ? 10 : 11, bold: true, color: layout.accent },
      sidebarHeader: { fontSize: 9, bold: true, margin: [0, 7, 0, 4] },
      entryTitle: { fontSize, bold: true, color: layout.ink },
      entryDate: { fontSize: Math.max(7, fontSize - 1), color: layout.entryStyle === 'dated' ? layout.accent : layout.muted, alignment: 'right' },
      entrySubtitle: { fontSize: Math.max(7, fontSize - 0.5), color: layout.muted },
      bodyText: { fontSize, lineHeight },
      richList: { fontSize, lineHeight, margin: [8, 0, 0, 0] },
    },
    content,
    pageBreakBefore(currentNode: PdfNode, nodeQueries: NodeQueries) {
      const styles = Array.isArray(currentNode.style) ? currentNode.style : [currentNode.style];
      return styles.includes('sectionHeader') && nodeQueries.getFollowingNodesOnPage().length === 0;
    },
  };
  return definitions;
}
