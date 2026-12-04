import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h, type PropType } from 'vue';
import { ElIcon } from 'element-plus';
import type { ResumeData } from '@/types/resume';
import { useResumeStore } from '@/stores/resume';
import ResumeSectionList from '@/components/preview/ResumeSectionList.vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseResumeMarkdown } from '@/utils/markdown/parseResumeMarkdown';
import { resumeToMarkdown } from '@/utils/markdown/exportResumeMarkdown';
import { templateRegistry } from '../template-registry';

// Exercise the producer → consumer boundary, not six hand-crafted template fixtures.
// Keep draggable real: stubbing it to `true` discards its item slot and hides field loss.
const markdown = `# 契约测试用户 | 工程师
- **QQ**：123456789

## 工作经历
### 测试公司 | 开发工程师 | 2022.01 — 至今
负责可检索的业务正文。
- 独立成果标记：交付自动化工具

## 项目经历
### 测试项目 | 负责人 | 2024.01 — 至今
负责项目正文契约。
- 项目成果标记：保留列表正文

## 教育背景
### 测试大学 | 学士 | 软件工程 | 2018.09 — 2022.06
GPA：3.8/4.0
`;
const body = '负责可检索的业务正文。';
const highlight = '独立成果标记：交付自动化工具';

function fixture() {
  const result = parseResumeMarkdown(markdown, 'contract.md');
  expect(result.resume.experiences[0]?.highlights).toEqual([highlight]);
  expect(result.resume.education[0]?.gpa).toBe('3.8/4.0');
  expect(result.resume.basic.customContacts).toEqual([
    expect.objectContaining({ label: 'QQ', value: '123456789' }),
  ]);
  return result.resume;
}

enableAutoUnmount(afterEach);
afterEach(() => vi.restoreAllMocks());
beforeEach(() => setActivePinia(createPinia()));

describe.each(Object.entries(templateRegistry))('Markdown → %s template contract', (id, component) => {
  async function render() {
    const data = fixture();
    data.templateId = id;
    // VTU cannot safely setProps/unmount an async component mounted as the root.
    // A synchronous host preserves the real async registry/child and owns the props.
    const Host = defineComponent({
      props: { data: { type: Object as PropType<ResumeData>, required: true } },
      setup: (props) => () => h(component, { data: props.data }),
    });
    const wrapper = mount(Host, { props: { data }, global: { components: { ElIcon } } });
    await vi.waitFor(async () => {
      await flushPromises();
      expect(wrapper.text()).toContain('契约测试用户');
    }, { timeout: 3000 });
    return { wrapper, data };
  }

  it('renders imported body, highlights and numeric contacts exactly once', async () => {
    const { wrapper } = await render();
    for (const value of [body, highlight, '123456789', '负责项目正文契约。', '项目成果标记：保留列表正文']) {
      expect(wrapper.text().split(value).length - 1, `${id}: ${value}`).toBe(1);
    }
    // GPA rendering is guaranteed for ai-agent and all newly added templates.
    if (['ai-agent', 'classic', 'editorial', 'engineer', 'executive', 'campus'].includes(id)) {
      expect(wrapper.text()).toContain('3.8/4.0');
    }
  });

  it.each(['entry', 'section'] as const)('omits hidden non-empty %s content in preview and Markdown', async (kind) => {
    const { wrapper, data } = await render();
    expect(wrapper.text()).toContain(highlight); // Positive control: the consumer really rendered it.
    const hidden = structuredClone(data);
    if (kind === 'entry') hidden.experiences[0]!.visible = false;
    else hidden.hiddenSections = ['experience'];
    await wrapper.setProps({ data: hidden });
    await flushPromises();
    for (const output of [wrapper.text(), resumeToMarkdown(hidden)]) {
      expect(output).not.toContain(body);
      expect(output).not.toContain(highlight);
      expect(output).toContain('123456789');
      expect(output).toContain('测试大学');
    }
    await wrapper.setProps({ data });
    expect(wrapper.text()).toContain(body);
    expect(wrapper.text()).toContain(highlight);
  });

  if (id === 'professional' || id === 'editorial') {
    it('preserves hidden section IDs when reordering the visible main column', async () => {
      const { wrapper, data } = await render();
      await wrapper.setProps({ data: { ...data, hiddenSections: ['experience'] } });
      const updateOrder = vi.spyOn(useResumeStore(), 'updateSectionOrder');
      wrapper.getComponent(ResumeSectionList).vm.$emit('update:modelValue', ['projects']);
      const calledWith = updateOrder.mock.calls[0]?.[0];
      expect(calledWith).toEqual(expect.arrayContaining(['projects', 'experience', 'education', 'skills']));
      expect(calledWith).toHaveLength(4);
    });
  }
});
