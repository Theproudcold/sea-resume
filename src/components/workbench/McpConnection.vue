<template>
  <el-button :text="!link" :link="link" @click="openDialog">外部 AI<span v-if="statusSuffix">{{ statusSuffix }}</span></el-button>
  <McpConnectionDialog v-if="dialogMounted || open" v-model="open" />
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import { useMcpState } from '@/services/ai/useMcpBridge';

defineProps<{ link?: boolean }>();

const McpConnectionDialog = defineAsyncComponent(() => import('./McpConnectionDialog.vue'));
const { linkState, dialogRequests } = useMcpState();

const open = ref(false);
const dialogMounted = ref(false);

function openDialog() {
  dialogMounted.value = true;
  open.value = true;
}

watch(dialogRequests, openDialog);

const statusSuffix = computed(() => {
  if (linkState.value === 'connected') return ' · 已连接';
  if (linkState.value === 'waiting') return ' · 等待';
  if (linkState.value === 'rejected') return ' · 来源受限';
  if (linkState.value === 'reconnecting') return ' · 重试';
  return '';
});
</script>
