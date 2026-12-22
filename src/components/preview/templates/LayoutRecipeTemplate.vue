<template>
  <div class="layout-template" :class="`is-${recipe.paper}`" :style="sheetStyle">
    <header class="sheet-header" :class="headerClass" @click="activate('basic')">
      <img v-if="avatarFirst" :src="data.basic.avatar" alt="" class="avatar" :style="avatarStyle" />
      <div class="identity">
        <h1>{{ data.basic.name || '您的姓名' }}</h1>
        <p v-if="data.basic.title" class="headline">{{ data.basic.title }}</p>
        <LayoutContacts v-if="contactsInHeader && hasContacts" :data="data" :centered="recipe.header.align === 'center'" />
      </div>
      <img v-if="avatarLast" :src="data.basic.avatar" alt="" class="avatar" :style="avatarStyle" />
    </header>

    <div class="sheet-body" :class="`is-${recipe.structure}`">
      <aside v-if="recipe.structure !== 'single'" class="sidebar" data-region="sidebar" :style="{ flexBasis: `${recipe.sidebarWidth}%` }">
        <section v-if="summaryInSidebar && data.basic.summary" class="summary" data-section="summary" @click="activate('basic')">
          <h2>个人简介</h2>
          <div class="rich-text" v-html="data.basic.summary" />
        </section>
        <section v-if="!contactsInHeader && hasContacts" class="summary" data-section="contacts" @click="activate('basic')">
          <h2>联系方式</h2>
          <LayoutContacts :data="data" stacked />
        </section>
        <ResumeSectionList :model-value="sidebarIds" :item-key="sectionKey" handle=".section-title" :animation="200" @update:model-value="reorder(sidebarIds, $event)">
          <template #item="{ element }">
            <LayoutSection :id="element" :data="data" :heading="recipe.heading" @activate="activate" />
          </template>
        </ResumeSectionList>
      </aside>

      <div class="main" data-region="main">
        <section v-if="summaryInMain && data.basic.summary" class="summary" data-section="summary" @click="activate('basic')">
          <slot name="summary-heading" />
          <div class="rich-text" v-html="data.basic.summary" />
        </section>
        <ResumeSectionList :model-value="mainIds" :item-key="sectionKey" handle=".section-title" :animation="200" @update:model-value="reorder(mainIds, $event)">
          <template #item="{ element }">
            <LayoutSection :id="element" :data="data" :heading="recipe.heading" @activate="activate" />
          </template>
        </ResumeSectionList>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue';
import ResumeSectionList from '@/components/preview/ResumeSectionList.vue';
import type { LayoutRecipe, LayoutSeedId } from '@/types/layout-template';
import type { ResumeData } from '@/types/resume';
import LayoutContacts from './LayoutContacts.vue';
import { resumePreviewInteractiveKey } from '../previewInteractivity';
import { useResumeTemplate } from '@/composables/useResumeTemplate';
import { orderedSectionIds } from '@/resume/sections';
import { avatarBorderRadius } from '@/utils/avatarShape';
import { getResumeSmartFields } from '@/utils/resumeSmartFields';
import { builtinToRecipe, readLayoutRecipe, reorderColumn, splitSections } from '@/utils/layout-template';
import { useResumeStore } from '@/stores/resume';
import { createDefaultTheme } from '@/utils/resumeData';
import LayoutSection from './LayoutSection.vue';

const props = defineProps<{ data: ResumeData; presetId?: LayoutSeedId }>();
const resumeStore = useResumeStore();
const interactive = inject(resumePreviewInteractiveKey, false);
const { hasSectionContent } = useResumeTemplate(props);

const recipe = computed<LayoutRecipe>(() => readLayoutRecipe(props.data.layout)
  ?? builtinToRecipe(props.presetId ?? 'modern', props.data.theme ?? createDefaultTheme()));
// 列表中的每个 id 都要对应一个真实的拖拽节点。旧简历遗漏的可见章节按导出顺序补齐。
const columns = computed(() => splitSections(
  recipe.value, orderedSectionIds(props.data).filter(hasSectionContent), props.data.hiddenSections,
));
const mainIds = computed(() => columns.value.main);
const sidebarIds = computed(() => columns.value.sidebar);
const single = computed(() => recipe.value.structure === 'single');
const summaryInSidebar = computed(() => !single.value && recipe.value.summaryPlacement === 'sidebar');
const summaryInMain = computed(() => recipe.value.summaryPlacement === 'main' || (single.value && recipe.value.summaryPlacement === 'sidebar'));
const contactsInHeader = computed(() => single.value || recipe.value.contactsPlacement === 'header');
const avatarFirst = computed(() => !!props.data.basic.avatar && recipe.value.header.avatar === 'start');
const avatarLast = computed(() => !!props.data.basic.avatar && recipe.value.header.avatar === 'end');
const hasContacts = computed(() => {
  const basic = props.data.basic;
  if (basic.email || basic.phone || basic.location || basic.website || basic.customContacts?.some(item => item.label || item.value)) return true;
  const smart = getResumeSmartFields(props.data);
  return smart.age !== null || Boolean(smart.workExperience);
});

const sheetStyle = computed(() => {
  const theme = props.data.theme;
  const tokens = recipe.value.tokens;
  const dark = recipe.value.paper === 'dark';
  return {
    '--accent': theme?.color || tokens.accent,
    '--ink': tokens.ink,
    '--muted': tokens.muted,
    '--sheet': dark ? '#18232d' : '#ffffff',
    '--font-size': `${theme?.fontSize || tokens.fontSize}px`,
    '--line-height': theme?.lineHeight || tokens.lineHeight,
    '--margin-top': `${theme?.moduleMargins?.top ?? tokens.moduleMargins.top}px`,
    '--margin-bottom': `${theme?.moduleMargins?.bottom ?? tokens.moduleMargins.bottom}px`,
    '--margin-left': `${theme?.moduleMargins?.left ?? tokens.moduleMargins.left}px`,
    '--margin-right': `${theme?.moduleMargins?.right ?? tokens.moduleMargins.right}px`,
    '--spacing': `${theme?.moduleMargins?.bottom ?? tokens.moduleMargins.bottom}px`,
    '--section-gap': `${theme?.moduleMargins?.bottom ?? tokens.moduleMargins.bottom}px`,
    '--page-margin': `${theme?.pageMargins ?? tokens.pageMargins}px`,
    padding: 'var(--page-margin)',
    fontFamily: theme?.fontFamily || tokens.fontFamily,
    fontSize: 'var(--font-size)',
    lineHeight: 'var(--line-height)',
    color: 'var(--ink)',
    background: 'var(--sheet)',
  };
});
const headerClass = computed(() => [
  `is-${recipe.value.header.variant}`,
  `align-${recipe.value.header.align}`,
  { 'has-fill': recipe.value.header.fill === 'accent' },
]);
const avatarStyle = computed(() => ({ borderRadius: avatarBorderRadius(props.data.basic.avatarShape) }));

const sectionKey = (id: string) => id;

function activate(id: string) {
  if (interactive) resumeStore.setActiveSection(id);
}
function reorder(column: string[], next: string[]) {
  const order = [...new Set([...props.data.sectionOrder, ...column])];
  resumeStore.updateSectionOrder(reorderColumn(order, column, next));
}
</script>

<style scoped>
.layout-template { min-height: 100%; overflow-wrap: anywhere; }
.sheet-header, .identity { display: flex; align-items: center; gap: 8px 14px; }
.sheet-header { align-items: flex-start; margin-bottom: calc(var(--section-gap) * 0.8); }
.sheet-header.is-stacked { flex-direction: column; }
.sheet-header.align-center, .sheet-header.align-center .identity { align-items: center; text-align: center; }
.sheet-header.has-fill { margin: calc(var(--page-margin) * -1) calc(var(--page-margin) * -1) var(--section-gap); padding: var(--page-margin); background: var(--accent); color: #fff; }
.identity { min-width: 0; flex: 1; flex-direction: column; align-items: flex-start; gap: 4px; }
.identity h1 { max-width: 100%; margin: 0; font-weight: 650; font-size: 1.8em; line-height: 1.15; }
.headline { max-width: 100%; margin: 0; color: var(--accent); }
.has-fill .headline, .has-fill :deep(.contacts) { color: inherit; }
.avatar { flex: none; width: 76px; height: 76px; object-fit: cover; box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 24%, var(--sheet)); }
.sheet-body { display: flex; align-items: flex-start; gap: 22px; }
.sheet-body.is-sidebar-right { flex-direction: row-reverse; }
.sheet-body.is-single { display: block; }
.sidebar, .main { min-width: 0; }
.main { flex: 1; }
.summary { margin: var(--margin-top) var(--margin-right) var(--margin-bottom) var(--margin-left); }
.summary h2, :deep(.section-title) { margin: 0 0 0.45em; color: var(--ink); font-size: 1.05em; font-weight: 650; line-height: 1.3; }
:deep(.heading-underline), .summary h2 { border-bottom: 1.5px solid var(--accent); padding-bottom: 0.2em; }
:deep(.heading-accent) { color: var(--accent); border-bottom: 0; }
:deep(.heading-plain) { border-bottom: 0; }
:deep(.layout-section) { margin: var(--margin-top) var(--margin-right) var(--margin-bottom) var(--margin-left); }
:deep(.entry) { display: flex; justify-content: space-between; gap: 12px; }
:deep(.entry p), :deep(.rich-text) { margin: 0.2em 0 0; }
:deep(.entry > div) { min-width: 0; }
:deep(.when) { flex: 0 0 auto; max-width: 48%; color: var(--muted); text-align: right; }
.sidebar :deep(.entry) { flex-direction: column; gap: 0; }
.sidebar :deep(.when) { max-width: 100%; text-align: left; }
:deep(.rich-text) { line-height: inherit; }
</style>
