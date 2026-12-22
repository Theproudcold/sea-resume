import type { LayoutSeedId } from '@/types/layout-template';
import type { TemplateMetadata } from '@/types/resume';
import { BUILTIN_LAYOUT_IDS, BUILTIN_LAYOUTS } from '@/resume/builtinLayouts';

/** 模板库、导入选项和快捷助手显示同一套名称。结构由版式种子提供。 */
type CatalogEntry = Omit<TemplateMetadata, 'structure' | 'id'>;

const catalog: Record<LayoutSeedId, CatalogEntry> = {
  modern: {
    name: '现代简约',
    description: '单栏布局，信息清晰，适合互联网与通用岗位投递',
    category: 'modern',
    categoryLabel: '现代',
    keywords: ['前端', '互联网', '产品', '运营'],
    recommendedOrder: 1,
  },
  professional: {
    name: '商务专业',
    description: '双栏结构，排版稳重，适合金融、咨询与职能岗位',
    category: 'professional',
    categoryLabel: '商务',
    keywords: ['金融', '咨询', '人事', '行政'],
    recommendedOrder: 2,
  },
  creative: {
    name: '创意设计',
    description: '色块页眉与卡片分区，适合设计与创意相关岗位',
    category: 'creative',
    categoryLabel: '创意',
    keywords: ['设计', '品牌', '视觉', 'UI'],
    recommendedOrder: 4,
  },
  minimal: {
    name: '极简主义',
    description: '纯净留白，阅读负担低，适合正式简历投递场景',
    category: 'minimal',
    categoryLabel: '极简',
    keywords: ['简洁', '应届生', '通用', '正式'],
    recommendedOrder: 3,
  },
  tech: {
    name: '科技感',
    description: '深色纸面、等宽标题，适合技术岗位展示',
    category: 'tech',
    categoryLabel: '技术',
    keywords: ['后端', '算法', '开发', '工程师'],
    recommendedOrder: 5,
  },
  'ai-agent': {
    name: 'AI Agent 技术',
    description: '参考 AI 工程师简历的紧凑单栏布局，适合 Agent、模型应用与全栈研发岗位',
    category: 'tech',
    categoryLabel: '技术',
    keywords: ['AI', 'Agent', '大模型', '人工智能', '全栈', '研发'],
    recommendedOrder: 6,
  },
  classic: {
    name: '经典学院 / ATS',
    description: '居中页眉与极细横线分区，高信息密度且打印与 ATS 机筛友好',
    category: 'minimal',
    categoryLabel: '极简',
    keywords: ['经典', 'ATS', '学院', '大厂', '外企', '投行', '咨询', 'LaTeX', '单栏'],
    recommendedOrder: 7,
  },
  editorial: {
    name: '现代杂志双栏',
    description: '左侧主栏与右侧暖灰轻侧栏，符合自然阅读动线，优雅克制',
    category: 'modern',
    categoryLabel: '现代',
    keywords: ['双栏', '杂志', '产品', 'UX', '运营', '设计', '右侧栏'],
    recommendedOrder: 8,
  },
  engineer: {
    name: '浅色工程文档',
    description: '白底细线时间轴与等宽技术标签，兼具技术辨识度与打印友好体验',
    category: 'tech',
    categoryLabel: '技术',
    keywords: ['工程师', '开发', '前端', '后端', '全栈', '时间轴', '白底'],
    recommendedOrder: 9,
  },
  executive: {
    name: '资深管理 / 专家',
    description: '顶部双色细带与沉稳字阶，突出核心摘要与资深履历层次',
    category: 'professional',
    categoryLabel: '商务',
    keywords: ['管理', '总监', '架构师', '专家', '资深', '负责人'],
    recommendedOrder: 10,
  },
  campus: {
    name: '校招 / 学术科研',
    description: '紧凑单栏并突出教育背景与 GPA 徽章，适合校招、实习与科研投递',
    category: 'minimal',
    categoryLabel: '极简',
    keywords: ['校招', '应届生', '实习', '学术', '科研', '研究生', '保研'],
    recommendedOrder: 11,
  },
  compact: {
    name: '紧凑速读',
    description: '公司和职位同行，压缩条目留白，适合经历较多的网申简历',
    category: 'minimal',
    categoryLabel: '极简',
    keywords: ['网申', '多段经历', '打印', 'ATS', '紧凑', '一页', '外企'],
    recommendedOrder: 12,
  },
  ledger: {
    name: '咨询提纲',
    description: '章节名沿左缘对齐，右侧集中呈现经历和成果',
    category: 'professional',
    categoryLabel: '商务',
    keywords: ['咨询', '策略', '金融', '审计', '分析', '运营', '索引'],
    recommendedOrder: 13,
  },
  chronicle: {
    name: '编年履历',
    description: '日期左对齐，方便逐段对照任职时间、岗位和项目',
    category: 'modern',
    categoryLabel: '现代',
    keywords: ['职业发展', '项目经理', '转岗', '时间线', '日期', '管理', '履历'],
    recommendedOrder: 14,
  },
  specialist: {
    name: '技能专长',
    description: '技能与教育放入左侧栏，主栏保留简介、工作和项目',
    category: 'tech',
    categoryLabel: '技术',
    keywords: ['工程师', '数据分析', '研发', '前端', '后端', '技术栈', '开发'],
    recommendedOrder: 15,
  },
  portfolio: {
    name: '作品精选',
    description: '深色页眉突出姓名，右侧收纳联系信息与技能，主栏展示案例和链接',
    category: 'creative',
    categoryLabel: '创意',
    keywords: ['作品集', '设计', '品牌', '视觉', 'UI', 'UX', '产品', '自由职业'],
    recommendedOrder: 16,
  },
};

export const builtinTemplates = BUILTIN_LAYOUT_IDS.map(id => ({
  id,
  ...catalog[id],
  structure: BUILTIN_LAYOUTS[id].structure,
}));
