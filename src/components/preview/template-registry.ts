import { defineAsyncComponent, h, type Component } from 'vue';
import type { ResumeData } from '@/types/resume';
import type { LayoutSeedId } from '@/types/layout-template';
import { effectiveLayout, isLayoutSeedId } from '@/utils/layout-template';
import LayoutRecipeTemplate from './templates/LayoutRecipeTemplate.vue';

// 五种排版只下载一次共享视图。固定入口 id，避免缩略图示例上的 templateId 覆盖所选模板。
const PresetTemplate = defineAsyncComponent(() => import('./templates/PresetTemplate.vue'));
function presetView(presetId: LayoutSeedId) {
  return (props: { data: ResumeData }) => h(PresetTemplate, { data: props.data, presetId });
}

export const templateRegistry: Record<LayoutSeedId, Component<{ data: ResumeData }>> = {
  modern: defineAsyncComponent(() => import('./templates/ModernTemplate.vue')),
  professional: defineAsyncComponent(() => import('./templates/ProfessionalTemplate.vue')),
  creative: defineAsyncComponent(() => import('./templates/CreativeTemplate.vue')),
  minimal: defineAsyncComponent(() => import('./templates/MinimalTemplate.vue')),
  tech: defineAsyncComponent(() => import('./templates/TechTemplate.vue')),
  'ai-agent': defineAsyncComponent(() => import('./templates/AiAgentTemplate.vue')),
  classic: defineAsyncComponent(() => import('./templates/ClassicTemplate.vue')),
  editorial: defineAsyncComponent(() => import('./templates/EditorialTemplate.vue')),
  engineer: defineAsyncComponent(() => import('./templates/EngineerTemplate.vue')),
  executive: defineAsyncComponent(() => import('./templates/ExecutiveTemplate.vue')),
  campus: defineAsyncComponent(() => import('./templates/CampusTemplate.vue')),
  compact: presetView('compact'),
  ledger: presetView('ledger'),
  chronicle: presetView('chronicle'),
  specialist: presetView('specialist'),
  portfolio: presetView('portfolio'),
};

export function getTemplateComponent(templateId: string) {
  return isLayoutSeedId(templateId) ? templateRegistry[templateId] : null;
}

/** 有合法自定义版式时，预览不再看 templateId 指向的内置组件。 */
export function resolveTemplateView(data: Pick<ResumeData, 'templateId' | 'layout'>): Component {
  if (effectiveLayout(data)) return LayoutRecipeTemplate;
  return getTemplateComponent(data.templateId) ?? templateRegistry.modern;
}
