import { describe, expect, it } from 'vitest';
import { templateDemoData } from '@/data/template-demo';
import { formatResumeDateRange } from '../dateFormat';
import { createResumePdfDefinition } from '../createResumePdfDefinition';
import { richTextToPdfContent } from '../richText';
import { buildResumeSections } from '../sections';
import { builtinToRecipe } from '@/utils/layout-template';
import { getPdfTemplateLayout, pdfTemplateLayouts } from '../template-layouts';
import type { ResumeData } from '@/types/resume';
import { BUILTIN_LAYOUT_IDS, BUILTIN_LAYOUTS } from '@/resume/builtinLayouts';

function textFrom(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textFrom).join(' ');
  if (value && typeof value === 'object') return Object.entries(value)
    .filter(([key]) => key !== 'link')
    .map(([, child]) => textFrom(child))
    .join(' ');
  return '';
}

function cloneDemo(): ResumeData {
  return structuredClone(templateDemoData);
}

describe('pdfmake resume definition', () => {
  it('内置模板和保存版式均保留明确设置的零页边距', () => {
    const data = cloneDemo();
    data.templateId = 'compact';
    data.theme.pageMargins = 0;
    for (const layout of [undefined, builtinToRecipe('compact', data.theme)]) {
      expect(createResumePdfDefinition({ ...data, layout }).pageMargins).toEqual([0, 0, 0, 0]);
    }
  });

  it('只导出用户开启的年龄和工作年限，内置与自定义版式保持一致', () => {
    const data = cloneDemo();
    data.basic.birthDate = '1997-07-01';
    data.experiences = [{ ...data.experiences[0]!, startDate: '2020-01', endDate: '2021-12' }];
    for (const layout of [undefined, builtinToRecipe('professional', data.theme)]) {
      data.layout = layout;
      data.basic.showAge = data.basic.showExperienceYears = true;
      const output = textFrom(createResumePdfDefinition(data).content);
      expect(output).toMatch(/\d+ 岁/);
      expect(output).toMatch(/工作经验\s*2 年/);
      expect(output).not.toContain(data.basic.birthDate);
      data.basic.showAge = data.basic.showExperienceYears = false;
      const hidden = textFrom(createResumePdfDefinition(data).content);
      expect(hidden).not.toMatch(/\d+ 岁|工作经验\s*2 年/);
    }
  });

  it('provides a dedicated layout for each supported template and falls back safely', () => {
    expect(Object.keys(pdfTemplateLayouts).sort()).toEqual([...BUILTIN_LAYOUT_IDS].sort());
    expect(getPdfTemplateLayout('unknown')).toBe(pdfTemplateLayouts.modern);
    for (const templateId of Object.keys(pdfTemplateLayouts)) {
      const definition = createResumePdfDefinition({ ...cloneDemo(), templateId });
      expect(definition.pageSize).toBe('A4');
      expect(textFrom(definition.content)).toContain('李晨阳');
    }
    expect(pdfTemplateLayouts.professional.sidebarSections).toEqual(['education', 'skills']);
    expect(pdfTemplateLayouts.editorial.sidebarSections).toEqual(['skills', 'education']);
    expect(pdfTemplateLayouts.editorial.sidebarSide).toBe('right');
    expect(pdfTemplateLayouts.creative.headerFill).toBeTruthy();
    expect(pdfTemplateLayouts.tech.headerFill).toBeTruthy();
  });

  it.each(['specialist', 'portfolio'] as const)('%s 的摘要、联系信息与侧栏内容归属跟随同一份结构', (templateId) => {
    const data = { ...cloneDemo(), templateId };
    const [header, body] = createResumePdfDefinition(data).content as unknown as [unknown, { columns: unknown[] }];
    const seed = BUILTIN_LAYOUTS[templateId];
    const side = seed.structure === 'sidebar-left' ? 0 : 1;
    const sideText = textFrom(body.columns[side]);
    const mainText = textFrom(body.columns[1 - side]);
    expect(sideText).toContain('前端框架');
    expect(sideText).not.toContain('星海科技有限公司');
    expect(mainText).toContain('星海科技有限公司');
    expect(mainText).toContain(data.basic.summary);
    expect(mainText).not.toContain('前端框架');
    expect(textFrom(header).includes(data.basic.email)).toBe(seed.contactsPlacement === 'header');
    expect(sideText.includes(data.basic.email)).toBe(seed.contactsPlacement === 'sidebar');
    expect(sideText.includes('华东理工大学')).toBe(seed.sidebarSections.includes('education'));
    expect(mainText.includes('华东理工大学')).toBe(!seed.sidebarSections.includes('education'));
  });

  it('紧凑速读合并职务，咨询提纲分出章节名，编年履历把日期放在内容前', () => {
    const data = cloneDemo();
    delete data.basic.summary;
    const content = (templateId: string) => createResumePdfDefinition({ ...data, templateId }).content as unknown[];
    expect(content('compact')[2]).toMatchObject({
      stack: expect.arrayContaining([expect.objectContaining({ columns: [expect.objectContaining({
        text: ['星海科技有限公司', expect.objectContaining({ text: expect.stringContaining('高级前端工程师') })],
      }), expect.anything()] })]),
    });
    expect(content('ledger')[1]).toMatchObject({ columns: [{ text: '工作经历' }, { stack: expect.any(Array) }] });
    expect(content('chronicle')[2]).toMatchObject({ columns: [{ text: '2021.06 - 至今' }, { stack: expect.any(Array) }] });
  });

  it('反白页眉使用 pdfmake 能绘制底色的单元格，侧栏联系方式仍为深色', () => {
    const data = cloneDemo();
    data.layout = builtinToRecipe('portfolio', data.theme);
    const [header, body] = createResumePdfDefinition(data).content as unknown[];
    expect(header).toMatchObject({ table: { body: [[{ fillColor: data.theme.color }]] } });
    expect(JSON.stringify(body)).not.toContain('#ffffff');
  });

  it('honors section order, hidden sections, hidden entries and custom block visibility without mutating data', () => {
    const data = cloneDemo();
    data.sectionOrder = ['projects', 'experience', 'education', 'skills', 'awards'];
    data.hiddenSections = ['education'];
    data.experiences[0]!.visible = false;
    data.projects[0]!.visible = false;
    data.customBlocks = [{
      id: 'awards', title: '获奖经历', type: 'list', order: 0,
      content: [
        { id: 'award-hidden', title: '不应出现', date: '', description: 'hidden', visible: false },
        { id: 'award-visible', title: '优秀奖', date: '2024', description: '<p>团队荣誉</p>' },
      ],
    }];
    const orderBefore = [...data.customBlocks];

    const sections = buildResumeSections(data);
    expect(sections.map((section) => section.id)).toEqual(['projects', 'experience', 'skills', 'awards']);
    expect(textFrom(sections)).not.toContain('星海科技有限公司');
    expect(textFrom(sections)).not.toContain('智能数据看板平台');
    expect(textFrom(sections)).not.toContain('华东理工大学');
    expect(textFrom(sections)).not.toContain('不应出现');
    expect(textFrom(sections)).toContain('优秀奖');
    expect(data.customBlocks).toEqual(orderBefore);
  });

  it('formats all supported date masks and preserves unknown dates', () => {
    expect(formatResumeDateRange('2024-03', 'present', 'YYYY-MM')).toBe('2024-03 - 至今');
    expect(formatResumeDateRange('2024/03', '2025.11', 'MM/YYYY')).toBe('03/2024 - 11/2025');
    expect(formatResumeDateRange('now', '', 'MMM YYYY')).toBe('now');
  });

  it('converts allowed rich text to searchable runs and rejects unsafe markup and links', () => {
    const content = richTextToPdfContent(
      '<p>普通<strong>加粗</strong><em>斜体</em><a href="https://example.com/profile">安全链接</a><a href="javascript:alert(1)">危险链接</a></p><ul><li>列表一</li><li><u>列表二</u></li></ul><script>不应导出</script><img src="https://example.com/tracker.png">',
    );
    const serialized = JSON.stringify(content);
    expect(serialized).toContain('加粗');
    expect(serialized).toContain('斜体');
    expect(serialized).toContain('https://example.com/profile');
    expect(serialized).toContain('列表一');
    expect(serialized).not.toContain('javascript:');
    expect(serialized).not.toContain('不应导出');
    expect(serialized).not.toContain('tracker.png');
  });

  it('uses normalized page settings and preserves rich summary text', () => {
    const data = cloneDemo();
    data.basic.summary = '<p>简介中的<strong>中文</strong>和 <a href="mailto:a@example.com">邮箱</a></p>';
    const definition = createResumePdfDefinition(data);
    const content = textFrom(definition.content);
    expect(content).toContain('简介中的');
    expect(content).toContain('中文');
    expect(content).toContain('邮箱');
    expect(definition.pageMargins).toEqual([18, 18, 18, 18]);
  });
  it('exports the already-masked privacy copy without touching stored resume data', async () => {
    const data = cloneDemo();
    const originalName = data.basic.name;
    const originalEmail = data.basic.email;
    const originalPhone = data.basic.phone;
    const { createPrivacyMaskedResume } = await import('@/utils/privacyMask');
    const maskedDefinition = createResumePdfDefinition(createPrivacyMaskedResume(data));
    const text = textFrom(maskedDefinition.content);

    expect(text).toContain('匿名用户');
    expect(text).not.toContain(originalName);
    expect(text).not.toContain(originalEmail);
    expect(text).not.toContain(originalPhone);
    expect(data.basic.name).toBe(originalName);
    expect(data.basic.email).toBe(originalEmail);
  });

  it('reads a custom layout for columns, header fill and paper instead of the built-in template id', () => {
    const data = cloneDemo();
    data.templateId = 'modern';
    data.theme = { ...data.theme, fontSize: 16, color: '#0f766e' };
    const recipe = builtinToRecipe('professional', data.theme);
    recipe.structure = 'sidebar-right';
    recipe.header.fill = 'accent';
    recipe.paper = 'dark';
    data.layout = recipe;

    const definition = createResumePdfDefinition(data);
    const serialized = JSON.stringify(definition);
    expect(serialized).toContain('32%');
    expect(serialized).toContain('#0f766e');
    expect(serialized).toContain('#18232d');
    expect(textFrom(definition.content)).toContain('李晨阳');
    expect(definition.defaultStyle).toMatchObject({ fontSize: 12 });
  });
});
