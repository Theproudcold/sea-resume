import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { templateDemoData } from '@/data/template-demo';
import { createDefaultResumeData } from '@/utils/resumeData';
import { collectResumeCharacters, subsetOpenTypeFont } from '@/utils/pdf/subsetFont';

describe('searchable PDF font subset', () => {
  it('仅填写网址时，静态的主页标签也有对应字形', () => {
    const data = createDefaultResumeData();
    data.basic.website = 'https://example.org';
    const characters = collectResumeCharacters(data);
    for (const label of '主页') expect(characters).toContain(label);
  });

  it('collects resume text and the labels pdfmake adds itself', () => {
    const characters = collectResumeCharacters(templateDemoData);
    expect(characters).toContain('李');
    expect(characters).toContain('个人简介');
    expect(characters).toContain('A');
    for (const chromeChar of ['电', '话', '邮', '箱', '所', '在', '地', '：', '·']) {
      expect(characters).toContain(chromeChar);
    }
    expect(new Set(characters).size).toBe(characters.length);
  });

  it('drops unused CJK glyphs from the full face', async () => {
    const source = await readFile(resolve(process.cwd(), 'src/assets/fonts/noto-sans-sc/NotoSansSC-Regular.otf'));
    const subset = await subsetOpenTypeFont(source, collectResumeCharacters(templateDemoData));
    expect(subset.byteLength).toBeLessThan(source.byteLength / 10);
    expect(subset.byteLength).toBeGreaterThan(1000);
    const view = new DataView(subset.buffer, subset.byteOffset, subset.byteLength);
    const tableCount = view.getUint16(4);
    let cmapOffset = -1;
    let cmapLength = 0;
    for (let index = 0; index < tableCount; index += 1) {
      const record = 12 + index * 16;
      const name = String.fromCharCode(subset[record] ?? 0, subset[record + 1] ?? 0, subset[record + 2] ?? 0, subset[record + 3] ?? 0);
      if (name !== 'cmap') continue;
      cmapOffset = view.getUint32(record + 8);
      cmapLength = view.getUint32(record + 12);
    }
    expect(cmapOffset).toBeGreaterThan(0);
    const subtableLength = view.getUint16(cmapOffset + 14);
    expect(12 + subtableLength).toBeLessThanOrEqual(cmapLength);
  });
});


describe('collectResumeCharacters 忽略字段与排序确定性', () => {
  it('skips avatar/id/timestamps/trackId and sorts non-ASCII characters deterministically', () => {
    const first = {
      id: '非ASCII编号甲',
      createdAt: '创建乙',
      updatedAt: '更新丙',
      trackId: '轨道丁',
      title: '前端工程师',
      templateId: 'modern',
      basic: {
        name: '张三',
        email: 'a@example.com',
        phone: '13800000000',
        location: '上海',
        website: '',
        summary: '负责架构设计',
        avatar: 'data:image/png;base64,不应该收录戊',
      },
      experiences: [
        { id: '项甲', company: '公司A', position: '开发', startDate: '2022-01', endDate: 'present', description: '性能优化' },
      ],
      education: [],
      skills: [],
      projects: [],
      customBlocks: [],
    };
    const reordered = {
      ...first,
      id: '另一编号己',
      trackId: '另一轨道庚',
      basic: {
        ...first.basic,
        name: '三张',
        summary: '设计架构负责',
        avatar: 'data:image/png;base64,也不该收录辛',
      },
      experiences: [
        { id: '项己', company: 'A公司', position: '发开', startDate: '2022-01', endDate: 'present', description: '化优能性' },
      ],
    };

    const chars = collectResumeCharacters(first as never);
    expect(chars).not.toContain('甲');
    expect(chars).not.toContain('乙');
    expect(chars).not.toContain('戊');
    expect(collectResumeCharacters(reordered as never)).toBe(chars);
  });
});
