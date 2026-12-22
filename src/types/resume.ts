// 基础信息
export interface CustomContact {
  id: string;
  label: string;
  value: string;
  icon: string;
}

/** 头像外观。同一张方形照片按它裁剪显示，照片本身不因为形状而改变。 */
export type AvatarShape = 'circle' | 'square';

export interface BasicInfo {
  name: string;
  title: string;          // 求职意向。简历名称是 ResumeData.title，两者不是同一个字段。
  email: string;
  phone: string;
  location?: string;
  website?: string;
  avatar?: string;
  avatarShape?: AvatarShape; // 缺省按圆形，保证没有该字段的历史简历外观不变
  birthDate?: string;       // 可选的本地生日，仅在用户开启年龄显示时使用
  showAge?: boolean;
  showExperienceYears?: boolean;
  summary?: string;       // 个人简介
  iconOverrides?: {       // 图标自定义
    email?: string;
    phone?: string;
    location?: string;
    website?: string;
  };
  customContacts?: CustomContact[];

}
// 工作经历
export interface Experience {
  id: string;
  company: string;
  position: string;
  startDate: string;      // YYYY-MM
  endDate: string | 'present';
  description: string;
  highlights?: string[];  // 亮点成就
  visible?: boolean;       // 是否在简历预览和导出中显示，未设置时默认显示
}

// 教育背景
export interface Education {
  id: string;
  school: string;
  degree: string;         // 学历
  major: string;
  startDate: string;
  endDate: string;
  gpa?: string;
  visible?: boolean;       // 是否在简历预览和导出中显示，未设置时默认显示
}

// 技能
export interface Skill {
  id: string;
  category: string;       // 分类（如：编程语言、框架）
  items: string[];        // 具体技能列表
  level?: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  visible?: boolean;       // 是否在简历预览和导出中显示，未设置时默认显示
}

// 项目经验
export interface Project {
  id: string;
  name: string;            // 项目名称
  role: string;            // 项目角色
  startDate: string;       // YYYY-MM
  endDate: string | 'present';
  description: string;
  link?: string;           // 项目链接
  techStack?: string[];    // 技术栈
  visible?: boolean;       // 是否在简历预览和导出中显示，未设置时默认显示

}
// 自定义模块
export interface CustomBlock {
  id: string;
  title: string;
  type: 'text' | 'list'; 
  content: string | CustomItem[];
  order: number; // 读盘时对齐到 sectionOrder 的下标。显示顺序以 sectionOrder 为准。
}

export interface CustomItem {
  id: string;
  title: string;       // 主标题 (如: 奖项名称)
  subtitle?: string;   // 副标题 (如: 颁奖机构)
  date?: string;       // 时间
  visible?: boolean;       // 是否在简历预览和导出中显示，未设置时默认显示
  description: string; // 描述
}

// 简历元数据（轻量索引）
export interface ResumeMeta {
  id: string;
  title: string;           // 简历名称
  templateId: string;
  createdAt: number;       // 毫秒时间戳。正文 ResumeData.createdAt 是 ISO 字符串。
  updatedAt: number;       // 毫秒时间戳。正文 ResumeData.updatedAt 是 ISO 字符串。
  /** 岗位版本索引：带上它就能不读取简历正文直接列出岗位版本历史。 */
  jobTarget?: ResumeJobTarget;
  /** 主干轨道 ID。同一份主干的所有版本共享，缺省时本条简历自己就是一条主干。 */
  trackId?: string;
  /** 版本号，从 1 开始。主干内部递增，岗位分支从 1 独立计数。 */
  versionNumber?: number;
}

/**
 * 岗位版本目标，正文与列表索引共用同一份结构。
 *
 * `baseId` / `baseVersion` 记录「从哪一版主干派生」，用于判断岗位版本是否落后于主干。
 * 旧数据没有这两个字段，按「未知基线」处理：不提示落后，也不报错。
 */
export interface ResumeJobTarget {
  versionName: string;
  company: string;
  position: string;
  sourceResumeId: string;
  /** 派生时所用主干版本的简历 ID。 */
  baseId?: string;
  /** 派生时所用主干版本的版本号。 */
  baseVersion?: number;
  /**
   * 同步主干时，这个新版本来自哪个分支版本。
   *
   * 同步会生成一条新记录而不是原地改写，没有这个字段的话，同一岗位上会出现
   * 多条互不相识的记录，版本图谱只能靠时间猜先后。旧数据没有它：单条记录视为
   * 链头，多条按基线排序兜底。
   */
  rebasedFromId?: string;
}

// 主题配置
export interface ThemeConfig {
  color: string;
  fontFamily: string;
  fontSize: number; // px
  lineHeight: number;
  moduleMargins: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  pageMargins: number; // px
  dateFormat: string; // 'YYYY.MM' | 'YYYY-MM' etc
  displayIcons: boolean; // 是否显示图标
}

// 完整简历数据
export interface ResumeData {
  id: string;
  title: string;           // 简历名称
  basic: BasicInfo;
  experiences: Experience[];
  education: Education[];
  skills: Skill[];
  projects: Project[];
  customBlocks: CustomBlock[];
  templateId: string;
  /** 用户自定义版式。缺省时按 templateId 渲染内置模板，已有合法值时预览和 PDF 都以它为准。 */
  layout?: import('@/types/layout-template').LayoutRecipe;
  jobTarget?: ResumeJobTarget;
  /** 主干轨道 ID。派生出的岗位版本沿用来源主干的轨道，编辑正文不会改变它。 */
  trackId?: string;
  /** 版本号。主干的另存版本递增，岗位分支从 1 开始。 */
  versionNumber?: number;
  theme: ThemeConfig;
  sectionOrder: string[];
  hiddenSections?: string[];
  sectionTitles: {         // 自定义模块标题
    experience: string;
    education: string;
    projects: string;
    skills: string;
    [key: string]: string; // 支持自定义模块ID
  };
  createdAt: string;
  updatedAt: string;
}

// 模板元数据
export interface TemplateMetadata {
  id: string;
  name: string;
  /** 从内置结构或实际保存的配方派生，不随关键词和模板名称变化。 */
  structure: import('@/types/layout-template').LayoutStructure;
  description: string;
  thumbnail?: string;
  category: 'modern' | 'professional' | 'creative' | 'minimal' | 'tech' | 'custom' | 'layout';
  categoryLabel: string;
  keywords: string[];
  recommendedOrder: number;
  source?: 'builtin' | 'custom' | 'layout';
  /** 自定义内容模板沿用的内置版式组件。版式模板不使用它。 */
  baseTemplateId?: string;
}
