import { describe, expect, it } from 'vitest';
import { parseResumeMarkdown } from '@/utils/markdown/parseResumeMarkdown';
import { analyzeExtractedResumeText } from '@/utils/atsPreview';
import { builtinToRecipe } from '@/utils/layout-template';

describe('ATS extracted text audit', () => {
  it.each([
    ['creative', 'pass'], ['professional', 'info'], ['editorial', 'info'],
    ['compact', 'pass'], ['ledger', 'pass'], ['chronicle', 'pass'],
    ['specialist', 'info'], ['portfolio', 'info'],
  ] as const)('在未检测到跨栏时，按 %s 的实际正文结构提示', (templateId, expected) => {
    const resume = parseResumeMarkdown('# 林海').resume;
    resume.templateId = templateId;
    const report = analyzeExtractedResumeText(resume, { text: '林海', pageCount: 1, columnPages: 0 });
    expect(report.checks.find((item) => item.id === 'ats-columns')?.status).toBe(expected);
  });

  it('单栏版式出现疑似跨栏时提示回读结果，保留实际版式判断', () => {
    const resume = parseResumeMarkdown('# 林海').resume;
    resume.templateId = 'portfolio';
    resume.layout = builtinToRecipe('chronicle', resume.theme);
    resume.basic.email = 'resume@example.org';
    const read = (columnPages: number) => analyzeExtractedResumeText(resume, {
      text: '林海 resume@example.org', pageCount: 3, columnPages,
    }).checks;
    const single = read(0);
    expect(single.find(item => item.id === 'ats-columns')?.status).toBe('pass');
    expect(single.find(item => item.id === 'ats-contact')?.detail).not.toContain('电话');
    const result = read(2).find(item => item.id === 'ats-columns');
    expect(result?.status).toBe('info');
    expect(result?.detail).toContain('2 页');
    expect(result?.detail).toContain('单栏');
    expect(result?.detail).not.toContain('当前为多栏');
  });

  it('passes when name, contact and organizations are preserved in single-column extracted text', () => {
    const resume = parseResumeMarkdown(`# 林海 | 后端工程师
linhai@example.com · 13900001111 · 深圳

## 工作经历
### 星海科技 | 高级后端 | 2022-01 — 至今
负责高并发网关

## 教育背景
### 华南理工大学 | 本科 | 软件工程 | 2018-09 — 2022-06`).resume;
    resume.templateId = 'classic';

    const report = analyzeExtractedResumeText(resume, {
      pageCount: 1,
      columnPages: 0,
      text: '林海 后端工程师\nlinhai@example.com 13900001111 深圳\n星海科技 高级后端\n华南理工大学 本科 软件工程',
    });

    expect(report.checks.find((item) => item.id === 'ats-name')?.status).toBe('pass');
    expect(report.checks.find((item) => item.id === 'ats-contact')?.status).toBe('pass');
    expect(report.checks.find((item) => item.id === 'ats-orgs')?.status).toBe('pass');
    expect(report.checks.find((item) => item.id === 'ats-columns')?.status).toBe('pass');
  });

  it('warns on missing contacts/orgs and notes multi-column layouts', () => {
    const resume = parseResumeMarkdown(`# 林海 | 后端工程师
linhai@example.com · 13900001111

## 工作经历
### 星海科技 | 高级后端 | 2022-01 — 至今
负责高并发网关`).resume;
    resume.templateId = 'professional';

    const report = analyzeExtractedResumeText(resume, {
      pageCount: 1,
      columnPages: 1,
      text: '林海 后端工程师\nlin hai@example.com',
    });

    expect(report.checks.find((item) => item.id === 'ats-contact')?.status).toBe('warning');
    expect(report.checks.find((item) => item.id === 'ats-orgs')?.status).toBe('warning');
    expect(report.checks.find((item) => item.id === 'ats-columns')?.status).toBe('info');
  });
});
