<template>
  <article class="template-card" :class="{ 'is-current': current }">
    <div class="template-card__preview" aria-hidden="true" @click="!disabled && $emit('preview')">
      <TemplateThumbnail inert :template-id="template.id" :data="demoData" :fallback-text="template.name" />
    </div>
    <div class="template-card__body">
      <div class="template-card__meta">
        <div class="template-card__headline">
          <h3 class="template-card__title">{{ template.name }}</h3>
          <span class="template-card__structure">{{ STRUCTURE_LABELS[template.structure] }}</span>
        </div>
        <p class="template-card__desc">{{ template.description }}</p>
      </div>
      <div class="template-card__keywords">
        <el-tag v-if="current" size="small" type="primary" effect="light">当前模板</el-tag>
        <el-tag v-else size="small" type="primary" effect="light">{{ template.categoryLabel }}</el-tag>
        <el-tag
          v-for="keyword in displayKeywords(template)"
          :key="keyword"
          size="small"
          effect="plain"
          type="info"
        >
          {{ keyword }}
        </el-tag>
      </div>
      <div class="template-card__actions">
        <el-button v-if="template.source !== 'custom'" type="primary" :loading="loading" :disabled="disabled" @click="$emit('select')">{{ canApplyToCurrent ? (template.source === 'layout' ? '套用版式' : '使用此模板') : '用此模板新建' }}</el-button>
        <el-button :type="template.source === 'custom' ? 'primary' : 'default'" :disabled="disabled" @click="$emit('preview')">{{ template.source === 'custom' ? '预览并使用' : '预览' }}</el-button>
        <details v-if="template.source === 'custom' || template.source === 'layout'" class="template-card__manage">
          <summary>{{ template.source === 'layout' ? '管理版式' : '管理模板' }}</summary>
          <el-button v-if="template.source === 'layout'" text :disabled="disabled" @click="$emit('export')">导出</el-button>
          <el-button text :disabled="disabled" @click="$emit('rename')">重命名</el-button>
          <el-button text type="danger" :disabled="disabled" @click="$emit('remove')">删除</el-button>
        </details>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { ResumeData, TemplateMetadata } from '@/types/resume';
import { displayKeywords, STRUCTURE_LABELS } from '@/utils/template-gallery';
import TemplateThumbnail from './TemplateThumbnail.vue';

defineProps<{
  template: TemplateMetadata;
  demoData: ResumeData;
  current?: boolean;
  canApplyToCurrent?: boolean;
  loading?: boolean;
  disabled?: boolean;
}>();

defineEmits<{
  preview: [];
  select: [];
  rename: [];
  remove: [];
  export: [];
}>();
</script>

<style scoped>
.template-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  border: var(--rule-hair) solid var(--color-rule);
  border-radius: var(--radius-card);
  background: var(--color-paper-3);
  box-shadow: var(--shadow-card);
  transition: transform var(--dur-micro) var(--ease-out), box-shadow var(--dur-micro) var(--ease-out), border-color var(--dur-micro) var(--ease-out);
}

@media (hover: hover) {
  .template-card:hover {
    border-color: var(--color-rule-2);
    box-shadow: var(--shadow-float);
    transform: translateY(-2px);
  }
}

/* The sheet leads the card: a white A4 page on a tinted stage. */
.template-card__preview {
  position: relative;
  padding: var(--space-md) var(--space-lg) 0;
  border-bottom: var(--rule-hair) solid var(--color-rule);
  background: var(--color-paper-2);
  cursor: pointer;
}

.template-card__preview :deep(.thumbnail) {
  border: var(--rule-hair) solid var(--color-rule);
  border-bottom: 0;
  box-shadow: var(--shadow-card);
}

.template-card__preview:active :deep(.thumbnail) {
  border-color: var(--color-rule-2);
}

.template-card.is-current { border-color: var(--color-accent); }
.template-card__headline { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-xs); }
.template-card__structure { flex: none; color: var(--color-muted); font-size: var(--text-xs); }

.template-card__body {
  display: flex;
  min-width: 0;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--space-sm);
  padding: var(--space-md);
}

.template-card__meta {
  min-width: 0;
  overflow-wrap: anywhere;
}

.template-card__title {
  margin: 0;
  color: var(--color-ink);
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 600;
  letter-spacing: var(--tracking-display);
  line-height: 1.25;
}

.template-card__desc {
  margin: var(--space-2xs) 0 0;
  color: var(--color-muted);
  font-family: var(--font-body);
  font-size: var(--text-sm);
  line-height: var(--ui-line-height);
}

.template-card__keywords {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2xs);
}

.template-card__keywords :deep(.el-tag) {
  border-radius: var(--radius-input);
  font-family: var(--font-display);
}

.template-card__manage { width: 100%; color: var(--color-muted); font-size: var(--text-sm); }
.template-card__manage summary { padding: var(--space-xs) 0; cursor: pointer; }
.template-card__actions :deep(.el-button) { margin-left: 0; }

.template-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2xs);
  margin-top: auto;
  padding-top: var(--space-2xs);
}

@media (max-width: 768px) {
  .template-card {
    display: grid;
    grid-template-columns: minmax(90px, 32%) minmax(0, 1fr);
    align-items: stretch;
  }

  .template-card__preview {
    padding: var(--space-sm) var(--space-sm) 0;
    border-right: var(--rule-hair) solid var(--color-rule);
    border-bottom: 0;
  }

  .template-card__actions :deep(.el-button) {
    width: 100%;
  }
}
</style>
