import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ElMessage, ElMessageBox } from 'element-plus';
import { nextTick, reactive } from 'vue';
import { storageManager } from '@/services/storage/StorageManager';
import TemplateGallery from '@/views/TemplateGallery.vue';
import { useResumeStore } from '@/stores/resume';
import { useTemplateStore } from '@/stores/template';
import { useWorkbenchStore } from '@/stores/workbench';
import { templateDemoData } from '@/data/template-demo';
import { builtinToRecipe } from '@/utils/layout-template';
import { installElementPlus } from '@/plugins/element';
import TemplateCard from '@/components/template-gallery/TemplateCard.vue';
import TemplatePreviewDialog from '@/components/template-gallery/TemplatePreviewDialog.vue';
import { builtinTemplates } from '@/data/builtin-templates';

const query = reactive<Record<string, string>>({});
const { push, routeGuards } = vi.hoisted(() => ({ push: vi.fn(), routeGuards: {} as { leave?: () => boolean; update?: () => boolean } }));
vi.mock('vue-router', () => ({
  useRoute: () => ({ query }), useRouter: () => ({ push }),
  onBeforeRouteLeave: (guard: () => boolean) => { routeGuards.leave = guard; },
  onBeforeRouteUpdate: (guard: () => boolean) => { routeGuards.update = guard; },
}));

const stubs = {
  TemplateGalleryHeader: true,
  TemplateGalleryToolbar: true,
  TemplateCard: {
    props: ['template', 'disabled'],
    emits: ['select', 'preview'],
    template: '<article :data-template="template.id"><button class="select-template" :disabled="disabled" @click="$emit(\'select\')">使用</button><button class="preview-template" @click="$emit(\'preview\')">预览</button></article>',
  },
  TemplatePreviewDialog: {
    props: ['visible'],
    emits: ['apply', 'create'],
    template: '<aside v-if="visible" class="preview"><button class="apply-template" @click="$emit(\'apply\')">应用</button><button class="create-template" @click="$emit(\'create\')">新建</button></aside>',
  },
  ElEmpty: { template: '<div><slot /></div>' },
  ElButton: { emits: ['click'], template: '<button @click="$emit(\'click\')"><slot /></button>' },
};
const mountGallery = () => mount(TemplateGallery, { global: { stubs } });
enableAutoUnmount(afterEach);

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
  delete query.resumeId;
  push.mockReset();
  useResumeStore().$patch({ data: { ...structuredClone(templateDemoData), id: 'current' } });
  vi.spyOn(useTemplateStore(), 'loadTemplateLibrary').mockImplementation(() => {});
  vi.spyOn(useWorkbenchStore(), 'createResume').mockResolvedValue('new-resume');
  vi.spyOn(useResumeStore(), 'setTemplate').mockImplementation(() => {});
  vi.spyOn(useResumeStore(), 'applyTemplateSnapshot').mockImplementation(() => {});
  vi.spyOn(useResumeStore(), 'applyLayout').mockImplementation(() => {});
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() } as never));
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({ close: vi.fn() } as never));
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never);
});
afterEach(() => vi.restoreAllMocks());

function addCustomTemplate() {
  useTemplateStore().resumeSnapshots = [{
    id: 'custom-template', name: '我的模板', description: '已保存的内容', baseTemplateId: 'modern',
    createdAt: 1, updatedAt: 1, snapshot: structuredClone(templateDemoData),
  }];
}

// 保留真实父子组件接线，只隔离不影响试排的站点顶栏和弹窗传送层。
function mountPreviewGallery() {
  return mount(TemplateGallery, {
    global: {
      plugins: [installElementPlus],
      stubs: {
        TemplateGalleryHeader: true,
        ElDialog: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /><slot name="footer" /></div>' },
      },
    },
  });
}

describe('模板库试排', () => {
  it('保留当前模板标记，点击大图内的旧模板正文不触发编辑器章节跳转', async () => {
    query.resumeId = 'current';
    const store = useResumeStore();
    store.activeSection = 'skills';
    const wrapper = mountPreviewGallery();
    const current = wrapper.get('.template-card.is-current');
    expect(current.text()).toContain('现代简约');
    expect(current.text()).toContain('当前模板');
    await current.get('.template-card__preview').trigger('click');
    await vi.waitFor(() => expect(wrapper.find('.preview-dialog__paper .section-title').exists()).toBe(true));
    const experience = wrapper.get('.preview-dialog__paper .section-title');
    expect(experience.text()).toBe('工作经历');
    await experience.trigger('click');
    expect(store.activeSection).toBe('skills');
    expect(store.setTemplate).not.toHaveBeenCalled();
  });

  it('切回原简历后忽略另一份简历迟到的加载结果，并重置缩略图试排', async () => {
    query.resumeId = 'current';
    const store = useResumeStore();
    const original = { ...structuredClone(templateDemoData), id: 'current' };
    const other = { ...structuredClone(templateDemoData), id: 'other' };
    other.basic.name = '另一份简历';
    let finish!: () => void;
    vi.spyOn(storageManager, 'read').mockImplementation((id) => id === 'current'
      ? Promise.resolve(original)
      : new Promise(resolve => { finish = () => resolve(other); }));
    const wrapper = mountPreviewGallery();
    const trial = wrapper.get('.template-gallery__trial input');
    await trial.setValue(true);
    await wrapper.get('.template-card__preview').trigger('click');
    query.resumeId = 'other';
    await nextTick();
    expect(store.isLoading).toBe(true);
    expect(wrapper.find('.preview-dialog').exists()).toBe(false);
    expect(trial.attributes('disabled')).toBeDefined();
    query.resumeId = 'current';
    await nextTick();
    finish();
    await flushPromises();
    expect(store.data.id).toBe('current');
    expect((trial.element as HTMLInputElement).checked).toBe(false);
    expect(trial.attributes('disabled')).toBeUndefined();
    expect(wrapper.text()).not.toContain('另一份简历');
  });

  it('只有一套结果也标明内容来源，删掉最后一个内容模板后返回全部分类', async () => {
    query.resumeId = 'current';
    useTemplateStore().saveCurrentAsSnapshot(useResumeStore().data, { name: '个人内容备份' });
    const wrapper = mountPreviewGallery();
    await wrapper.findAll('.toolbar__tag').find(button => button.text() === '我的')!.trigger('click');
    expect(wrapper.findAllComponents(TemplateCard)).toHaveLength(1);
    await wrapper.get('.template-card__preview').trigger('click');
    expect(wrapper.get('.preview-dialog').text()).toContain('模板自带内容');
    expect(wrapper.find('.preview-dialog__pager').exists()).toBe(false);
    await wrapper.get('.preview-dialog__actions button').trigger('click');
    await wrapper.get('.template-card__manage .el-button--danger').trigger('click');
    await flushPromises();
    expect(wrapper.get('.toolbar__tag.is-active').text()).toBe('全部');
    expect(wrapper.findAllComponents(TemplateCard)).toHaveLength(builtinTemplates.length);
  });

  it('从工作台进入不展示其他简历，组合筛选结果为空时可以一键清空条件', async () => {
    useResumeStore().data.basic.name = '不能泄露的当前简历';
    const wrapper = mountPreviewGallery();
    expect(wrapper.find('.template-gallery__trial').exists()).toBe(false);
    const cards = () => wrapper.findAllComponents(TemplateCard);
    const doubles = builtinTemplates.filter(item => item.structure !== 'single');
    await wrapper.findAll('.toolbar__columns button')[2]!.trigger('click');
    expect(cards().map(item => item.props('template').id)).toEqual(doubles.map(item => item.id));
    expect(wrapper.get('.toolbar__count').text()).toBe(`${doubles.length} 套模板`);
    expect(cards().every(item => item.props('demoData').basic.name === templateDemoData.basic.name)).toBe(true);
    await wrapper.get('input[aria-label="搜索模板"]').setValue('设计 右侧栏');
    expect(cards().map(item => item.props('template').id)).toEqual(['editorial', 'portfolio']);
    await wrapper.findAll('.toolbar__tag').find(item => item.text() === '商务')!.trigger('click');
    expect(cards()).toHaveLength(0);
    await wrapper.get('.template-gallery__empty button').trigger('click');
    expect(cards()).toHaveLength(builtinTemplates.length);
    expect(wrapper.get('.toolbar__columns [aria-pressed="true"]').text()).toBe('不限栏数');
    expect(wrapper.get('.toolbar__tag.is-active').text()).toBe('全部');
  });

  it('只在主动勾选后把当前内容带到卡片，切回示例不改正文或已保存的内容模板', async () => {
    query.resumeId = 'current';
    const store = useResumeStore();
    store.data.basic.name = '本人内容';
    store.data.layout = builtinToRecipe('professional', store.data.theme);
    store.data.hiddenSections = ['projects'];
    const original = JSON.stringify(store.data);
    addCustomTemplate();
    const wrapper = mountPreviewGallery();
    const card = (id: string) => wrapper.findAllComponents(TemplateCard).find(el => el.props('template').id === id)!;
    expect(card('portfolio').props('demoData').basic.name).toBe(templateDemoData.basic.name);
    const trial = wrapper.get('.template-gallery__trial input');
    await trial.setValue(true);
    const personal = card('portfolio').props('demoData');
    expect(personal).toMatchObject({ templateId: 'portfolio', basic: { name: '本人内容' }, hiddenSections: ['projects'] });
    expect(personal.layout).toBeUndefined();
    expect(card('custom-template').props('demoData').basic.name).toBe(templateDemoData.basic.name);
    await card('portfolio').get('.template-card__preview').trigger('click');
    await vi.waitFor(() => expect(wrapper.get('.preview-dialog__paper').text()).toContain('本人内容'));
    expect(wrapper.get('.preview-dialog__paper').text()).not.toContain('智能数据看板平台');
    expect(card('portfolio').props('demoData')).toBe(personal);
    await trial.setValue(false);
    expect(card('portfolio').props('demoData').basic.name).toBe(templateDemoData.basic.name);
    expect(JSON.stringify(store.data)).toBe(original);
    expect(store.setTemplate).not.toHaveBeenCalled();
  });

  it('在筛选结果内连续预览，前后边界可见且只应用最后选中的模板', async () => {
    query.resumeId = 'current';
    const wrapper = mountPreviewGallery();
    await wrapper.findAll('.toolbar__columns button')[2]!.trigger('click');
    await wrapper.get('.template-card__preview').trigger('click');
    const dialog = wrapper.getComponent(TemplatePreviewDialog);
    const page = () => dialog.findAll('.preview-dialog__pager button');
    expect(page()[0]!.attributes('disabled')).toBeDefined();
    expect(dialog.props('template')?.id).toBe('professional');
    const canvas = dialog.get('.preview-dialog__canvas').element;
    canvas.scrollTop = 180;
    await page()[1]!.trigger('click');
    expect(canvas.scrollTop).toBe(0);
    expect(dialog.props('template')?.id).toBe('editorial');
    await page()[1]!.trigger('click');
    await page()[1]!.trigger('click');
    expect(page()[1]!.attributes('disabled')).toBeDefined();
    expect(dialog.props('template')?.id).toBe('portfolio');
    await page()[0]!.trigger('click');
    expect(dialog.props('template')?.id).toBe('specialist');
    expect(useResumeStore().setTemplate).not.toHaveBeenCalled();
    await dialog.get('.preview-dialog__actions .el-button--primary').trigger('click');
    await flushPromises();
    expect(useResumeStore().setTemplate).toHaveBeenCalledWith('specialist');
    expect(useResumeStore().setTemplate).toHaveBeenCalledTimes(1);
  });

  it('缩略图与大图都按保存的字号、颜色和边距试排，不修改当前主题', async () => {
    query.resumeId = 'current';
    const store = useResumeStore();
    store.data.basic.name = '当前编辑者';
    const original = JSON.stringify(store.data);
    const recipe = builtinToRecipe('professional', {
      ...templateDemoData.theme, fontSize: 17, color: '#14532d', pageMargins: 38,
    });
    useTemplateStore().savedRecipes = [{
      id: 'green', name: '松绿版式', description: '', createdAt: 1, updatedAt: 1, recipe,
    }];
    const wrapper = mountPreviewGallery();
    const card = wrapper.findAllComponents(TemplateCard).find((item) => item.props('template').id === 'green')!;
    const expected = { color: '#14532d', fontSize: 17, pageMargins: 38 };
    expect(card.props('demoData').theme).toMatchObject(expected);
    await card.get('.template-card__preview').trigger('click');
    const dialog = wrapper.getComponent(TemplatePreviewDialog);
    expect(dialog.props('previewData').theme).toMatchObject(expected);
    expect(dialog.get('.layout-template').attributes('style')).toContain('--font-size: 17px');
    expect(JSON.stringify(store.data)).toBe(original);
    expect(store.applyLayout).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});

describe('TemplateGallery actions', () => {
  it('creates directly from a builtin card without requiring a preview dialog', async () => {
    const wrapper = mountGallery();
    await wrapper.get('[data-template="modern"] .select-template').trigger('click');
    await flushPromises();
    expect(useWorkbenchStore().createResume).toHaveBeenCalledWith(expect.any(String), 'modern');
    expect(push).toHaveBeenCalledWith('/editor/new-resume');
    expect(wrapper.find('.preview').exists()).toBe(false);
  });

  it('applies a saved layout without replacing the current resume content', async () => {
    query.resumeId = 'current';
    useTemplateStore().savedRecipes = [{
      id: 'layout-1',
      name: '双栏',
      description: '只改排版',
      createdAt: 1,
      updatedAt: 1,
      recipe: builtinToRecipe('professional', templateDemoData.theme),
    }];
    const wrapper = mountGallery();
    await wrapper.get('[data-template="layout-1"] .select-template').trigger('click');
    await flushPromises();
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      expect.stringContaining('不替换已填写的内容'),
      '套用这个版式？',
      expect.objectContaining({ confirmButtonText: '套用版式' }),
    );
    expect(useResumeStore().applyLayout).toHaveBeenCalledWith(expect.objectContaining({ id: 'layout-1' }));
    expect(useResumeStore().setTemplate).not.toHaveBeenCalled();
    expect(useResumeStore().applyTemplateSnapshot).not.toHaveBeenCalled();
  });

  it('applies only the builtin layout without showing a destructive confirmation', async () => {
    query.resumeId = 'current';
    const wrapper = mountGallery();
    await wrapper.get('[data-template="professional"] .select-template').trigger('click');
    await flushPromises();
    expect(useResumeStore().setTemplate).toHaveBeenCalledWith('professional');
    expect(useResumeStore().applyTemplateSnapshot).not.toHaveBeenCalled();
    expect(ElMessageBox.confirm).not.toHaveBeenCalled();
  });

  it('does not overwrite a resume when the custom-template confirmation is canceled', async () => {
    query.resumeId = 'current';
    addCustomTemplate();
    vi.mocked(ElMessageBox.confirm).mockRejectedValueOnce('cancel');
    const wrapper = mountGallery();
    await wrapper.get('[data-template="custom-template"] .preview-template').trigger('click');
    await wrapper.get('.apply-template').trigger('click');
    await flushPromises();
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(expect.stringContaining('替换当前简历的内容'), '替换当前简历内容？', expect.objectContaining({ confirmButtonText: '确认替换' }));
    expect(useResumeStore().applyTemplateSnapshot).not.toHaveBeenCalled();
    expect(ElMessage.error).not.toHaveBeenCalled();
    expect(wrapper.find('.preview').exists()).toBe(true);
  });

  it('applies custom content only after explicit confirmation', async () => {
    query.resumeId = 'current';
    addCustomTemplate();
    const wrapper = mountGallery();
    await wrapper.get('[data-template="custom-template"] .preview-template').trigger('click');
    await wrapper.get('.apply-template').trigger('click');
    await flushPromises();
    expect(useResumeStore().applyTemplateSnapshot).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/editor/current');
  });

  it.each(['unmount', 'resume-change'])('ignores an old replacement confirmation after %s', async (change) => {
    query.resumeId = 'current';
    addCustomTemplate();
    let confirm!: () => void;
    vi.mocked(ElMessageBox.confirm).mockImplementationOnce(() => new Promise(resolve => { confirm = () => resolve('confirm' as never); }));
    const wrapper = mountGallery();
    await wrapper.get('[data-template="custom-template"] .select-template').trigger('click');
    await flushPromises();
    expect(ElMessageBox.confirm).toHaveBeenCalledTimes(1);
    if (change === 'unmount') wrapper.unmount();
    else useResumeStore().data.id = 'other-resume';
    confirm();
    await flushPromises();
    expect(useResumeStore().applyTemplateSnapshot).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    if (change !== 'unmount') wrapper.unmount();
  });

  it('blocks history navigation only until the replacement is confirmed or canceled', async () => {
    query.resumeId = 'current';
    addCustomTemplate();
    vi.spyOn(ElMessage, 'info').mockImplementation(() => ({ close: vi.fn() } as never));
    let cancel!: () => void;
    vi.mocked(ElMessageBox.confirm).mockImplementationOnce(() => new Promise((_, reject) => { cancel = () => reject('cancel'); }));
    const wrapper = mountGallery();
    await wrapper.get('[data-template="custom-template"] .select-template').trigger('click');
    await flushPromises();
    expect(routeGuards.leave?.()).toBe(false);
    expect(routeGuards.update?.()).toBe(false);
    cancel();
    await flushPromises();
    expect(routeGuards.leave?.()).toBe(true);
    expect(routeGuards.update?.()).toBe(true);
    expect(useResumeStore().applyTemplateSnapshot).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('prevents duplicate creation while a template is being used', async () => {
    let finish!: (value: string) => void;
    vi.mocked(useWorkbenchStore().createResume).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    const wrapper = mountGallery();
    await wrapper.get('[data-template="modern"] .select-template').trigger('click');
    await wrapper.get('[data-template="professional"] .select-template').trigger('click');
    expect(useWorkbenchStore().createResume).toHaveBeenCalledTimes(1);
    finish('new-resume');
    await flushPromises();
  });
});
