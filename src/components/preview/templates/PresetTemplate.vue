<template>
  <LayoutRecipeTemplate
    :data="data"
    :preset-id="presetId"
    class="preset-template"
    :class="`${presetId}-template`"
    data-resume-paper="fixed"
  >
    <template v-if="presetId === 'ledger'" #summary-heading>
      <h2 class="index-heading">个人简介</h2>
    </template>
  </LayoutRecipeTemplate>
</template>

<script setup lang="ts">
import type { LayoutSeedId } from '@/types/layout-template';
import type { ResumeData } from '@/types/resume';
import LayoutRecipeTemplate from './LayoutRecipeTemplate.vue';

// 只为内置模板增加排印细节。另存为版式后由通用组件按用户编辑后的配方渲染。
defineProps<{ data: ResumeData; presetId: LayoutSeedId }>();
</script>

<style scoped>
.preset-template {
  --hairline: #d9dfe7;
  --side-paper: #f1f5f8;
  --banner-ink: #162433;
  box-sizing: border-box;
  min-height: var(--a4-height);
  font-variant-numeric: tabular-nums;
}

.preset-template :deep(.sheet-header) { align-items: center; gap: 1.25em; }
.preset-template :deep(.identity h1) { font-size: 2.1em; font-weight: 700; }
.preset-template :deep(.headline) { font-size: 1.08em; font-weight: 600; }
.preset-template :deep(.section-title) { font-size: 1.12em; font-weight: 700; }
.preset-template :deep(.entry) { align-items: baseline; }
.preset-template :deep(.entry strong) { font-size: 1.03em; }
.preset-template :deep(.entry p) { margin: 0; color: var(--muted); }
.preset-template :deep(.when) { font-size: 0.92em; }
.preset-template :deep(article + article) { margin-top: 0.9em; }
.preset-template :deep(.rich-text p:last-child) { margin-bottom: 0; }
.preset-template :deep(.skill-group + .skill-group) { margin-top: 0.35em; }
.preset-template :deep(.sidebar .skill-group strong) { display: block; }
.preset-template :deep(.sidebar .skill-group + .skill-group) { margin-top: 0.85em; }
.preset-template :deep(.sidebar .skill-group span) { color: var(--ink); font-size: 0.96em; }

/* 紧凑速读保留用户的字号和行距，通过并排组织信息、减少条目间空白来节省纸面。 */
.compact-template :deep(.identity) { flex-direction: row; align-items: baseline; flex-wrap: wrap; gap: 0.25em 1em; }
.compact-template :deep(.identity h1) { font-size: 1.75em; }
.compact-template :deep(.contacts) { flex-basis: 100%; }
.compact-template :deep(.avatar) { width: 4em; height: 4em; }
.compact-template :deep(.sheet-header) { margin-bottom: calc(var(--spacing) * 0.5); }
.compact-template :deep(.section-title) {
  display: flex;
  align-items: center;
  gap: 0.7em;
  margin-bottom: 0.28em;
  color: var(--accent);
  font-size: 1.03em;
}
.compact-template :deep(.section-title::after) { content: ''; flex: 1; border-top: 1px solid var(--hairline); }
.compact-template :deep(.entry p) { display: inline; margin-left: 0.75em; }
.compact-template :deep(.rich-text) { margin-top: 0; }
.compact-template :deep(article + article) { margin-top: 0.45em; }
.compact-template :deep(.skill-group + .skill-group) { margin-top: 0; }

/* 咨询提纲的左边只放章节名，正文依旧按 sectionOrder 逐节阅读。 */
.ledger-template :deep(.sheet-header) { border-top: 4px solid var(--ink); padding-top: 1.25em; }
.ledger-template :deep(.avatar) { width: 6em; height: 6em; box-shadow: none; }
.ledger-template :deep(.summary),
.ledger-template :deep(.layout-section) {
  display: grid;
  grid-template-columns: minmax(0, 17%) minmax(0, 1fr);
  gap: 1.2em;
  align-items: start;
  padding-top: 0.8em;
  border-top: 1px solid var(--hairline);
}
.ledger-template :deep(.section-title),
.ledger-template .index-heading {
  margin: 0;
  padding: 0;
  border: 0;
  font-size: 1em;
  font-weight: 700;
  line-height: inherit;
  color: var(--accent);
}
.ledger-template :deep(.summary .rich-text) { margin-top: 0; }
.ledger-template :deep(.entry p) { display: inline; margin-left: 0.7em; }

/* 编年履历中日期独占左侧轨道；条目没有日期时，正文仍与其余条目对齐。 */
.chronicle-template { --date-width: 10.5em; }
.chronicle-template :deep(.sheet-header) { gap: 0.55em; }
.chronicle-template :deep(.identity) { width: 100%; }
.chronicle-template :deep(.avatar) { width: 4.6em; height: 4.6em; }
.chronicle-template :deep(.section-title) {
  margin-bottom: 0.75em;
  border-bottom: 1px solid var(--hairline);
  padding-bottom: 0.55em;
  color: var(--accent);
}
.chronicle-template :deep(article) { padding-left: var(--date-width); }
.chronicle-template :deep(.entry) {
  display: grid;
  grid-template-columns: var(--date-width) minmax(0, 1fr);
  gap: 0;
  margin-left: calc(-1 * var(--date-width));
}
.chronicle-template :deep(.entry > div) { grid-column: 2; grid-row: 1; }
.chronicle-template :deep(.when) {
  grid-column: 1;
  grid-row: 1;
  max-width: 100%;
  padding-right: 1em;
  text-align: left;
  font-weight: 600;
  color: var(--accent);
}
.chronicle-template :deep(.skill-group) { display: grid; grid-template-columns: var(--date-width) minmax(0, 1fr); }
.chronicle-template :deep(.skill-group span) { grid-column: 2; }

/* 技能专长以淡底左栏收纳资历，长篇的项目和工作经历占主栏。 */
.specialist-template :deep(.sheet-header) { border-left: 0.38em solid var(--accent); padding-left: 1.2em; }
.specialist-template :deep(.sheet-body) { gap: 1.6em; }
.specialist-template :deep(.sidebar) {
  box-sizing: border-box;
  padding: 1.1em 1em 0;
  background: var(--side-paper);
  border-top: 3px solid var(--accent);
}
.specialist-template :deep(.sidebar .entry) { align-items: stretch; }
.specialist-template :deep(.main .section-title) { display: flex; align-items: center; gap: 0.6em; }
.specialist-template :deep(.main .section-title::after) { content: ''; flex: 1; border-top: 1px solid var(--hairline); }
.specialist-template :deep(.project-stack) { color: var(--accent); font-weight: 500; }

/* 作品精选使用印刷深色页眉；主题色只用于标记和链接，浅色主题也能读清姓名。 */
.portfolio-template :deep(.sheet-header.has-fill) {
  background: var(--banner-ink);
  border-bottom: 0.44em solid var(--accent);
  padding: max(var(--page-margin), 1.25em);
}
.portfolio-template :deep(.identity h1) { font-size: 2.55em; }
.portfolio-template :deep(.headline) { font-weight: 400; }
.portfolio-template :deep(.avatar) { width: 6.4em; height: 6.4em; box-shadow: none; }
.portfolio-template :deep(.sidebar) { border-left: 1px solid var(--hairline); padding-left: 1.3em; }
.portfolio-template :deep(.sidebar h2),
.portfolio-template :deep(.section-title) {
  padding: 0;
  border: 0;
  font-weight: 700;
  font-size: 1.15em;
  color: var(--ink);
}
.portfolio-template :deep(.main .section-title::before) {
  content: '';
  display: inline-block;
  width: 1.1em;
  margin-right: 0.55em;
  vertical-align: 0.28em;
  border-top: 0.22em solid var(--accent);
}
.portfolio-template :deep(.project-link) { display: inline-block; max-width: 100%; margin-top: 0.32em; font-weight: 600; }
.portfolio-template :deep([data-section="projects"] article + article) { border-top: 1px solid var(--hairline); padding-top: 0.8em; }
</style>
