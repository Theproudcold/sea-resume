import { ref } from 'vue';
import { useRouter, type Router } from 'vue-router';
import type { RelayLinkState } from './externalAiBridge';
import type { ResumeCatalog } from './resumeLibrary';
import type { InterviewSession, InterviewSettings } from '@/types/interview';
import type { ResumeData } from '@/types/resume';

const linkState = ref<RelayLinkState | ''>('');
const started = ref(false);
const connecting = ref(false);
const errorMessage = ref('');
const dialogRequests = ref(0);
let stopBridge: (() => void) | undefined;
let controller: AbortController | undefined;
let clearExternalTasksFn: (() => void) | undefined;

/** 无路由依赖的只读状态钩子，供设置中心与 AI 面板订阅外部 MCP 状态。 */
export function useMcpState() {
  return {
    linkState,
    started,
    connecting,
    errorMessage,
    dialogRequests,
    requestOpenMcpDialog() { dialogRequests.value += 1; },
  };
}

/** 仅在用户主动发起外部 MCP 连接时按需加载桥接、任务队列、PDF 导出与存储依赖，避免进入工作台首屏包。 */
async function loadBridgeRuntime(router: Router) {
  const [
    { metaFromResume, storageManager },
    { useInterviewStore },
    { useResumeStore },
    { useWorkbenchStore },
    { aiWorkspaceRepository },
    { getAiSessionApiKey, loadAiModelSettings, toAiProviderConfig },
    { startExternalAiBridge },
    { clearExternalTasks },
    { assertNoActiveInterview, createResumeLibrary },
    { createResumePdfBlob, downloadPdfBlob },
  ] = await Promise.all([
    import('@/services/storage/StorageManager'),
    import('@/stores/interview'),
    import('@/stores/resume'),
    import('@/stores/workbench'),
    import('./AiWorkspaceRepository'),
    import('./AiSettings'),
    import('./externalAiBridge'),
    import('./externalTaskQueue'),
    import('./resumeLibrary'),
    import('@/utils/export-pdf'),
  ]);

  clearExternalTasksFn = clearExternalTasks;

  const catalog: ResumeCatalog = {
    list: () => storageManager.list(),
    read: (id) => storageManager.read(id),
    async save(resume) {
      const editor = useResumeStore();
      if (editor.data.id === resume.id && editor.discardedId !== resume.id) {
        await editor.importData(resume);
        useWorkbenchStore().upsertMeta(metaFromResume(editor.exportData()));
        return;
      }
      await storageManager.saveResume(resume);
      useWorkbenchStore().upsertMeta(metaFromResume(resume));
    },
    async remove(id) {
      await storageManager.delete(id);
      useWorkbenchStore().removeMeta(id);
    },
    async open(id) {
      const editor = useResumeStore();
      if (editor.data.id && editor.data.id !== id && editor.discardedId !== editor.data.id) {
        await editor.flushSave().catch(() => undefined);
      }
      await router.push(`/editor/${id}`);
    },
    async discardOpen(id) {
      const editor = useResumeStore();
      if (editor.data.id !== id) return;
      await editor.flushSave().catch(() => undefined);
      editor.discardOpenResume();
      if (router.currentRoute.value.path.startsWith('/editor')) await router.push('/');
    },
    async exportPdf(resume: ResumeData) {
      downloadPdfBlob(await createResumePdfBlob(resume), resume.title || resume.basic.name || 'resume');
    },
    interviews: {
      list: () => aiWorkspaceRepository.list<InterviewSession>('interview'),
      get: (id) => aiWorkspaceRepository.get<InterviewSession>('interview', id),
      save: (session) => aiWorkspaceRepository.save('interview', session),
      async remove(id) {
        const store = useInterviewStore();
        if (store.session?.id === id) {
          await store.setPersistence(false);
          store.reset();
        }
        await aiWorkspaceRepository.delete('interview', id);
      },
      async start(resume, settings: InterviewSettings) {
        const store = useInterviewStore();
        assertNoActiveInterview(store.busy || !!store.session);
        const configured = loadAiModelSettings();
        const config = toAiProviderConfig(configured, getAiSessionApiKey(configured?.profileId));
        await store.start(resume, settings, config, { consent: true, persistence: true });
        return store.session ? JSON.parse(JSON.stringify(store.session)) as InterviewSession : null;
      },
    },
  };

  return {
    startBridge: (signal: AbortSignal, onState: (state: RelayLinkState) => void) =>
      startExternalAiBridge(createResumeLibrary(catalog), signal, onState),
  };
}

/** The bridge stays up when the user leaves the workbench. Only the stop button tears it down. */
export function useMcpBridge() {
  const router = useRouter();
  async function connect() {
    if (connecting.value || started.value) return;
    connecting.value = true;
    errorMessage.value = '';
    const current = new AbortController();
    controller = current;
    try {
      const { startBridge } = await loadBridgeRuntime(router);
      if (current.signal.aborted) return;
      stopBridge = await startBridge(current.signal, (state) => {
        if (controller === current) linkState.value = state;
      });
      started.value = true;
    } catch (error) {
      if (!current.signal.aborted) errorMessage.value = error instanceof Error ? error.message : '连接失败。';
    } finally {
      if (controller === current) connecting.value = false;
    }
  }
  function disconnect() {
    controller?.abort();
    stopBridge?.();
    stopBridge = undefined;
    clearExternalTasksFn?.();
    started.value = false;
    linkState.value = '';
    connecting.value = false;
  }
  return { linkState, started, connecting, errorMessage, dialogRequests, connect, disconnect };
}
