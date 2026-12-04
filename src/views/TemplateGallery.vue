<template>
  <div class="template-gallery">
    <TemplateGalleryHeader :can-apply-to-current="canApplyToCurrent" @back="handleBack" />

    <main class="template-gallery__content">
      <div class="template-gallery__inner">
        <TemplateGalleryToolbar
          :categories="categories"
          :active-category="activeCategory"
          :search="search"
          :sort-by="sortBy"
          @update:category="activeCategory = $event"
          @update:search="search = $event"
          @update:sort="sortBy = $event"
        />
        <div class="template-gallery__import">
          <el-button @click="importLayoutFile">导入版式</el-button>
          <input ref="layoutFileInput" class="template-gallery__file" type="file" accept="application/json,.json" @change="readLayoutFile" />
        </div>

        <div v-if="displayTemplates.length" class="template-gallery__grid">
          <TemplateCard
            v-for="template in displayTemplates"
            :key="template.id"
            :template="template"
            :demo-data="cardPreviewDataMap.get(template.id) ?? FALLBACK_CARD_PREVIEW"
            :can-apply-to-current="canApplyToCurrent"
            :loading="usingTemplate && selectedTemplateId === template.id"
            :disabled="usingTemplate"
            @select="selectTemplate(template.id)"
            @preview="openPreview(template.id)"
            @rename="renameStoredTemplate(template)"
            @remove="removeStoredTemplate(template)"
            @export="exportSavedRecipe(template.id)"
          />
        </div>

        <el-empty
          v-else
          description="没有找到匹配的模板"
          class="template-gallery__empty"
        >
          <el-button @click="search = ''; activeCategory = 'all'">清除筛选</el-button>
        </el-empty>
      </div>
    </main>

    <TemplatePreviewDialog
      :visible="previewVisible"
      :template="selectedTemplate"
      :preview-data="previewData"
      :can-apply-to-current="canApplyToCurrent"
      :loading="usingTemplate"
      @update:visible="previewVisible = $event"
      @create="createResumeFromTemplate"
      @apply="applyTemplateToCurrent"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useResumeStore } from '@/stores/resume';
import { useTemplateStore } from '@/stores/template';
import { useWorkbenchStore } from '@/stores/workbench';
import { templateDemoData as demoResumeData } from '@/data/template-demo';
import TemplateCard from '@/components/template-gallery/TemplateCard.vue';
import TemplateGalleryHeader from '@/components/template-gallery/TemplateGalleryHeader.vue';
import TemplateGalleryToolbar from '@/components/template-gallery/TemplateGalleryToolbar.vue';
import TemplatePreviewDialog from '@/components/template-gallery/TemplatePreviewDialog.vue';
import type { ResumeData, TemplateMetadata } from '@/types/resume';
import { resumeFromSnapshot } from '@/utils/custom-template';
import { applyLayoutToResume, parseSavedRecipeFile, serializeSavedRecipe } from '@/utils/layout-template';
import { createDefaultResumeData } from '@/utils/resumeData';
import { buildTemplateResumeTitle, filterTemplates, sortTemplates, type TemplateSortKey } from '@/utils/template-gallery';
import { getTemplateUsageMap, markTemplateUsed } from '@/utils/template-usage';
import { describeError } from '@/utils/globalErrorReporting';

const route = useRoute();
const router = useRouter();
const resumeStore = useResumeStore();
const templateStore = useTemplateStore();
const workbenchStore = useWorkbenchStore();

const { data } = storeToRefs(resumeStore);
const { templates } = storeToRefs(templateStore);

const previewVisible = ref(false);
const layoutFileInput = ref<HTMLInputElement | null>(null);
const usingTemplate = ref(false);
let disposed = false;
let replacementConfirmationPending = false;
onBeforeUnmount(() => { disposed = true; });
function guardReplacementConfirmation() {
  if (!replacementConfirmationPending) return true;
  ElMessage.info('请先确认或取消模板替换，再离开此页面。');
  return false;
}
onBeforeRouteLeave(guardReplacementConfirmation);
onBeforeRouteUpdate(guardReplacementConfirmation);
const selectedTemplateId = ref<string>('');
const search = ref('');
const activeCategory = ref<TemplateMetadata['category'] | 'all'>('all');
const sortBy = ref<TemplateSortKey>('recommended');
const usageMap = ref<Record<string, number>>({});

const activeResumeId = computed(() =>
  typeof route.query.resumeId === 'string' ? route.query.resumeId : '',
);

const canApplyToCurrent = computed(() => Boolean(activeResumeId.value));

const FALLBACK_CARD_PREVIEW: ResumeData = { ...demoResumeData, templateId: 'modern' };

const buildCardPreviewData = (template: TemplateMetadata): ResumeData => {
  if (template.source === 'layout') {
    const layout = templateStore.findSavedRecipe(template.id);
    return layout
      ? { ...demoResumeData, templateId: `layout:${layout.id}`, layout: layout.recipe }
      : { ...demoResumeData, templateId: 'modern' };
  }
  if (template.source === 'custom') {
    const custom = templateStore.findResumeSnapshot(template.id);
    return custom ? resumeFromSnapshot(custom) : { ...demoResumeData, templateId: 'modern' };
  }
  return { ...demoResumeData, templateId: template.id, layout: undefined };
};

/** 缓存每张模板卡片的示例简历引用，避免弹窗/筛选/选中状态变化引发全部卡片重渲染。 */
const cardPreviewDataMap = computed(() => {
  const map = new Map<string, ResumeData>();
  for (const template of templates.value) {
    map.set(template.id, buildCardPreviewData(template));
  }
  return map;
});

const cardPreviewData = (template: TemplateMetadata): ResumeData =>
  cardPreviewDataMap.value.get(template.id) ?? buildCardPreviewData(template);

const previewData = computed(() => {
  const template = selectedTemplate.value;
  if (!template) return { ...demoResumeData };
  const currentReady = Boolean(activeResumeId.value) && data.value.id === activeResumeId.value;
  if (!currentReady || template.source === 'custom') return cardPreviewData(template);
  if (template.source === 'layout') {
    const layout = templateStore.findSavedRecipe(template.id);
    return layout ? { ...data.value, templateId: `layout:${layout.id}`, layout: layout.recipe } : cardPreviewData(template);
  }
  return { ...data.value, templateId: template.id, layout: undefined };
});

const selectedTemplate = computed(
  () => templates.value.find((template) => template.id === selectedTemplateId.value) || null,
);

const categories = computed(() => [
  { value: 'all' as const, label: '全部' },
  ...templates.value.map((template) => ({
    value: template.category,
    label: template.categoryLabel,
  })),
].filter((item, index, items) => items.findIndex((current) => current.value === item.value) === index));

const displayTemplates = computed(() => {
  const filteredTemplates = filterTemplates(templates.value, {
    category: activeCategory.value,
    search: search.value,
  });
  return sortTemplates(filteredTemplates, sortBy.value, usageMap.value);
});

onMounted(async () => {
  try {
    templateStore.loadTemplateLibrary();
  } catch (error) {
    ElMessage.error(describeError(error));
  }
  usageMap.value = getTemplateUsageMap();

  if (activeResumeId.value && data.value.id !== activeResumeId.value) {
    try {
      await resumeStore.loadResume(activeResumeId.value);
    } catch (error) {
      ElMessage.error('当前简历加载失败: ' + (describeError(error)));
      router.push('/');
    }
  }
});

const syncUsageMap = () => {
  usageMap.value = getTemplateUsageMap();
};

const openPreview = (templateId: string) => {
  if (usingTemplate.value) return;
  selectedTemplateId.value = templateId;
  previewVisible.value = true;
};

const closeDialogs = () => {
  previewVisible.value = false;
};

const selectTemplate = async (templateId: string) => {
  if (usingTemplate.value) return;
  selectedTemplateId.value = templateId;
  if (canApplyToCurrent.value) await applyTemplateToCurrent();
  else await createResumeFromTemplate();
};

const createResumeFromTemplate = async () => {
  if (!selectedTemplate.value || usingTemplate.value) {
    return;
  }

  usingTemplate.value = true;
  try {
    const template = selectedTemplate.value;
    const custom = template.source === 'custom' ? templateStore.findResumeSnapshot(template.id) : undefined;
    const layout = template.source === 'layout' ? templateStore.findSavedRecipe(template.id) : undefined;
    const title = buildTemplateResumeTitle(template.name, new Date());
    const newId = custom
      ? await workbenchStore.createResumeFromData(resumeFromSnapshot(custom), title, custom.baseTemplateId)
      : layout
        ? await workbenchStore.createResumeFromData(applyLayoutToResume(createDefaultResumeData(), layout), title, `layout:${layout.id}`)
        : await workbenchStore.createResume(title, template.id);
    markTemplateUsed(template.id);
    syncUsageMap();
    closeDialogs();
    ElMessage.success('已创建新简历');
    router.push(`/editor/${newId}`);
  } catch (error) {
    ElMessage.error('创建失败: ' + (describeError(error)));
  } finally {
    usingTemplate.value = false;
  }
};

const applyTemplateToCurrent = async () => {
  if (!selectedTemplate.value || !activeResumeId.value || usingTemplate.value) {
    return;
  }

  const targetResumeId = activeResumeId.value;
  const template = selectedTemplate.value;
  const isCurrentTarget = () => !disposed && activeResumeId.value === targetResumeId && data.value.id === targetResumeId;
  usingTemplate.value = true;
  try {
    if (data.value.id !== targetResumeId) {
      await resumeStore.loadResume(targetResumeId);
    }
    if (!isCurrentTarget()) return;
    const custom = template.source === 'custom' ? templateStore.findResumeSnapshot(template.id) : undefined;
    const layout = template.source === 'layout' ? templateStore.findSavedRecipe(template.id) : undefined;
    if (layout) {
      replacementConfirmationPending = true;
      try {
        await ElMessageBox.confirm(
          `「${template.name}」只更换当前简历的排版和主题，不替换已填写的内容。`,
          '套用这个版式？',
          { confirmButtonText: '套用版式', cancelButtonText: '取消', type: 'warning' },
        );
      } finally {
        replacementConfirmationPending = false;
      }
      if (!isCurrentTarget()) return;
      resumeStore.applyLayout(layout);
    } else if (custom) {
      replacementConfirmationPending = true;
      try {
        await ElMessageBox.confirm(
          `「${template.name}」包含已保存的简历内容，使用后将替换当前简历的内容、样式及岗位信息。建议选择「用此模板新建」保留原简历。`,
          '替换当前简历内容？',
          { confirmButtonText: '确认替换', cancelButtonText: '取消', type: 'warning' },
        );
      } finally {
        replacementConfirmationPending = false;
      }
      // Confirmation authorizes this resume only, never whichever one is loaded later.
      if (!isCurrentTarget()) return;
      resumeStore.applyTemplateSnapshot(resumeFromSnapshot(custom));
    } else {
      resumeStore.setTemplate(template.id);
    }
    markTemplateUsed(template.id);
    syncUsageMap();
    closeDialogs();
    ElMessage.success('模板已应用到当前简历');
    router.push(`/editor/${targetResumeId}`);
  } catch (error) {
    if (!disposed && error !== 'cancel' && error !== 'close') ElMessage.error('应用模板失败: ' + describeError(error));
  } finally {
    usingTemplate.value = false;
  }
};

const renameStoredTemplate = async (template: TemplateMetadata) => {
  if (template.source === 'layout') return renameSavedRecipe(template.id);
  return renameResumeSnapshot(template.id);
};

const removeStoredTemplate = async (template: TemplateMetadata) => {
  if (template.source === 'layout') return removeSavedRecipe(template.id);
  return removeCustomTemplate(template.id);
};

const renameResumeSnapshot = async (templateId: string) => {
  const template = templateStore.findResumeSnapshot(templateId);
  if (!template) return;
  try {
    const { value } = await ElMessageBox.prompt('给这个模板起个新名字。', '重命名模板', {
      inputValue: template.name,
      inputValidator: (input) => input.trim() ? true : '请填写模板名称',
      confirmButtonText: '保存',
      cancelButtonText: '取消',
    });
    templateStore.renameResumeSnapshot(templateId, value);
    ElMessage.success('模板已重命名');
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(describeError(error));
  }
};

const removeCustomTemplate = async (templateId: string) => {
  const template = templateStore.findResumeSnapshot(templateId);
  if (!template) return;
  try {
    await ElMessageBox.confirm(
      `删除「${template.name}」后，已经用它创建的简历不会受影响。`,
      '删除自定义模板',
      { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' },
    );
    templateStore.deleteResumeSnapshot(templateId);
    if (selectedTemplateId.value === templateId) closeDialogs();
    ElMessage.success('模板已删除');
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(describeError(error));
  }
};

const renameSavedRecipe = async (templateId: string) => {
  const template = templateStore.findSavedRecipe(templateId);
  if (!template) return;
  try {
    const { value } = await ElMessageBox.prompt('给这个版式起个新名字。', '重命名版式', {
      inputValue: template.name,
      inputValidator: (input) => input.trim() ? true : '请填写版式名称',
      confirmButtonText: '保存',
      cancelButtonText: '取消',
    });
    templateStore.renameSavedRecipe(templateId, value);
    ElMessage.success('版式已重命名');
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(describeError(error));
  }
};

const removeSavedRecipe = async (templateId: string) => {
  const template = templateStore.findSavedRecipe(templateId);
  if (!template) return;
  try {
    await ElMessageBox.confirm(
      `删除「${template.name}」后，已经套用它的简历仍按当时保存的版式显示。`,
      '删除自定义版式',
      { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' },
    );
    templateStore.deleteSavedRecipe(templateId);
    if (selectedTemplateId.value === templateId) closeDialogs();
    ElMessage.success('版式已删除');
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(describeError(error));
  }
};

const exportSavedRecipe = (templateId: string) => {
  const template = templateStore.findSavedRecipe(templateId);
  if (!template) return;
  const file = new Blob([JSON.stringify(serializeSavedRecipe(template), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${template.name}.sea-resume-layout.json`;
  link.click();
  URL.revokeObjectURL(url);
};

const importLayoutFile = () => layoutFileInput.value?.click();

const readLayoutFile = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    const parsed = parseSavedRecipeFile(JSON.parse(await file.text()) as unknown);
    templateStore.importLayout(parsed);
    ElMessage.success('版式已导入');
  } catch (error) {
    ElMessage.error(describeError(error));
  }
};

const handleBack = () => {
  if (activeResumeId.value) {
    router.push(`/editor/${activeResumeId.value}`);
    return;
  }
  router.push('/');
};
</script>

<style scoped>
.template-gallery {
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--color-paper);
}

.template-gallery__content {
  padding: var(--space-xl) var(--ui-page-gutter) var(--space-2xl);
}

.template-gallery__inner {
  display: flex;
  max-width: var(--ui-content-max-width);
  flex-direction: column;
  gap: var(--space-lg);
  margin: 0 auto;
}

.template-gallery__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-lg);
}

.template-gallery__import { display: flex; justify-content: flex-end; }
.template-gallery__file { display: none; }

.template-gallery__empty {
  padding: var(--space-2xl) 0;
  border: var(--rule-hair) solid var(--color-rule);
  border-radius: var(--radius-card);
  background: var(--color-paper-3);
}

@media (max-width: 1024px) {
  .template-gallery__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .template-gallery__content {
    padding: var(--space-lg) var(--ui-page-gutter) var(--space-xl);
  }

  .template-gallery__grid {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-md);
  }
}
</style>
