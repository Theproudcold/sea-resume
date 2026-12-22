import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import draggable from 'vuedraggable';
import { builtinTemplates } from '@/data/builtin-templates';
import { templateDemoData } from '@/data/template-demo';
import { installElementPlus } from '@/plugins/element';
import { BUILTIN_LAYOUT_IDS, BUILTIN_LAYOUTS } from '@/resume/builtinLayouts';
import { QUICK_LAYOUT_GUIDANCE } from '@/services/ai/layoutPrompt';
import { applyResumePatch, parseResumePatch } from '@/services/ai/resumePatch';
import { useResumeStore } from '@/stores/resume';
import { buildResumeSnapshot, resumeFromSnapshot, resumeSnapshotToMetadata } from '@/utils/custom-template';
import { validateResumeData } from '@/utils/export-json';
import { builtinToRecipe, recipeForResume } from '@/utils/layout-template';
import { parseResumeMarkdown } from '@/utils/markdown/parseResumeMarkdown';
import { getPdfTemplateLayout } from '@/utils/pdf/template-layouts';
import PreviewPanel from '../PreviewPanel.vue';
import { getTemplateComponent, resolveTemplateView, templateRegistry } from '../template-registry';
import LayoutRecipeTemplate from '../templates/LayoutRecipeTemplate.vue';

const presets = ['compact', 'ledger', 'chronicle', 'specialist', 'portfolio'] as const;

enableAutoUnmount(afterEach);
beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

describe('内置模板注册与内容交换', () => {
  it('模板库、预览、导入白名单、版式种子、快捷助手和 PDF 保持一致', () => {
    expect(builtinTemplates.map(template => template.id)).toEqual(BUILTIN_LAYOUT_IDS);
    expect(Object.keys(templateRegistry).sort()).toEqual([...BUILTIN_LAYOUT_IDS].sort());
    for (const { id, name, structure } of builtinTemplates) {
      expect(QUICK_LAYOUT_GUIDANCE).toContain(`${name} ${id}`);
      expect(getTemplateComponent(id)).toBeTruthy();
      const layout = getPdfTemplateLayout(id);
      expect(layout.variant).toBe(id);
      expect(layout.sidebarSections ?? []).toEqual(BUILTIN_LAYOUTS[id].sidebarSections);
      if (structure !== 'single') expect(`sidebar-${layout.sidebarSide ?? 'left'}`).toBe(structure);
    }
    for (const unknown of ['missing', 'constructor', '__proto__']) {
      expect(getTemplateComponent(unknown)).toBeNull();
      expect(getPdfTemplateLayout(unknown).id).toBe('modern');
      expect(() => parseResumePatch({ operations: [{ type: 'set_template', templateId: unknown }] })).toThrow('不支持的模板');
    }
  });

  it.each(presets)('%s 从 Markdown 到 JSON、内容模板和 AI 切换都保留原始标识', (templateId) => {
    const parsed = parseResumeMarkdown(`---\ntemplate: ${templateId}\n---\n# 林晓\n\n## 技能\n- Vue`).resume;
    expect(parsed.templateId).toBe(templateId);
    const imported = validateResumeData(JSON.parse(JSON.stringify(parsed)));
    expect(imported.templateId).toBe(templateId);
    const snapshot = buildResumeSnapshot(imported, { name: '我的模板' });
    const copy = resumeFromSnapshot(snapshot);
    expect(copy.templateId).toBe(templateId);
    const seed = recipeForResume(copy);
    expect(seed.seedId).toBe(templateId);
    expect(resumeSnapshotToMetadata(snapshot).structure).toBe(seed.structure);
    const operations = parseResumePatch({ operations: [{ type: 'set_template', templateId }] }).operations;
    const updated = applyResumePatch({ ...copy, templateId: 'modern', layout: builtinToRecipe('tech', copy.theme) }, operations);
    expect(updated.templateId).toBe(templateId);
    expect(updated.layout).toBeUndefined();
    expect(updated.basic.name).toBe('林晓');
    expect(resolveTemplateView(updated)).toBe(templateRegistry[templateId]);
    expect(resolveTemplateView({ ...updated, layout: seed })).toBe(LayoutRecipeTemplate);
  });

  it('编辑一个种子不污染后续的页眉和分栏，快照按实际嵌入的版式归类', () => {
    const data = structuredClone(templateDemoData);
    data.templateId = 'portfolio';
    const recipe = builtinToRecipe('portfolio', data.theme);
    recipe.structure = 'single';
    recipe.header.avatar = 'none';
    recipe.sidebarSections.push('projects');
    const next = builtinToRecipe('portfolio', data.theme);
    expect(next.header.avatar).toBe('end');
    expect(next.sidebarSections).toEqual(['skills']);
    const snapshot = buildResumeSnapshot({ ...data, layout: recipe }, { name: '转单栏' });
    expect(resumeSnapshotToMetadata(snapshot).structure).toBe('single');
  });
});

describe('新模板与主预览面板', () => {
  it.each(presets)('%s 通过真实预览接收主题与内容变更，保留隐藏项和自定义字段', async (templateId) => {
    const store = useResumeStore();
    const data = structuredClone(templateDemoData);
    data.templateId = templateId;
    data.basic.email = 'long-address-for-screen-and-print@example.org';
    data.basic.customContacts = [{ id: 'extra', label: '作品', value: 'portfolio.example.org', icon: '' }];
    data.theme.moduleMargins = { top: 0, bottom: 0, left: 14, right: 18 };
    data.hiddenSections = ['education'];
    data.projects[1]!.visible = false;
    data.customBlocks = [
      { id: 'awards', title: '新奖项名', type: 'list', order: 4, content: [
        { id: 'a', title: '公开荣誉', description: '<p>团队成果</p>' },
        { id: 'b', title: '未公开荣誉', visible: false, description: '隐藏荣誉' },
      ] },
    ];
    data.sectionOrder.push('awards');
    store.data = data;
    const wrapper = mount(PreviewPanel, { global: { plugins: [installElementPlus] } });
    await vi.waitFor(() => expect(wrapper.findComponent(draggable).exists()).toBe(true));
    const sheet = wrapper.get(`.${templateId}-template`);
    const style = (name: string) => (sheet.element as HTMLElement).style.getPropertyValue(name);
    expect(style('--margin-top')).toBe('0px');
    expect(style('--margin-bottom')).toBe('0px');
    expect(style('--margin-left')).toBe('14px');
    expect(style('--margin-right')).toBe('18px');
    expect(sheet.text()).toContain(data.basic.email);
    expect(sheet.text()).toContain('作品：portfolio.example.org');
    expect(sheet.get('.project-link').attributes('href')).toBe(data.projects[0]!.link);
    expect(sheet.text()).toContain('ECharts');
    expect(sheet.text()).toContain('新奖项名');
    expect(sheet.text()).toContain('团队成果');
    expect(sheet.text()).not.toContain('隐藏荣誉');
    expect(sheet.text()).not.toContain('华东理工大学');
    expect(sheet.text()).not.toContain('审批流设计器');
    expect(sheet.find('.contact-icon').exists()).toBe(true);
    const sidebar = sheet.find('[data-region="sidebar"]');
    expect(sidebar.exists()).toBe(templateId === 'specialist' || templateId === 'portfolio');
    if (sidebar.exists()) {
      expect(sidebar.text()).toContain('前端框架');
      expect(sidebar.text().includes(data.basic.email)).toBe(templateId === 'portfolio');
      expect(sheet.get('[data-region="main"]').text()).not.toContain('前端框架');
    }
    expect(sheet.find('.index-heading').exists()).toBe(templateId === 'ledger');
    await sheet.get('[data-section="projects"]').trigger('click');
    expect(store.activeSection).toBe('projects');
    store.data.hiddenSections = [];
    store.data.theme = { ...data.theme, fontSize: 18, lineHeight: 1.2, color: '#1e4936', pageMargins: 0, displayIcons: false };
    await nextTick();
    expect(style('--accent')).toBe('#1e4936');
    expect(style('--font-size')).toBe('18px');
    expect(style('--line-height')).toBe('1.2');
    expect(style('--page-margin')).toBe('0px');
    expect(sheet.find('.contact-icon').exists()).toBe(false);
    expect(sheet.text()).toContain('3.7/4.0');
    expect(sheet.get('[data-section="education"]').element.closest('[data-region]')?.getAttribute('data-region'))
      .toBe(templateId === 'specialist' ? 'sidebar' : 'main');
  });

  it('主栏拖拽只包含可见章节，保留全隐藏条目的位置，并补齐旧顺序中遗漏的模块', async () => {
    const store = useResumeStore();
    store.data = { ...structuredClone(templateDemoData), templateId: 'compact', sectionOrder: ['experience', 'projects', 'education'] };
    store.data.projects.forEach(item => { item.visible = false; });
    const updateOrder = vi.spyOn(store, 'updateSectionOrder').mockImplementation(() => {});
    const wrapper = mount(PreviewPanel, { global: { plugins: [installElementPlus] } });
    await vi.waitFor(() => expect(wrapper.findComponent(draggable).exists()).toBe(true));
    const list = wrapper.getComponent(draggable);
    expect(list.props('modelValue')).toEqual(['experience', 'education', 'skills']);
    expect(list.text()).toContain('前端框架');
    expect(list.text()).not.toContain('智能数据看板平台');
    list.vm.$emit('update:modelValue', ['skills', 'experience', 'education']);
    expect(updateOrder).toHaveBeenCalledWith(['skills', 'projects', 'experience', 'education']);
  });

  it('拖拽主栏不会丢掉侧栏和隐藏章节，侧栏也可以独立排序', async () => {
    const store = useResumeStore();
    store.data = { ...structuredClone(templateDemoData), templateId: 'specialist', hiddenSections: ['projects'] };
    store.data.customBlocks.push({ id: 'links', title: '资料', type: 'text', content: '正文', order: 4 });
    store.data.sectionOrder.push('links');
    const updateOrder = vi.spyOn(store, 'updateSectionOrder').mockImplementation(() => {});
    const wrapper = mount(PreviewPanel, { global: { plugins: [installElementPlus] } });
    await vi.waitFor(() => expect(wrapper.findAllComponents(draggable)).toHaveLength(2));
    wrapper.get('[data-region="main"]').getComponent(draggable).vm.$emit('update:modelValue', ['links', 'experience']);
    expect(updateOrder).toHaveBeenLastCalledWith(['links', 'projects', 'education', 'skills', 'experience']);
    wrapper.get('[data-region="sidebar"]').getComponent(draggable).vm.$emit('update:modelValue', ['skills', 'education']);
    expect(updateOrder).toHaveBeenLastCalledWith(['experience', 'projects', 'skills', 'education', 'links']);
  });
});
