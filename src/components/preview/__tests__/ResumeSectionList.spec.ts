import { defineComponent, h, provide, ref } from 'vue';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import draggable from 'vuedraggable';
import ResumeSectionList from '../ResumeSectionList.vue';
import { resumePreviewInteractiveKey } from '../previewInteractivity';

enableAutoUnmount(afterEach);

describe('ResumeSectionList', () => {
  it('默认只读模式下渲染全部条目且不加载或挂载 vuedraggable', async () => {
    const wrapper = mount(ResumeSectionList, {
      props: {
        modelValue: ['experience', 'projects', 'education'],
        itemKey: (id: string) => id,
        handle: '.section-title',
        animation: 200,
        group: 'sections',
      },
      attrs: {
        class: 'section-stack',
      },
      slots: {
        item: ({ element }: { element: string }) => h('section', { class: 'section-row' }, element),
      },
    });

    await flushPromises();
    expect(wrapper.find('.section-stack').exists()).toBe(true);
    expect(wrapper.findAll('.section-row').map((node) => node.text())).toEqual([
      'experience',
      'projects',
      'education',
    ]);
    expect(wrapper.findComponent(draggable).exists()).toBe(false);
    // 非交互 DOM 上不应残留 Sortable 配置属性
    expect(wrapper.attributes('handle')).toBeUndefined();
    expect(wrapper.attributes('animation')).toBeUndefined();
    expect(wrapper.attributes('group')).toBeUndefined();
  });

  it('注入交互上下文后异步挂载 vuedraggable，保留条目节点上下文并透传排序更新', async () => {
    const order = ref(['experience', 'projects']);
    const Host = defineComponent({
      setup() {
        provide(resumePreviewInteractiveKey, true);
        return () =>
          h(
            ResumeSectionList,
            {
              modelValue: order.value,
              class: 'interactive-stack',
              itemKey: (id: string) => id,
              handle: '.section-title',
              animation: 200,
              group: 'sections',
              'onUpdate:modelValue': (next: string[]) => {
                order.value = next;
              },
            },
            {
              item: ({ element }: { element: string }) =>
                h('section', { class: 'section-row' }, element),
            },
          );
      },
    });

    const wrapper = mount(Host);
    await vi.waitFor(async () => {
      await flushPromises();
      expect(wrapper.findComponent(draggable).exists()).toBe(true);
    }, { timeout: 3000 });

    const firstRow = wrapper.find('.section-row').element as HTMLElement & {
      __draggable_context?: { element: string; index: number };
    };
    expect(firstRow.__draggable_context).toEqual({ element: 'experience', index: 0 });

    wrapper.getComponent(draggable).vm.$emit('update:modelValue', ['projects', 'experience']);
    expect(order.value).toEqual(['projects', 'experience']);
  });
});
