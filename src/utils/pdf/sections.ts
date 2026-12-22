import type { Content } from 'pdfmake/interfaces';
import type { CustomBlock, ResumeData } from '@/types/resume';
import { orderedSectionIds, PDF_SECTION_TITLE_FALLBACKS, sectionDisplayTitle } from '@/resume/sections';
import { formatResumeDateRange } from './dateFormat';
import { richTextToPdfContent } from './richText';
import type { PdfTemplateLayout } from './template-layouts';

export interface PdfResumeSection {
  id: string;
  title: string;
  content: Content[];
}

type SectionOptions = Pick<PdfTemplateLayout, 'entryStyle' | 'sidebarSections'>;
type EntryStyle = SectionOptions['entryStyle'] | 'stacked';

function isVisible<T extends { visible?: boolean }>(item: T): boolean {
  return item.visible !== false;
}

/** 单条长经历也可能超过一整页。pdfmake 会丢弃超高的 unbreakable 块，正文必须能逐行分页。 */
function entry(style: EntryStyle, title: string, date: string, subtitle: string | undefined, body: Content[]): Content {
  const inline = style === 'inline';
  const heading: Content = {
    text: inline && subtitle ? [title, { text: `    ${subtitle}`, style: 'entrySubtitle', bold: false }] : title,
    style: 'entryTitle',
  };
  const details: Content[] = [
    ...(!inline && subtitle ? [{ text: subtitle, style: 'entrySubtitle', margin: [0, 0, 0, 2] } as Content] : []),
    ...body,
  ];
  if (style === 'dated') {
    return {
      columns: [
        { width: '21%', text: date, style: 'entryDate', alignment: 'left' },
        { width: '79%', stack: [heading, ...details] },
      ],
      columnGap: 10,
      margin: [0, 0, 0, 8],
    };
  }
  // 侧栏的日期单占一行。主栏给定比例，防止 pdfmake 按连续英文的最小宽度把另一列挤出纸面。
  const rows: Content[] = style === 'stacked'
    ? [heading, ...(date ? [{ text: date, style: 'entryDate', alignment: 'left' } as Content] : [])]
    : [{
      columns: [
        { ...heading, width: date ? '70%' : '100%' },
        ...(date ? [{ width: '30%', text: date, style: 'entryDate' }] : []),
      ],
      columnGap: 8,
      margin: [0, 0, 0, 2],
    }];
  return { stack: [...rows, ...details], margin: [0, 0, 0, inline ? 4 : 8] };
}

function buildExperience(data: ResumeData, style: EntryStyle): Content[] {
  return data.experiences.filter(isVisible).map((item) => entry(
    style, item.company, formatResumeDateRange(item.startDate, item.endDate, data.theme.dateFormat), item.position,
    [
      ...richTextToPdfContent(item.description),
      ...(item.highlights?.length ? [{ ul: item.highlights.filter(Boolean), style: 'richList', margin: [0, 1, 0, 0] } as Content] : []),
    ],
  ));
}

function buildEducation(data: ResumeData, style: EntryStyle): Content[] {
  return data.education.filter(isVisible).map((item) => entry(
    style, item.school, formatResumeDateRange(item.startDate, item.endDate, data.theme.dateFormat),
    [item.degree, item.major].filter(Boolean).join(' · '),
    item.gpa ? [{ text: `GPA：${item.gpa}`, style: 'bodyText' }] : [],
  ));
}

function buildProjects(data: ResumeData, style: EntryStyle): Content[] {
  return data.projects.filter(isVisible).map((item) => {
    const content: Content[] = [];
    if (item.techStack?.length) content.push({ text: [{ text: '技术架构：', bold: true }, item.techStack.join(' + ')], style: 'bodyText', margin: [0, 0, 0, 3] });
    content.push(...richTextToPdfContent(item.description));
    if (item.link && /^https?:\/\//i.test(item.link)) content.push({ text: item.link, link: item.link, color: '#2563eb', fontSize: 8, margin: [0, 0, 0, 2] });
    return entry(style, item.name, formatResumeDateRange(item.startDate, item.endDate, data.theme.dateFormat), item.role, content);
  });
}

function buildSkills(data: ResumeData, style: EntryStyle): Content[] {
  return data.skills.filter(isVisible).map((item) => {
    const skills = item.items.join('、');
    if (style === 'dated') {
      return {
        columns: [{ width: '21%', text: item.category, style: 'entryTitle' }, { width: '79%', text: skills }],
        columnGap: 10, margin: [0, 0, 0, 4],
      };
    }
    const label = item.category && item.category + (style === 'stacked' ? '\n' : '：');
    return {
      text: [{ text: label, bold: true }, skills],
      style: 'bodyText',
      margin: [0, 0, 0, 4],
    };
  });
}

function customBlockContent(block: CustomBlock, style: EntryStyle): Content[] {
  if (typeof block.content === 'string') return richTextToPdfContent(block.content);
  return block.content.filter(isVisible).map((item) =>
    entry(style, item.title, item.date ?? '', item.subtitle, richTextToPdfContent(item.description)));
}

function sectionContent(id: string, data: ResumeData, style: EntryStyle): Content[] {
  switch (id) {
    case 'experience': return buildExperience(data, style);
    case 'education': return buildEducation(data, style);
    case 'projects': return buildProjects(data, style);
    case 'skills': return buildSkills(data, style);
    default: {
      const block = data.customBlocks.find((item) => item.id === id);
      return block ? customBlockContent(block, style) : [];
    }
  }
}

export function buildResumeSections(data: ResumeData, options: SectionOptions = {}): PdfResumeSection[] {
  return orderedSectionIds(data)
    .filter((id) => !data.hiddenSections?.includes(id))
    .map((id) => ({
      id,
      title: sectionDisplayTitle(data, id, PDF_SECTION_TITLE_FALLBACKS),
      content: sectionContent(id, data, options.sidebarSections?.includes(id) ? 'stacked' : options.entryStyle),
    }))
    .filter((section) => section.content.length > 0);
}
