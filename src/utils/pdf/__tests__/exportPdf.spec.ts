// @vitest-environment node
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { clear() {} } });
}
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { templateDemoData } from '@/data/template-demo';
import { downloadPdfBlob, sanitizePdfFilename } from '@/utils/export-pdf';
import type { ResumeData } from '@/types/resume';
import { BUILTIN_LAYOUT_IDS } from '@/resume/builtinLayouts';
import { builtinToRecipe } from '@/utils/layout-template';

const AVATAR = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGPQSDnxHwAEYAJUCzaSjAAAAABJRU5ErkJggg==';

async function fontResponse(fileName: string): Promise<Response> {
  const file = resolve(process.cwd(), 'src/assets/fonts/noto-sans-sc', fileName);
  return new Response(await readFile(file), { status: 200, headers: { 'content-type': 'font/otf' } });
}

// 每次独立加载包含字体缓存的模块，执行顺序不会影响请求次数断言。
async function setupExport() {
  vi.resetModules();
  const { createResumePdfBlob } = await import('@/utils/export-pdf');
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('NotoSansSC-Regular')) return fontResponse('NotoSansSC-Regular.otf');
    if (url.includes('NotoSansSC-Bold')) return fontResponse('NotoSansSC-Bold.otf');
    throw new Error(`Unexpected PDF asset request: ${url}`);
  });
  return { createResumePdfBlob, fetchMock };
}

afterEach(() => vi.restoreAllMocks());

async function readPdf(blob: Blob) {
  const loadingTask = getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: false,
  });
  const document = await loadingTask.promise;
  const pages = [];
  let text = '';
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    pages.push(page);
    const content = await page.getTextContent();
    text += content.items.map((item) => 'str' in item ? item.str : '').join(' ');
  }
  return { loadingTask, document, pages, text };
}

describe('browser PDF export', () => {
  it('sanitizes cross-platform filenames and provides a fallback', () => {
    expect(sanitizePdfFilename('简历: 李晨阳/前端?')).toBe('简历__李晨阳_前端');
    expect(sanitizePdfFilename('...  ')).toBe('resume');
    expect(sanitizePdfFilename('x'.repeat(120))).toHaveLength(100);
  });

  it('downloads the blob and revokes the temporary object URL after the browser starts the download', async () => {
    const createObjectURL = vi.fn(() => 'blob:resume-test');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    vi.stubGlobal('window', { setTimeout: (callback: () => void) => callback() });
    const click = vi.fn();
    vi.stubGlobal('document', {
      body: { appendChild: vi.fn() },
      createElement: () => ({
        href: '', download: '', rel: '', style: {}, click, remove: vi.fn(),
      }),
    });

    downloadPdfBlob(new Blob(['%PDF-test']), 'resume:one');

    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:resume-test');
    vi.unstubAllGlobals();
  });

  it('generates a searchable multi-page Chinese PDF with live text and project links', async () => {
    const { createResumePdfBlob, fetchMock } = await setupExport();
    const data: ResumeData = structuredClone(templateDemoData);
    data.basic.avatar = AVATAR;
    data.experiences = Array.from({ length: 26 }, (_, index) => ({
      id: `long-${index}`,
      company: `示例公司 ${index + 1}`,
      position: '高级工程师',
      startDate: '2020-01',
      endDate: 'present',
      description: '<p>负责平台架构升级与稳定性建设，优化服务性能并持续交付业务能力。English searchable content.</p>',
      highlights: ['交付核心功能并提升用户体验', '构建可靠的自动化测试流程'],
    }));
    data.projects = [data.projects[0]!];

    const blob = await createResumePdfBlob(data);
    expect(blob.type).toBe('application/pdf');
    expect(blob.size).toBeGreaterThan(1000);
    const { loadingTask, document, pages, text } = await readPdf(blob);
    expect(new TextDecoder().decode(await blob.arrayBuffer()).startsWith('%PDF-')).toBe(true);
    expect(document.numPages).toBeGreaterThan(1);
    expect(text).toContain('李晨阳');
    expect(text).toContain('高级工程师');
    expect(text).toContain('English searchable content');
    expect(text).toContain('示例公司 26');
    expect(text).not.toContain('data:image');
    const annotations = await Promise.all(pages.map((page) => page.getAnnotations()));
    expect(annotations.flat().some((annotation) => annotation.url === 'https://demo.example.com/dashboard')).toBe(true);
    const operatorLists = await Promise.all(pages.map((page) => page.getOperatorList()));
    expect(operatorLists.flatMap((operators) => operators.fnArray)).toContain(OPS.paintImageXObject);
    await loadingTask.destroy();
    for (const templateId of BUILTIN_LAYOUT_IDS) {
      const templateData: ResumeData = structuredClone(templateDemoData);
      templateData.templateId = templateId;
      templateData.basic.avatar = data.basic.avatar;
      const templateBlob = await createResumePdfBlob(templateData);
      const rendered = await readPdf(templateBlob);
      expect(rendered.document.numPages).toBeGreaterThan(0);
      if (templateId === 'specialist') {
        // 头像在左侧时只应占图片本身的宽度，不能把右侧姓名挤到纸张后半边。
        const page = rendered.pages[0]!;
        const items = (await page.getTextContent()).items;
        const name = items.find(item => 'str' in item && item.str.includes('李晨阳'));
        expect(name && 'transform' in name && name.transform[4]).toBeLessThan(page.getViewport({ scale: 1 }).width / 3);
      }
      const compactText = rendered.text.replace(/\s/g, '');
      for (const value of ['李晨阳', '星海科技有限公司', '华东理工大学', '智能数据看板平台', '3.7/4.0', 'lichenyang@example.com', '主页：']) {
        expect(compactText.split(value), `${templateId} 应只出现一次 ${value}`).toHaveLength(2);
      }
      const links = (await Promise.all(rendered.pages.map(page => page.getAnnotations()))).flat();
      expect(links.some(link => link.url === 'https://demo.example.com/dashboard'), templateId).toBe(true);
      await rendered.loadingTask.destroy();
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  }, 15000);

  it('单条项目跨越整页时，各种分栏和标题结构都保留首尾、正文和后续项目', async () => {
    const { createResumePdfBlob } = await setupExport();
    const data = structuredClone(templateDemoData);
    data.hiddenSections = ['experience', 'education'];
    data.projects[0]!.description = '第一行 ' + '长项目需要跨页排版，内容应完整。'.repeat(180)
      + ' 中间标识 ' + '第二部分继续展示详细经历。'.repeat(180) + ' 最后一行';
    for (const templateId of ['modern', 'compact', 'chronicle', 'ledger', 'specialist', 'portfolio']) {
      const rendered = await readPdf(await createResumePdfBlob({ ...data, templateId }));
      try {
        const continuous = rendered.text.replace(/\s/g, '');
        for (const marker of ['第一行', '中间标识', '最后一行', data.projects[1]!.name, '前端框架']) {
          expect(continuous.split(marker), `${templateId} 应只出现一次 ${marker}`).toHaveLength(2);
        }
        expect(rendered.document.numPages).toBeGreaterThan(1);
      } finally {
        await rendered.loadingTask.destroy();
      }
    }
  }, 15000);

  it('长邮箱、网址、项目名和日期完整保留在纸张范围内', async () => {
    const { createResumePdfBlob } = await setupExport();
    const data = structuredClone(templateDemoData);
    data.basic.email = 'design'.repeat(8) + '@example.com';
    // 这个用例只测横向裁切，避免跨页时第二栏正文穿插进第一栏的连续文本。
    data.hiddenSections = ['experience'];
    data.basic.website = 'https://example.com/' + 'design'.repeat(28);
    data.projects[0]!.link = 'https://example.com/' + 'projects'.repeat(20);
    data.projects[0]!.name = 'EnterprisePlatform'.repeat(9);
    data.projects[0]!.startDate = '2031-09';
    data.projects[0]!.endDate = '2033-12';
    const customDate = 'AutumnSemester'.repeat(10);
    data.customBlocks.push({
      id: 'awards', title: '荣誉', type: 'list', order: 4,
      content: [{ id: 'award', title: '创新奖', date: customDate, description: '' }],
    });
    data.sectionOrder.push('awards');
    data.basic.avatar = AVATAR;
    for (const templateId of [...BUILTIN_LAYOUT_IDS, 'layout:saved']) {
      data.templateId = templateId;
      if (templateId === 'layout:saved') {
        data.theme.pageMargins = 48;
        data.layout = builtinToRecipe('portfolio', data.theme);
        data.layout.contactsPlacement = 'header';
      }
      const rendered = await readPdf(await createResumePdfBlob(data));
      try {
        const continuous = rendered.text.replace(/\s/g, '');
        for (const marker of [data.basic.email, data.basic.website, data.projects[0]!.link, data.projects[0]!.name, '2031.09-2033.12', '创新奖', customDate]) {
          expect(continuous, templateId).toContain(marker);
        }
        for (const page of rendered.pages) {
          const paperWidth = page.getViewport({ scale: 1 }).width;
          for (const item of (await page.getTextContent()).items) {
            if (!('str' in item) || !item.str.trim()) continue;
            expect(item.transform[4], item.str).toBeGreaterThanOrEqual(0);
            expect(item.transform[4] + item.width, item.str).toBeLessThanOrEqual(paperWidth);
          }
        }
        const links = (await Promise.all(rendered.pages.map(page => page.getAnnotations()))).flat();
        for (const url of [data.projects[0]!.link, data.basic.website]) {
          expect(links.some(link => link.url === url), templateId).toBe(true);
        }
      } finally {
        await rendered.loadingTask.destroy();
      }
    }
  }, 15000);
});
