import type { Component, InjectionKey } from 'vue';

/**
 * 标记当前预览容器是否启用区块拖拽排序。
 * 仅主编辑预览面板（PreviewPanel）提供 `true`；工作台封面、模板库缩略图与全屏预览均保持只读，
 * 避免无谓下载并实例化 vuedraggable / SortableJS。
 */
export const resumePreviewInteractiveKey: InjectionKey<boolean> = Symbol('resume-preview-interactive');

let draggablePromise: Promise<Component> | null = null;

/** 按需加载并缓存 vuedraggable 组件定义（模块级单例复用）。 */
export function loadDraggableComponent(): Promise<Component> {
  if (!draggablePromise) {
    draggablePromise = import('vuedraggable').then(
      (module) => (module as { default?: Component }).default ?? (module as unknown as Component),
    ).catch((error) => {
      draggablePromise = null;
      throw error;
    });
  }
  return draggablePromise;
}
