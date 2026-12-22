<template>
  <section class="layout-section" :data-section="id" @click.stop="emit('activate', id)">
    <h2 class="section-title" :class="`heading-${heading}`">{{ title }}</h2>

    <div v-if="id === 'experience'" class="entries">
      <article v-for="item in visibleExperiences" :key="item.id">
        <div class="entry">
          <div><strong>{{ item.company }}</strong><p v-if="item.position">{{ item.position }}</p></div>
          <span v-if="item.startDate || item.endDate" class="when">{{ formatResumeDateRange(item.startDate, item.endDate, dateFormat) }}</span>
        </div>
        <div v-if="item.description" class="rich-text" v-html="item.description" />
        <ul v-if="item.highlights?.length" class="highlights"><li v-for="(line, index) in item.highlights" :key="index">{{ line }}</li></ul>
      </article>
    </div>

    <div v-else-if="id === 'projects'" class="entries">
      <article v-for="{ item, href } in projects" :key="item.id">
        <div class="entry">
          <div><strong>{{ item.name }}</strong><p v-if="item.role">{{ item.role }}</p></div>
          <span v-if="item.startDate || item.endDate" class="when">{{ formatResumeDateRange(item.startDate, item.endDate, dateFormat) }}</span>
        </div>
        <div v-if="item.techStack?.length" class="project-stack">{{ item.techStack.join(' / ') }}</div>
        <div v-if="item.description" class="rich-text" v-html="item.description" />
        <a
          v-if="href"
          class="project-link"
          :href="href"
          target="_blank"
          rel="noopener noreferrer"
          @click.stop
        >{{ item.link }}</a>
      </article>
    </div>

    <div v-else-if="id === 'education'" class="entries">
      <article v-for="item in visibleEducation" :key="item.id">
        <div class="entry">
          <div>
            <strong>{{ item.school }}</strong>
            <p v-if="item.degree || item.major || item.gpa">{{ [item.degree, item.major, item.gpa && 'GPA ' + item.gpa].filter(Boolean).join(' · ') }}</p>
          </div>
          <span v-if="item.startDate || item.endDate" class="when">{{ formatResumeDateRange(item.startDate, item.endDate, dateFormat) }}</span>
        </div>
      </article>
    </div>

    <div v-else-if="id === 'skills'" class="entries">
      <p v-for="item in visibleSkills" :key="item.id" class="skill-group"><strong v-if="item.category">{{ item.category }}</strong><span>{{ item.items.join('、') }}</span></p>
    </div>

    <div v-else-if="customBlock" class="entries">
      <div v-if="Array.isArray(customBlock.content)">
        <article v-for="item in customItems" :key="item.id">
          <div class="entry"><div><strong>{{ item.title }}</strong><p v-if="item.subtitle">{{ item.subtitle }}</p></div><span v-if="item.date" class="when">{{ item.date }}</span></div>
          <div v-if="item.description" class="rich-text" v-html="item.description" />
        </article>
      </div>
      <div v-else class="rich-text" v-html="customBlock.content" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { HeadingStyle } from '@/types/layout-template';
import type { ResumeData } from '@/types/resume';
import { sectionDisplayTitle } from '@/resume/sections';
import { useResumeTemplate } from '@/composables/useResumeTemplate';
import { sanitizeMarkdownUrl } from '@/utils/markdown/markdownSafety';
import { formatResumeDateRange } from '@/utils/pdf/dateFormat';

const props = defineProps<{ id: string; data: ResumeData; heading: HeadingStyle }>();
const emit = defineEmits<{ activate: [id: string] }>();
const dateFormat = computed(() => props.data.theme?.dateFormat || 'YYYY.MM');
const { visibleExperiences, visibleProjects, visibleEducation, visibleSkills, getCustomItems } = useResumeTemplate(props);
const projects = computed(() => visibleProjects.value.map(item => ({
  item, href: item.link ? sanitizeMarkdownUrl(item.link) : null,
})));
const customBlock = computed(() => props.data.customBlocks.find((block) => block.id === props.id));
const customItems = computed(() => getCustomItems(props.id));
const title = computed(() => sectionDisplayTitle(props.data, props.id));
</script>

<style scoped>
.highlights { padding-left: 1.3em; list-style: disc; }
.project-stack, .project-link { font-size: 0.93em; }
.project-stack { color: var(--muted); }
.project-link { color: var(--accent); text-decoration: underline; text-underline-offset: 0.15em; }
.skill-group strong { margin-right: 0.6em; }
</style>
