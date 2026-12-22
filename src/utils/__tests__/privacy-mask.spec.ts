import { describe, expect, it } from 'vitest';
import { parseResumeMarkdown } from '@/utils/markdown/parseResumeMarkdown';
import { createPrivacyMaskedResume, maskSensitiveText } from '@/utils/privacyMask';
import { builtinToRecipe, readLayoutRecipe } from '@/utils/layout-template';

describe('privacy preview masking', () => {
  it('隐藏照片时保留自定义版式里的头像位置，匿名预览和导出仍使用这份版式', () => {
    const data = parseResumeMarkdown('# 林晓').resume;
    data.basic.avatar = 'data:image/png;base64,ABC';
    data.basic.avatarShape = 'square';
    data.layout = builtinToRecipe('professional', data.theme);
    const copy = createPrivacyMaskedResume(data);
    expect(copy.basic.avatar).toBeUndefined();
    expect(copy.basic.avatarShape).toBeUndefined();
    expect(readLayoutRecipe(copy.layout)).toEqual(data.layout);
    expect(data.basic.avatar).toBeTruthy();
  });

  it('匿名副本移除含联系方式的项目链接，保留普通作品链接和原简历', () => {
    const data = parseResumeMarkdown('# 林晓').resume;
    const links = [
      'mailto:lin@example.org', 'https://example.org/?email=lin%40example.org',
      'https://example.org/13800138000', 'https://example.org/showcase',
    ];
    data.projects = links.map((link, index) => ({
      id: String(index), name: '作品', role: '', startDate: '', endDate: '', description: '', link,
    }));
    const copy = createPrivacyMaskedResume(data);
    expect(copy.projects.map(project => project.link)).toEqual([undefined, undefined, undefined, links[3]]);
    expect(data.projects.map(project => project.link)).toEqual(links);
  });

  it('creates a redacted presentation copy without mutating saved resume data', () => {
    const original = parseResumeMarkdown(`---\nname: 林晓\nemail: xiaolin@example.com\nphone: 13800138000\nwebsite: https://example.com/me\nbirthdate: 1990-08-12\n---\n# 林晓\n\n## 个人简介\n联系 xiaolin@example.com 或 13800138000\n\n## 工作经历\n### Acme | Engineer | 2022-2025\n- 联系邮箱 xiaolin@example.com`).resume;
    original.basic.showAge = true;
    original.basic.showExperienceYears = true;
    original.basic.customContacts = [{ id: 'wechat', label: '微信', value: 'xiaolin@example.com', icon: 'Link' }];
    const masked = createPrivacyMaskedResume(original);
    expect(masked.basic.name).toBe('匿名用户');
    expect(masked.basic.email).toBe('***@***.***');
    expect(masked.basic.phone).toBe('***-****-****');
    expect(masked.basic.website).toBe('');
    expect(masked.basic.customContacts?.[0]?.value).toBe('[邮箱已隐藏]');
    expect(masked.basic.birthDate).toBeUndefined();
    expect(masked.basic.showAge).toBe(false);
    expect(masked.basic.showExperienceYears).toBe(false);
    expect(masked.basic.summary).not.toContain('xiaolin@example.com');
    expect(masked.experiences[0]?.description).not.toContain('xiaolin@example.com');
    expect(masked.experiences[0]?.startDate).toBe('2022');
    expect(original.basic.name).toBe('林晓');
    expect(original.basic.email).toBe('xiaolin@example.com');
    expect(original.basic.website).toBe('https://example.com/me');
    expect(original.basic.birthDate).toBe('1990-08-12');
  });

  it('masks common emails and phone numbers without changing date ranges', () => {
    expect(maskSensitiveText('2022-2025 · 138-0013-8000 · name@example.com')).toBe('2022-2025 · [电话已隐藏] · [邮箱已隐藏]');
  });
});
