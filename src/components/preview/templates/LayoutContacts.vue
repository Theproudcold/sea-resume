<template>
  <div class="contacts" :class="{ 'contacts--stack': stacked, 'contacts--center': centered }">
    <div v-for="contact in contacts" :key="contact.key" class="contact">
      <ContactIcon v-if="data.theme?.displayIcons !== false" :type="contact.type" :icon="contact.icon" />
      <a v-if="contact.href" :href="contact.href" target="_blank" rel="noopener noreferrer" @click.stop>{{ contact.text }}</a>
      <span v-else>{{ contact.text }}</span>
    </div>
    <ResumeSmartFields :data="data" :inline="!stacked" :align="centered ? 'center' : 'start'" :separator="stacked ? 'none' : 'dot'" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ResumeData } from '@/types/resume';
import ContactIcon from '@/components/common/ContactIcon.vue';
import ResumeSmartFields from '@/components/preview/ResumeSmartFields.vue';
import { sanitizeMarkdownUrl } from '@/utils/markdown/markdownSafety';

const props = defineProps<{ data: ResumeData; stacked?: boolean; centered?: boolean }>();

// 页眉和窄侧栏使用同一组字段，网址允许折行，图标覆盖设置随简历保留。
const contacts = computed(() => {
  const basic = props.data.basic;
  const fields = (['email', 'phone', 'location', 'website'] as const).flatMap((type) => {
    const text = basic[type];
    if (!text) return [];
    const href = type === 'email' ? `mailto:${text}` : type === 'website' ? sanitizeMarkdownUrl(text) : null;
    return [{ key: type, type, icon: basic.iconOverrides?.[type], text, href }];
  });
  const custom = (basic.customContacts ?? []).filter((item) => item.label || item.value).map((item) => ({
    key: `custom-${item.id}`, type: 'custom' as const, icon: item.icon,
    text: [item.label, item.value].filter(Boolean).join('：'), href: null,
  }));
  return [...fields, ...custom];
});
</script>

<style scoped>
.contacts { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35em 1.1em; max-width: 100%; color: var(--muted); font-size: 0.92em; }
.contacts--stack { flex-direction: column; align-items: flex-start; gap: 0.6em; }
.contacts--center { justify-content: center; }
.contact { display: inline-flex; align-items: center; gap: 0.35em; min-width: 0; max-width: 100%; }
.contact > a, .contact > span { min-width: 0; overflow-wrap: anywhere; color: inherit; }
.contact > a:hover { text-decoration: underline; }
</style>
