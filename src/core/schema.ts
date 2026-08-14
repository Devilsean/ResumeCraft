/**
 * Resumecraft 核心类型定义
 * 定义简历内容的数据结构，以及主题配置格式
 */

/** 联系方式 */
export interface Contact {
  email?: string;
  phone?: string;
  github?: string;
  website?: string;
  location?: string;
  linkedin?: string;
  [key: string]: string | undefined;
}

/** 基本信息（必填） */
export interface Basics {
  name: string;
  title?: string;
  photo?: string;
  contact?: Contact;
  summary?: string;
}

/** 技能组 */
export interface SkillGroup {
  category: string;
  items: string[];
}

/**
 * 通用条目类型
 * 用于 experience、education 以及用户自定义区块
 * 字段名自由，值可以是字符串、字符串数组或任意类型
 */
export interface Entry {
  /** 经历下的产出分组（可选；有则按分组渲染，无则回退平铺 highlights） */
  groups?: ExperienceGroup[];
  [key: string]: string | string[] | number | boolean | ExperienceGroup[] | undefined;
}

/** 区块类型 — 决定模板如何分派渲染 */
export type SectionType = 'experience' | 'education' | 'skills' | 'custom';

/** 区块栏位 — 仅双栏布局(two-column/sidebar/skillbar)生效，单栏布局忽略 */
export type SectionColumn = 'main' | 'sidebar';

/** 单个区块的元数据配置 */
export interface SectionMeta {
  /** 内置固定 'experience'|'education'|'skills'；自定义区块创建时生成一次，此后永不变 */
  key: string;
  /** 显示名（模板用 s.label 替代硬编码标题） */
  label: string;
  /** 渲染分派依据 */
  type: SectionType;
  /** 显隐开关 */
  visible: boolean;
  /** 所属栏位（仅双栏布局生效） */
  column: SectionColumn;
}

/** 联系方式字段元数据 — 单个字段的配置（标签/图标/显隐/格式） */
export interface ContactFieldMeta {
  /** 数据键，稳定，对应 basics.contact[key]；创建后不变 */
  key: string;
  /** 显示标签（可改，用于表单 input label） */
  label: string;
  /** 图标字形（可选，如 '✉'） */
  icon?: string;
  /** 显隐 */
  visible: boolean;
  /** 显示格式：plain 原样 | github 自动加 github.com/ 前缀（兼容老数据 username-only） */
  format?: 'plain' | 'github';
}

/** 经历条目下的产出分组（嵌套层，名称用户自定） */
export interface ExperienceGroup {
  /** 分组名（用户自定，如"核心项目"/"产出"/"职责"） */
  name: string;
  /** 该分组的亮点列表 */
  highlights: string[];
}

/** 简历元数据 — 区块顺序/名称/显隐/栏位 + 联系方式字段配置 */
export interface ResumeMeta {
  /** 区块管理配置（可选，不写时各布局回退默认顺序） */
  sections?: SectionMeta[];
  /** 联系方式字段配置（可选，不写时回退默认 6 字段） */
  contactFields?: ContactFieldMeta[];
}

/**
 * 简历完整数据
 * basics 是唯一必填字段
 * 其余字段（experience、education、skills）为预定义区块
 * 通过索引签名允许用户添加任意自定义区块
 * meta 为区块管理配置（可选，不写时各布局使用默认顺序）
 */
export interface ResumeData {
  basics: Basics;
  experience?: Entry[];
  education?: Entry[];
  skills?: SkillGroup[];
  meta?: ResumeMeta;
  [key: string]: Basics | Entry[] | SkillGroup[] | ResumeMeta | undefined;
}

/** 主题配色 */
export interface ThemeColors {
  primary: string;
  text: string;
  secondary: string;
  background: string;
  accent: string;
}

/** 主题字体 */
export interface ThemeFonts {
  heading: string;
  body: string;
}

/** 主题间距 */
export interface ThemeSpacing {
  section: string;
  item: string;
  line: string;
}

/** 主题个性微调 — 控制模板的气质细节 */
export interface ThemeStyle {
  /** 列表符号风格: circle(圆点) | dash(短横) | arrow(箭头) | none(无) */
  bulletStyle?: 'circle' | 'dash' | 'arrow' | 'none';
  /** section 标题对齐: left | center */
  titleAlign?: 'left' | 'center';
  /** 标题文字变换: uppercase | none */
  titleTransform?: 'uppercase' | 'none';
  /** 圆角大小: none(0) | small(4px) | medium(8px) | large(16px) */
  borderRadius?: 'none' | 'small' | 'medium' | 'large';
  /** 侧栏风格: solid(纯色) | gradient(渐变) | subtle(淡色) */
  sidebarStyle?: 'solid' | 'gradient' | 'subtle';
}

/** 主题配置 */
export interface ThemeConfig {
  name: string;
  colors: ThemeColors;
  fonts: ThemeFonts;
  spacing: ThemeSpacing;
  style?: ThemeStyle;
}

/** 渲染选项 */
export interface RenderOptions {
  layout: string;
  theme: string;
  customThemesDir?: string;
  customLayoutsDir?: string;
}

/** PDF 导出选项 */
export interface ExportOptions {
  format: 'pdf' | 'html';
  output: string;
  preview?: boolean;
}

/** 校验错误 */
export interface ValidationError {
  field: string;
  message: string;
}

/**
 * 预定义区块名称（用于区分内置区块和自定义区块）
 */
export const BUILTIN_SECTIONS = ['basics', 'experience', 'education', 'skills'] as const;
export type BuiltinSection = (typeof BUILTIN_SECTIONS)[number];

/**
 * 不属于自定义区块的顶层 key（内置区块 + 元数据）
 * renderer 收集自定义区块、模板回退时据此排除
 */
export const NON_CUSTOM_KEYS = [...BUILTIN_SECTIONS, 'meta'] as const;

/**
 * 判断 section key 是否有效：非空字符串且非字面 "undefined"
 * 防御 customSections 项 key 为 undefined 时，JS 对象属性访问将其强转为字符串键
 * "undefined"，进而在 data 中产生幽灵数据、被后端 mergeMissingSections 凭空补成
 * 主栏 "undefined" 分块。前后端在所有 customSections/meta.sections 进出边界统一过滤。
 */
export function isValidSectionKey(key: unknown): key is string {
  return typeof key === 'string' && key.trim() !== '' && key !== 'undefined';
}

/**
 * 联系方式默认字段配置（无 meta.contactFields 时回退用）
 * 顺序/图标逐字匹配改造前各模板硬编码行为
 */
export const DEFAULT_CONTACT_FIELDS: ContactFieldMeta[] = [
  { key: 'email',    label: '邮箱',     icon: '✉', visible: true, format: 'plain'  },
  { key: 'phone',    label: '电话',     icon: '☎', visible: true, format: 'plain'  },
  { key: 'github',   label: 'GitHub',   icon: '⌘', visible: true, format: 'github' },
  { key: 'website',  label: '网站',     icon: '◉', visible: true, format: 'plain'  },
  { key: 'linkedin', label: 'LinkedIn', icon: '◎', visible: true, format: 'plain'  },
  { key: 'location', label: '所在地',   icon: '▸', visible: true, format: 'plain'  },
];
