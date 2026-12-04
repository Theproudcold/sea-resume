<script lang="ts">
import {
  computed,
  defineComponent,
  Fragment,
  h,
  inject,
  onBeforeUnmount,
  shallowRef,
  watch,
  type Component,
  type PropType,
} from 'vue';
import { loadDraggableComponent, resumePreviewInteractiveKey } from './previewInteractivity';

/**
 * 简历区块列表容器：只读场景下（工作台封面、模板库、全屏预览）零开销渲染静态列表，
 * 仅在主预览面板注入交互标记后才异步加载 vuedraggable，并把 #item slot 原样透传以避免 Fragment 破坏拖拽锚点。
 */
export default defineComponent({
  name: 'ResumeSectionList',
  inheritAttrs: false,
  props: {
    modelValue: {
      type: Array as PropType<string[]>,
      required: true,
    },
    itemKey: {
      type: [String, Function] as PropType<string | ((item: string) => string | number)>,
      default: undefined,
    },
    handle: {
      type: String,
      default: undefined,
    },
    animation: {
      type: Number,
      default: undefined,
    },
    group: {
      type: [String, Object] as PropType<string | Record<string, unknown>>,
      default: undefined,
    },
    tag: {
      type: String,
      default: 'div',
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  emits: {
    'update:modelValue': (_value: string[]) => true,
  },
  setup(props, { attrs, emit, slots }) {
    const interactive = inject(resumePreviewInteractiveKey, false);
    const loadedDraggable = shallowRef<Component>();
    let disposed = false;

    onBeforeUnmount(() => {
      disposed = true;
    });

    const shouldEnableDrag = computed(() => interactive && !props.disabled);

    watch(
      shouldEnableDrag,
      (enabled) => {
        if (!enabled || loadedDraggable.value) return;
        void loadDraggableComponent()
          .then((component) => {
            if (!disposed && shouldEnableDrag.value) {
              loadedDraggable.value = component;
            }
          })
          .catch(() => {
            // 加载失败时静默保持只读静态列表渲染，不阻塞预览展示。
          });
      },
      { immediate: true },
    );

    const resolvedItemKey = computed(() => props.itemKey ?? ((item: string) => item));

    const resolveKey = (element: string, index: number): string | number => {
      const keyResolver = resolvedItemKey.value;
      if (typeof keyResolver === 'function') return keyResolver(element);
      if (typeof keyResolver === 'string' && element && typeof element === 'object') {
        return (element as Record<string, string | number>)[keyResolver] ?? index;
      }
      return element ?? index;
    };

    const onUpdate = (nextValue: string[]) => {
      emit('update:modelValue', nextValue);
    };

    return () => {
      const itemSlot = slots.item;

      if (shouldEnableDrag.value && loadedDraggable.value) {
        const draggableProps: Record<string, unknown> = {
          ...attrs,
          modelValue: props.modelValue,
          itemKey: resolvedItemKey.value,
          tag: props.tag,
          'onUpdate:modelValue': onUpdate,
        };
        if (props.handle !== undefined) draggableProps.handle = props.handle;
        if (props.animation !== undefined) draggableProps.animation = props.animation;
        if (props.group !== undefined) draggableProps.group = props.group;

        return h(
          loadedDraggable.value,
          draggableProps,
          itemSlot
            ? { item: (slotProps: { element: string; index: number }) => itemSlot(slotProps) }
            : undefined,
        );
      }

      return h(
        props.tag,
        attrs,
        props.modelValue.map((element, index) =>
          h(
            Fragment,
            { key: resolveKey(element, index) },
            itemSlot ? itemSlot({ element, index }) : [],
          ),
        ),
      );
    };
  },
});
</script>
