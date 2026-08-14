/**
 * 模板渲染器
 * 加载 Nunjucks 布局模板 + 主题配置，渲染为完整 HTML
 * 主题配置通过 CSS Custom Properties 注入
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import nunjucks from 'nunjucks';
import type { ResumeData, ThemeConfig, RenderOptions, SectionMeta, SectionType, SectionColumn, ContactFieldMeta } from './schema.js';
import { NON_CUSTOM_KEYS, DEFAULT_CONTACT_FIELDS, isValidSectionKey } from './schema.js';

/** 获取内置模板目录 */
function getBuiltinTemplatesDir(): string {
  // 从 dist/core 向上找到项目根目录的 templates/
  return resolve(new URL('../../templates', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
}

/** 获取内置主题目录 */
function getBuiltinThemesDir(): string {
  return resolve(new URL('../../themes', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
}

/**
 * 列出可用的布局模板
 */
export function listLayouts(customDir?: string): string[] {
  const layouts: string[] = [];

  // 内置模板（跳过 _ 开头的目录，如共享 partials）
  const builtinDir = getBuiltinTemplatesDir();
  if (existsSync(builtinDir)) {
    for (const name of readdirSync(builtinDir, { withFileTypes: true })) {
      if (name.isDirectory() && !name.name.startsWith('_')) layouts.push(name.name);
    }
  }

  // 自定义模板
  if (customDir && existsSync(customDir)) {
    for (const name of readdirSync(customDir, { withFileTypes: true })) {
      if (name.isDirectory() && !name.name.startsWith('_') && !layouts.includes(name.name)) {
        layouts.push(name.name);
      }
    }
  }

  return layouts;
}

/**
 * 列出可用的主题
 */
export function listThemes(customDir?: string): string[] {
  const themes: string[] = [];

  // 内置主题
  const builtinDir = getBuiltinThemesDir();
  if (existsSync(builtinDir)) {
    for (const file of readdirSync(builtinDir)) {
      if (file.endsWith('.json')) {
        themes.push(file.replace('.json', ''));
      }
    }
  }

  // 自定义主题
  if (customDir && existsSync(customDir)) {
    for (const file of readdirSync(customDir)) {
      if (file.endsWith('.json') && !themes.includes(file.replace('.json', ''))) {
        themes.push(file.replace('.json', ''));
      }
    }
  }

  return themes;
}

/**
 * 加载主题配置
 */
export function loadTheme(themeName: string, customDir?: string): ThemeConfig {
  // 优先查找自定义主题
  if (customDir) {
    const customPath = join(customDir, `${themeName}.json`);
    if (existsSync(customPath)) {
      return JSON.parse(readFileSync(customPath, 'utf-8'));
    }
  }

  // 回退到内置主题
  const builtinPath = join(getBuiltinThemesDir(), `${themeName}.json`);
  if (existsSync(builtinPath)) {
    return JSON.parse(readFileSync(builtinPath, 'utf-8'));
  }

  throw new Error(`主题 "${themeName}" 不存在。可用主题: ${listThemes(customDir).join(', ')}`);
}

/**
 * 共享基础 CSS — 所有模板共用的排版基准
 * bullet 风格通过 body class 控制: .bullet-circle / .bullet-dash / .bullet-arrow / .bullet-none
 * sidebar 风格通过 body class 控制: .sidebar-gradient / .sidebar-solid / .sidebar-subtle
 */
const BASE_CSS = `
  html {
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: optimizeLegibility;
  }
  /* 基准字号变量 — 字号滑块通过覆盖此变量等比缩放所有 calc 字号，.resume 宽度仍恒为 A4 */
  :root {
    --font-base: 14px;
  }
  /* ── Bullet 风格 ── */
  /* 默认 circle: 圆点 */
  .highlights li::before {
    content: '';
    position: absolute;
    left: 3px;
    top: 7px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--color-primary);
  }
  /* dash: 短横线 */
  body.bullet-dash .highlights li::before {
    content: '—';
    width: auto;
    height: auto;
    border-radius: 0;
    background: none;
    color: var(--color-primary);
    font-size: calc(var(--font-base) * 12 / 14);
    top: 6px;
    left: 1px;
  }
  /* arrow: 箭头 */
  body.bullet-arrow .highlights li::before {
    content: '›';
    width: auto;
    height: auto;
    border-radius: 0;
    background: none;
    color: var(--color-primary);
    font-size: calc(var(--font-base) * 14 / 14);
    font-weight: 700;
    top: 5px;
    left: 1px;
  }
  /* none: 无符号 */
  body.bullet-none .highlights li::before {
    content: none;
  }
  /* ── Sidebar 风格 ── */
  /* 默认 gradient */
  body.sidebar-gradient .sidebar {
    background: linear-gradient(165deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 82%, black));
    color: #ffffff;
  }
  /* solid: 纯色 */
  body.sidebar-solid .sidebar {
    background: var(--color-primary);
    color: #ffffff;
  }
  /* subtle: 淡色背景 + 深色文字 */
  body.sidebar-subtle .sidebar {
    background: var(--color-accent);
    color: var(--color-text);
  }
  body.sidebar-subtle .sidebar .section-title {
    color: var(--color-primary);
    border-bottom-color: color-mix(in srgb, var(--color-primary) 20%, transparent);
  }
  body.sidebar-subtle .sidebar .contact-list li {
    opacity: 0.8;
  }
  body.sidebar-subtle .sidebar .skill-tag {
    background: color-mix(in srgb, var(--color-primary) 10%, transparent);
    color: var(--color-text);
  }
  body.sidebar-subtle .sidebar .photo {
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 25%, transparent),
                0 0 0 6px color-mix(in srgb, var(--color-primary) 10%, transparent);
  }
  /* ── 经历产出分组（嵌套层）── */
  .entry-group {
    margin-top: 8px;
  }
  .entry-group:first-child {
    margin-top: 4px;
  }
  .entry-group-title {
    font-size: calc(var(--font-base) * 13 / 14);
    font-weight: 600;
    color: var(--color-primary);
    margin: 4px 0 2px;
  }
`;

/** 主题 style 字段到 CSS 变量的映射 */
const BULLET_MAP: Record<string, string> = {
  circle: "''",
  dash: "'—'",
  arrow: "'›'",
  none: 'none',
};

const RADIUS_MAP: Record<string, string> = {
  none: '0px',
  small: '4px',
  medium: '8px',
  large: '16px',
};

/**
 * 将主题配置转为 CSS Custom Properties 字符串
 */
function themeToCSS(theme: ThemeConfig): string {
  const vars: string[] = [];
  const style = theme.style || {};

  // 颜色
  for (const [key, value] of Object.entries(theme.colors)) {
    vars.push(`  --color-${key}: ${value};`);
  }

  // 字体
  vars.push(`  --font-heading: ${theme.fonts.heading};`);
  vars.push(`  --font-body: ${theme.fonts.body};`);

  // 间距
  vars.push(`  --spacing-section: ${theme.spacing.section};`);
  vars.push(`  --spacing-item: ${theme.spacing.item};`);
  vars.push(`  --spacing-line: ${theme.spacing.line};`);

  // 个性微调变量
  vars.push(`  --bullet-content: ${BULLET_MAP[style.bulletStyle || 'circle']};`);
  vars.push(`  --bullet-is-circle: ${style.bulletStyle === 'circle' ? '1' : '0'};`);
  vars.push(`  --title-align: ${style.titleAlign || 'left'};`);
  vars.push(`  --title-transform: ${style.titleTransform || 'uppercase'};`);
  vars.push(`  --border-radius: ${RADIUS_MAP[style.borderRadius || 'small']};`);
  vars.push(`  --sidebar-style: '${style.sidebarStyle || 'gradient'}';`);

  return `:root {\n${vars.join('\n')}\n}`;
}

/** 默认区块标题（无 meta 时回退用，逐字匹配改造前模板的硬编码标题） */
const DEFAULT_LABELS: Record<string, string> = {
  experience: '工作经历',
  education: '教育背景',
  skills: '技能',
};

/** 双栏布局集合 — column 字段仅对这些布局生效 */
const TWO_COLUMN_LAYOUTS = ['two-column', 'sidebar', 'skillbar'];

/** 模板可消费的区块视图对象 */
interface SectionView {
  key: string;
  label: string;
  type: SectionType;
  items: any[];
}

/** buildSectionContext 的返回结构 */
interface SectionContext {
  mainSections: SectionView[];
  sidebarSections: SectionView[];
  /** timeline 顶部 skills-bar 专用，其余布局为 undefined */
  topSkills?: SectionView;
}

/** 判断 data 中某 key 是否有可渲染的数组数据 */
function hasSectionData(data: ResumeData, key: string): boolean {
  const v = (data as any)[key];
  return Array.isArray(v) && v.length > 0;
}

/** 收集 data 中所有自定义区块 key（保持对象插入顺序；排除无效 key 如幽灵 "undefined" 键） */
function collectCustomKeys(data: ResumeData): string[] {
  return Object.keys(data).filter(
    (k) => isValidSectionKey(k) && !NON_CUSTOM_KEYS.includes(k as any) && Array.isArray((data as any)[k])
  );
}

/**
 * 按布局回退默认 meta（无 meta 时使用）
 * 顺序与栏位逐字匹配改造前各模板的硬编码行为
 */
function fallbackSections(layout: string, customKeys: string[]): SectionMeta[] {
  const exp: SectionMeta = { key: 'experience', label: DEFAULT_LABELS.experience, type: 'experience', visible: true, column: 'main' };
  const edu: SectionMeta = { key: 'education', label: DEFAULT_LABELS.education, type: 'education', visible: true, column: 'main' };
  const skills: SectionMeta = { key: 'skills', label: DEFAULT_LABELS.skills, type: 'skills', visible: true, column: 'main' };
  const customs: SectionMeta[] = customKeys.map((k) => ({
    key: k,
    label: k,
    type: 'custom',
    visible: true,
    column: 'main',
  }));

  if (TWO_COLUMN_LAYOUTS.includes(layout)) {
    // 双栏：skills 默认在侧栏
    return [exp, edu, { ...skills, column: 'sidebar' }, ...customs];
  }
  if (layout === 'timeline') {
    // timeline：顺序 [exp, edu, skills, ...custom]，但 skills 会被抽到 topSkills
    return [exp, edu, skills, ...customs];
  }
  // 单栏标准组（single-column/card/minimal/banner）：skills 在 experience 前
  return [skills, exp, edu, ...customs];
}

/**
 * 合并校验：data 有数据但 meta 未列出的 section，追加默认 meta 项
 * 防止部分 meta 导致数据丢失
 */
function mergeMissingSections(data: ResumeData, meta: SectionMeta[], layout: string): SectionMeta[] {
  // 丢弃 key 无效的 meta 项（如序列化丢失 key 的幽灵项），防其进入主栏变成 "undefined" 分块
  const result = meta.filter((m) => isValidSectionKey(m.key));
  const listedKeys = new Set(result.map((m) => m.key));

  // 内置区块
  for (const key of ['experience', 'education', 'skills']) {
    if (!listedKeys.has(key) && hasSectionData(data, key)) {
      const fallback = fallbackSections(layout, []).find((m) => m.key === key)!;
      result.push(fallback);
    }
  }
  // 自定义区块
  for (const key of collectCustomKeys(data)) {
    if (!listedKeys.has(key) && hasSectionData(data, key)) {
      result.push({ key, label: key, type: 'custom', visible: true, column: 'main' });
    }
  }
  return result;
}

/**
 * 构建模板可消费的区块上下文
 * 排序 / 过滤 / 分栏复杂度集中在此，模板只做遍历 + 按 type 分派
 */
function buildSectionContext(data: ResumeData, layout: string): SectionContext {
  const customKeys = collectCustomKeys(data);

  // 1. 取 meta（有则合并校验，无则回退默认）
  let sections: SectionMeta[];
  if (data.meta?.sections?.length) {
    sections = mergeMissingSections(data, data.meta.sections, layout);
  } else {
    sections = fallbackSections(layout, customKeys);
  }

  // 2. 过滤：有效 key + visible 且有数据 → SectionView
  const views: SectionView[] = sections
    .filter((m) => isValidSectionKey(m.key) && m.visible && hasSectionData(data, m.key))
    .map((m) => ({
      key: m.key,
      label: m.label,
      type: m.type,
      items: (data as any)[m.key] || [],
    }));

  // 3. 分栏
  if (layout === 'timeline') {
    // timeline 孤岛：skills 钉顶，main 只含其余类型
    const skillsIdx = views.findIndex((v) => v.type === 'skills');
    const topSkills = skillsIdx >= 0 ? views.splice(skillsIdx, 1)[0] : undefined;
    return { mainSections: views, sidebarSections: [], topSkills };
  }

  if (TWO_COLUMN_LAYOUTS.includes(layout)) {
    return {
      mainSections: views.filter((v) => {
        const m = sections.find((s) => s.key === v.key);
        return !m || m.column !== 'sidebar';
      }),
      sidebarSections: views.filter((v) => {
        const m = sections.find((s) => s.key === v.key);
        return m?.column === 'sidebar';
      }),
    };
  }

  // 单栏：全部进 main
  return { mainSections: views, sidebarSections: [], topSkills: undefined };
}

/** 模板可消费的联系字段视图对象 */
interface ContactFieldView {
  key: string;
  label: string;
  icon: string;
  value: string;
}

/** 合并校验：contact 有值但配置未列出的 key，追加默认项（防用户 YAML 直接写 wechat 丢字段） */
function mergeMissingContactFields(
  contact: Record<string, any>,
  config: ContactFieldMeta[]
): ContactFieldMeta[] {
  const result = [...config];
  const listed = new Set(config.map((f) => f.key));
  for (const key of Object.keys(contact)) {
    if (!listed.has(key)) {
      const raw = contact[key];
      if (raw !== undefined && raw !== null && String(raw).trim()) {
        result.push({ key, label: key, icon: '', visible: true, format: 'plain' });
      }
    }
  }
  return result;
}

/**
 * 构建模板可消费的联系字段视图
 * 取 meta.contactFields（有则合并校验，无则默认 6 字段），过滤 visible 且有非空值，应用 format
 */
function buildContactFields(data: ResumeData): ContactFieldView[] {
  const contact = (data.basics?.contact || {}) as Record<string, any>;
  let config: ContactFieldMeta[];
  if (data.meta?.contactFields?.length) {
    config = mergeMissingContactFields(contact, data.meta.contactFields);
  } else {
    config = mergeMissingContactFields(contact, DEFAULT_CONTACT_FIELDS);
  }

  const views: ContactFieldView[] = [];
  for (const f of config) {
    if (!f.visible) continue;
    const raw = contact[f.key];
    if (raw === undefined || raw === null || !String(raw).trim()) continue;
    let value = String(raw);
    if (f.format === 'github' && !value.startsWith('http')) {
      value = `github.com/${value}`;
    }
    views.push({ key: f.key, label: f.label, icon: f.icon || '', value });
  }
  return views;
}

/**
 * 渲染简历 HTML
 * @param data 简历数据
 * @param options 渲染选项（布局、主题等）
 * @returns 完整的 HTML 字符串
 */
export function renderHTML(data: ResumeData, options: RenderOptions): string {
  const { layout, theme: themeName, customThemesDir, customLayoutsDir } = options;

  // 1. 加载主题
  const theme = loadTheme(themeName, customThemesDir);

  // 2. 确定模板路径
  let templateDir: string;
  const customLayoutPath = customLayoutsDir ? join(customLayoutsDir, layout) : null;

  if (customLayoutPath && existsSync(customLayoutPath)) {
    templateDir = customLayoutPath;
  } else {
    templateDir = join(getBuiltinTemplatesDir(), layout);
    if (!existsSync(templateDir)) {
      throw new Error(`布局 "${layout}" 不存在。可用布局: ${listLayouts(customLayoutsDir).join(', ')}`);
    }
  }

  // 3. 配置 Nunjucks + 自定义过滤器
  // 多 search path：布局模板目录优先，共享 partials 目录次之（含自定义布局也复用内置 partials）
  const partialsDir = join(getBuiltinTemplatesDir(), '_partials');
  const env = nunjucks.configure([templateDir, partialsDir], {
    autoescape: true,
    noCache: true,
  });

  // 加粗标记过滤器：先 HTML 转义防 XSS，再将 **文字** 转为 <strong>文字</strong>
  // autoescape 开启下需返回 SafeString，否则 <strong> 会被二次转义
  env.addFilter('bold', (text: any) => {
    if (text === null || text === undefined) return '';
    const escaped = String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const withBold = escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    return new nunjucks.runtime.SafeString(withBold);
  });

  // 4. 读取布局专属 CSS
  const layoutCSSPath = join(templateDir, 'layout.css');
  let layoutCSS = '';
  if (existsSync(layoutCSSPath)) {
    layoutCSS = readFileSync(layoutCSSPath, 'utf-8');
  }

  // 5. 渲染模板
  const themeCSS = themeToCSS(theme);
  const sectionCtx = buildSectionContext(data, layout);
  const contactFields = buildContactFields(data);
  // card/banner 用内联 span 容器，其余用 ul.contact-list（规避 {% set %} 作用域风险，由 renderer 直接传入）
  const contactInline = layout === 'card' || layout === 'banner';
  const bodyHTML = env.render('layout.njk', {
    resume: data,
    theme,
    mainSections: sectionCtx.mainSections,
    sidebarSections: sectionCtx.sidebarSections,
    topSkills: sectionCtx.topSkills,
    contactFields,
    contactInline,
  });

  // 6. 组装 body class（bullet 风格 + sidebar 风格）
  const style = theme.style || {};
  const bodyClasses = [
    `bullet-${style.bulletStyle || 'circle'}`,
    `sidebar-${style.sidebarStyle || 'gradient'}`,
  ].join(' ');

  // 7. 组装完整 HTML
  const fullHTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.basics.name} - ${data.basics.title || '简历'}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;700&family=Noto+Serif+SC:wght@400;700&display=swap" rel="stylesheet">
  <style>
    /* 基础排版 */
    ${BASE_CSS}

    /* 主题变量 */
    ${themeCSS}

    /* 布局样式 */
    ${layoutCSS}

    /* 打印样式 */
    @media print {
      @page {
        size: A4;
        margin: 0;
      }
      html, body {
        margin: 0;
        padding: 0;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .resume {
        break-inside: avoid;
        width: 100%;
      }
      .resume h2 {
        break-after: avoid;
      }
      .resume .entry {
        break-inside: avoid;
      }
      .resume .sidebar,
      .resume .header {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  </style>
</head>
<body class="${bodyClasses}">
  ${bodyHTML}
</body>
</html>`;

  return fullHTML;
}
