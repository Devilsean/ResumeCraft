/**
 * 简历数据状态管理
 * 管理简历内容、布局、主题，以及与后端的通信
 * 支持自动保存到 localStorage + 恢复
 */

import { defineStore } from 'pinia';
import { reactive, ref, computed, watch, nextTick } from 'vue';
import { isValidSectionKey } from '../../core/schema.js';

const STORAGE_KEY = 'resumecraft-data';
const STORAGE_VERSION = 2;

/** 双栏布局集合 — column 字段仅对这些布局生效 */
const TWO_COLUMN_LAYOUTS = ['two-column', 'sidebar', 'skillbar'];

/** 默认区块标题（与后端 renderer fallback 一致） */
const DEFAULT_LABELS: Record<string, string> = {
  experience: '工作经历',
  education: '教育背景',
  skills: '技能',
};

/** 联系方式默认字段配置（与后端 renderer DEFAULT_CONTACT_FIELDS 一致） */
const DEFAULT_CONTACT_FIELDS: ContactFieldMeta[] = [
  { key: 'email',    label: '邮箱',     icon: '✉', visible: true, format: 'plain'  },
  { key: 'phone',    label: '电话',     icon: '☎', visible: true, format: 'plain'  },
  { key: 'github',   label: 'GitHub',   icon: '⌘', visible: true, format: 'github' },
  { key: 'website',  label: '网站',     icon: '◉', visible: true, format: 'plain'  },
  { key: 'linkedin', label: 'LinkedIn', icon: '◎', visible: true, format: 'plain'  },
  { key: 'location', label: '所在地',   icon: '▸', visible: true, format: 'plain'  },
];

export type SectionType = 'experience' | 'education' | 'skills' | 'custom';
export type SectionColumn = 'main' | 'sidebar';

export interface SectionMeta {
  key: string;
  label: string;
  type: SectionType;
  visible: boolean;
  column: SectionColumn;
}

export interface ContactFieldMeta {
  key: string;
  label: string;
  icon?: string;
  visible: boolean;
  format?: 'plain' | 'github';
}

export interface ExperienceGroup {
  name: string;
  highlights: string[];
}

export interface Contact {
  email?: string;
  phone?: string;
  github?: string;
  website?: string;
  location?: string;
  linkedin?: string;
  [key: string]: string | undefined;
}

export interface Basics {
  name: string;
  title?: string;
  photo?: string;
  contact?: Contact;
  summary?: string;
}

export interface Entry {
  company?: string;
  position?: string;
  period?: string;
  url?: string;
  highlights?: string[];
  groups?: ExperienceGroup[];
  school?: string;
  degree?: string;
  name?: string;
  description?: string;
  year?: string;
  [key: string]: any;
}

export interface SkillGroup {
  category: string;
  items: string;
}

export interface CustomSection {
  key: string;
  label: string;
  entries: Entry[];
}

/** 需要持久化的完整状态 */
interface PersistedState {
  basics: Basics;
  experience: Entry[];
  education: Entry[];
  skills: SkillGroup[];
  customSections: CustomSection[];
  /** 区块管理配置（仅用户自定义后存在） */
  meta?: { sections?: SectionMeta[]; contactFields?: ContactFieldMeta[] };
  metaDirty: boolean;
  contactDirty: boolean;
  layout: string;
  theme: string;
  primaryColor: string;
  fontSize: number;
  spacingLine: number;
  spacingSection: number;
  spacingItem: number;
}

/** 单份简历文档 */
interface ResumeDoc {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  data: PersistedState;
}

/** 多文档容器（取代原单个 PersistedState） */
interface ResumeStore {
  version: number;
  resumes: ResumeDoc[];
  currentId: string;
}

export const useResumeStore = defineStore('resume', () => {
  // ── 简历内容 ──
  const basics = reactive<Basics>({
    name: '',
    title: '',
    photo: '',
    contact: {
      email: '',
      phone: '',
      github: '',
      website: '',
      linkedin: '',
      location: '',
    },
    summary: '',
  });

  const experience = reactive<Entry[]>([]);
  const education = reactive<Entry[]>([]);
  const skills = reactive<SkillGroup[]>([]);
  const customSections = reactive<CustomSection[]>([]);

  // ── 区块管理（顺序/名称/显隐/跨栏）──
  // customizedMeta 仅在用户自定义后（metaDirty=true）有值；否则用 deriveDefaultMeta 按当前布局推导
  const customizedMeta = reactive<{ sections: SectionMeta[] }>({ sections: [] });
  const metaDirty = ref(false);

  // ── 联系方式字段管理（增删/标签/图标/显隐）──
  const customizedContact = reactive<ContactFieldMeta[]>([]);
  const contactDirty = ref(false);

  // ── 样式选项 ──
  const layout = ref('two-column');
  const theme = ref('professional');
  const primaryColor = ref('#2563EB');
  const fontSize = ref(14);
  const spacingLine = ref(1.6);
  const spacingSection = ref(24);
  const spacingItem = ref(16);

  // ── 可用选项（从后端动态获取，含中文名 + 主题默认主色/间距） ──
  const availableLayouts = ref<{ key: string; label: string }[]>([]);
  const availableThemes = ref<{
    key: string; label: string;
    primaryColor: string;
    spacing: { section: number; item: number; line: number };
  }[]>([]);

  // ── 预览状态 ──
  const previewHTML = ref('');
  const isLoading = ref(false);
  const isSaving = ref(false);
  const renderError = ref('');
  const pageCount = ref(1);

  // ── 多简历文档管理 ──
  const resumes = ref<ResumeDoc[]>([]);
  const currentId = ref<string>('');
  // 切换简历期间暂停自动保存 watch，防把切换中的中间态写回文档
  const isSwitching = ref(false);
  // 保存状态提示：idle / saving / saved
  const saveStatus = ref<'idle' | 'saving' | 'saved'>('idle');
  let saveStatusTimer: ReturnType<typeof setTimeout> | null = null;

  /** 当前简历文档（可能为 undefined，调用方需防空） */
  const currentResume = computed<ResumeDoc | undefined>(() =>
    resumes.value.find((r) => r.id === currentId.value)
  );

  /** 下拉用的精简列表 */
  const resumeList = computed(() =>
    resumes.value.map((r) => ({ id: r.id, name: r.name, updatedAt: r.updatedAt }))
  );

  /** 生成文档 id */
  function genId(): string {
    return 'doc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  }

  /** 标记保存状态：saving → saved → idle */
  function markSaved() {
    if (saveStatusTimer) clearTimeout(saveStatusTimer);
    saveStatus.value = 'saved';
    saveStatusTimer = setTimeout(() => {
      saveStatus.value = 'idle';
    }, 1500);
  }

  // ── 操作方法 ──

  /** 添加工作经历 */
  function addExperience() {
    experience.push({ company: '', position: '', period: '', highlights: [''] });
  }

  /** 删除工作经历 */
  function removeExperience(index: number) {
    experience.splice(index, 1);
  }

  /** 上移工作经历 */
  function moveExperienceUp(index: number) {
    if (index > 0) {
      const item = experience.splice(index, 1)[0];
      experience.splice(index - 1, 0, item);
    }
  }

  /** 下移工作经历 */
  function moveExperienceDown(index: number) {
    if (index < experience.length - 1) {
      const item = experience.splice(index, 1)[0];
      experience.splice(index + 1, 0, item);
    }
  }

  /** 添加工作亮点 */
  function addHighlight(entryIndex: number) {
    if (!experience[entryIndex].highlights) {
      experience[entryIndex].highlights = [];
    }
    experience[entryIndex].highlights!.push('');
  }

  /** 删除工作亮点 */
  function removeHighlight(entryIndex: number, highlightIndex: number) {
    experience[entryIndex].highlights?.splice(highlightIndex, 1);
  }

  /** 添加教育背景 */
  function addEducation() {
    education.push({ school: '', degree: '', period: '' });
  }

  /** 删除教育背景 */
  function removeEducation(index: number) {
    education.splice(index, 1);
  }

  /** 添加技能组 */
  function addSkillGroup() {
    skills.push({ category: '', items: '' });
  }

  /** 删除技能组 */
  function removeSkillGroup(index: number) {
    skills.splice(index, 1);
  }

  // ── 自定义区块操作 ──

  /** 生成唯一的自定义区块 key（已存在则追加数字后缀） */
  function uniqueCustomKey(base: string): string {
    const existing = new Set(customSections.map((s) => s.key));
    if (!existing.has(base)) return base;
    let i = 2;
    while (existing.has(`${base}_${i}`)) i++;
    return `${base}_${i}`;
  }

  /** 添加自定义区块（key 创建时生成一次，此后永不变） */
  function addCustomSection(key: string, label: string) {
    // 入口校验：key 无效时用 label 兜底生成，仍无效则放弃添加
    // 防 key 为 undefined 经 toJSON 强转为 data["undefined"] 幽灵键
    let finalKey = key;
    if (!isValidSectionKey(finalKey)) {
      finalKey = label.trim().replace(/\s+/g, '_').toLowerCase();
    }
    if (!isValidSectionKey(finalKey)) return;
    finalKey = uniqueCustomKey(finalKey);
    customSections.push({ key: finalKey, label, entries: [{ name: '', description: '' }] });
    // 若已进入自定义模式，同步追加 meta 项
    if (metaDirty.value) {
      customizedMeta.sections.push({
        key: finalKey,
        label,
        type: 'custom',
        visible: true,
        column: 'main',
      });
    }
  }

  /** 删除自定义区块（同步删除 meta 项） */
  function removeCustomSection(index: number) {
    const removedKey = customSections[index]?.key;
    customSections.splice(index, 1);
    if (metaDirty.value && removedKey) {
      const mi = customizedMeta.sections.findIndex((s) => s.key === removedKey);
      if (mi >= 0) customizedMeta.sections.splice(mi, 1);
    }
  }

  /** 给自定义区块添加条目 */
  function addCustomEntry(sectionIndex: number) {
    customSections[sectionIndex].entries.push({ name: '', description: '' });
  }

  /** 删除自定义区块条目 */
  function removeCustomEntry(sectionIndex: number, entryIndex: number) {
    customSections[sectionIndex].entries.splice(entryIndex, 1);
  }

  /** 添加自定义区块条目的亮点 */
  function addCustomHighlight(sectionIndex: number, entryIndex: number) {
    const entry = customSections[sectionIndex].entries[entryIndex];
    if (!entry.highlights) entry.highlights = [];
    entry.highlights.push('');
  }

  /** 删除自定义区块条目的亮点 */
  function removeCustomHighlight(sectionIndex: number, entryIndex: number, highlightIndex: number) {
    customSections[sectionIndex].entries[entryIndex].highlights?.splice(highlightIndex, 1);
  }

  // ── 区块管理（meta）──

  /**
   * 按当前布局推导默认 meta（与后端 renderer fallback 一致）
   * 仅用于 UI 显示与首次自定义时的初始化，不 emit 给后端
   */
  function deriveDefaultMeta(): SectionMeta[] {
    const isTwoCol = TWO_COLUMN_LAYOUTS.includes(layout.value);
    const exp: SectionMeta = { key: 'experience', label: DEFAULT_LABELS.experience, type: 'experience', visible: true, column: 'main' };
    const edu: SectionMeta = { key: 'education', label: DEFAULT_LABELS.education, type: 'education', visible: true, column: 'main' };
    const skillsCol: SectionColumn = isTwoCol ? 'sidebar' : 'main';
    const skills: SectionMeta = { key: 'skills', label: DEFAULT_LABELS.skills, type: 'skills', visible: true, column: skillsCol };
    const customs: SectionMeta[] = customSections
      .filter((cs) => isValidSectionKey(cs.key))
      .map((cs) => ({
        key: cs.key,
        label: cs.label,
        type: 'custom' as SectionType,
        visible: true,
        column: 'main' as SectionColumn,
      }));

    if (layout.value === 'timeline') {
      return [exp, edu, skills, ...customs];
    }
    if (isTwoCol) {
      return [exp, edu, skills, ...customs];
    }
    // 单栏标准组：skills 在前
    return [skills, exp, edu, ...customs];
  }

  /** UI 消费的只读 meta 视图 */
  const metaSections = computed<SectionMeta[]>(() =>
    metaDirty.value ? customizedMeta.sections : deriveDefaultMeta()
  );

  /** 首次编辑时把默认 meta 固化为可变副本 */
  function ensureMetaDirty() {
    if (!metaDirty.value) {
      customizedMeta.sections = deriveDefaultMeta().map((s) => ({ ...s }));
      metaDirty.value = true;
    }
  }

  /** 上移区块 */
  function moveSectionUp(index: number) {
    ensureMetaDirty();
    if (index > 0) {
      const item = customizedMeta.sections.splice(index, 1)[0];
      customizedMeta.sections.splice(index - 1, 0, item);
    }
  }

  /** 下移区块 */
  function moveSectionDown(index: number) {
    ensureMetaDirty();
    if (index < customizedMeta.sections.length - 1) {
      const item = customizedMeta.sections.splice(index, 1)[0];
      customizedMeta.sections.splice(index + 1, 0, item);
    }
  }

  /** 修改区块显示名（自定义区块同步 customSections.label） */
  function setSectionLabel(key: string, label: string) {
    ensureMetaDirty();
    const meta = customizedMeta.sections.find((s) => s.key === key);
    if (meta) meta.label = label;
    const cs = customSections.find((s) => s.key === key);
    if (cs) cs.label = label;
  }

  /** 切换区块显隐 */
  function toggleSectionVisible(key: string) {
    ensureMetaDirty();
    const meta = customizedMeta.sections.find((s) => s.key === key);
    if (meta) meta.visible = !meta.visible;
  }

  /** 切换区块栏位（仅双栏布局有意义） */
  function setSectionColumn(key: string, column: SectionColumn) {
    ensureMetaDirty();
    const meta = customizedMeta.sections.find((s) => s.key === key);
    if (meta) meta.column = column;
  }

  /** 重置为默认（清空自定义，重新按布局推导） */
  function resetMeta() {
    customizedMeta.sections.splice(0, customizedMeta.sections.length);
    metaDirty.value = false;
  }

  // ── 联系方式字段管理 ──

  /** 合并：contact 有值但配置未列出的 key，追加默认项（防丢字段） */
  function mergeMissingContactKeys(base: ContactFieldMeta[]): ContactFieldMeta[] {
    const result = [...base];
    const listed = new Set(base.map((f) => f.key));
    const contact = basics.contact || {};
    for (const key of Object.keys(contact)) {
      if (!listed.has(key)) {
        const v = contact[key];
        if (v !== undefined && v !== null && String(v).trim()) {
          result.push({ key, label: key, icon: '', visible: true, format: 'plain' });
        }
      }
    }
    return result;
  }

  /** UI 消费的只读联系字段视图 */
  const contactFields = computed<ContactFieldMeta[]>(() => {
    const base = contactDirty.value ? customizedContact : DEFAULT_CONTACT_FIELDS;
    return mergeMissingContactKeys(base);
  });

  /** 首次编辑时把默认配置固化为可变副本 */
  function ensureContactDirty() {
    if (!contactDirty.value) {
      customizedContact.splice(0, customizedContact.length, ...mergeMissingContactKeys(DEFAULT_CONTACT_FIELDS).map((f) => ({ ...f })));
      contactDirty.value = true;
    }
  }

  /** 生成唯一的联系字段 key */
  function uniqueContactKey(base: string): string {
    const existing = new Set(Object.keys(basics.contact || {}));
    if (!existing.has(base)) return base;
    let i = 2;
    while (existing.has(`${base}_${i}`)) i++;
    return `${base}_${i}`;
  }

  /** 添加联系字段（同时建数据键） */
  function addContactField(key: string, label: string) {
    ensureContactDirty();
    const finalKey = uniqueContactKey(key);
    if (!basics.contact) basics.contact = {};
    basics.contact[finalKey] = '';
    customizedContact.push({ key: finalKey, label, icon: '', visible: true, format: 'plain' });
  }

  /** 删除联系字段（同时删数据键） */
  function removeContactField(index: number) {
    ensureContactDirty();
    const k = customizedContact[index]?.key;
    customizedContact.splice(index, 1);
    if (k && basics.contact) delete basics.contact[k];
  }

  /** 上移联系字段 */
  function moveContactFieldUp(index: number) {
    ensureContactDirty();
    if (index > 0) {
      const item = customizedContact.splice(index, 1)[0];
      customizedContact.splice(index - 1, 0, item);
    }
  }

  /** 下移联系字段 */
  function moveContactFieldDown(index: number) {
    ensureContactDirty();
    if (index < customizedContact.length - 1) {
      const item = customizedContact.splice(index, 1)[0];
      customizedContact.splice(index + 1, 0, item);
    }
  }

  /** 修改联系字段标签 */
  function setContactFieldLabel(index: number, label: string) {
    ensureContactDirty();
    if (customizedContact[index]) customizedContact[index].label = label;
  }

  /** 修改联系字段图标 */
  function setContactFieldIcon(index: number, icon: string) {
    ensureContactDirty();
    if (customizedContact[index]) customizedContact[index].icon = icon;
  }

  /** 切换联系字段显隐 */
  function toggleContactFieldVisible(index: number) {
    ensureContactDirty();
    if (customizedContact[index]) customizedContact[index].visible = !customizedContact[index].visible;
  }

  /** 重置联系字段为默认 */
  function resetContact() {
    customizedContact.splice(0, customizedContact.length);
    contactDirty.value = false;
  }

  // ── 经历产出分组（嵌套层）──

  /** 添加产出分组（首次自动迁入平铺 highlights，避免内容"消失"） */
  function addExperienceGroup(entryIndex: number) {
    const e = experience[entryIndex];
    if (!e.groups) e.groups = [];
    if (e.groups.length === 0 && e.highlights?.length) {
      const migrated = e.highlights.filter((h) => h.trim());
      if (migrated.length) {
        e.groups.push({ name: '亮点', highlights: migrated });
        e.highlights = [''];
        return;
      }
    }
    e.groups.push({ name: '', highlights: [''] });
  }

  /** 删除产出分组 */
  function removeExperienceGroup(entryIndex: number, groupIndex: number) {
    experience[entryIndex].groups?.splice(groupIndex, 1);
  }

  /** 上移产出分组 */
  function moveExperienceGroupUp(entryIndex: number, groupIndex: number) {
    const groups = experience[entryIndex].groups;
    if (groups && groupIndex > 0) {
      const item = groups.splice(groupIndex, 1)[0];
      groups.splice(groupIndex - 1, 0, item);
    }
  }

  /** 下移产出分组 */
  function moveExperienceGroupDown(entryIndex: number, groupIndex: number) {
    const groups = experience[entryIndex].groups;
    if (groups && groupIndex < groups.length - 1) {
      const item = groups.splice(groupIndex, 1)[0];
      groups.splice(groupIndex + 1, 0, item);
    }
  }

  /** 给产出分组添加亮点 */
  function addExperienceGroupHighlight(entryIndex: number, groupIndex: number) {
    const group = experience[entryIndex].groups?.[groupIndex];
    if (group) group.highlights.push('');
  }

  /** 删除产出分组的亮点 */
  function removeExperienceGroupHighlight(entryIndex: number, groupIndex: number, highlightIndex: number) {
    experience[entryIndex].groups?.[groupIndex].highlights.splice(highlightIndex, 1);
  }

  // ── 数据序列化 ──

  /** 导出为后端需要的 JSON 结构 */
  function toJSON() {
    const data: any = {
      basics: { ...basics },
      experience: experience.map(e => ({
        ...e,
        highlights: e.highlights?.filter(h => h.trim()),
        groups: e.groups?.map(g => ({
          name: g.name,
          highlights: g.highlights?.filter((h: string) => h.trim()),
        })).filter(g => g.name.trim() || g.highlights.length),
      })),
      education: education.map(e => ({ ...e })),
      skills: skills
        .filter(s => s.category.trim())
        .map(s => ({
          category: s.category,
          items: s.items.split(/[,，、]/).map((i: string) => i.trim()).filter(Boolean),
        })),
    };

    // 添加自定义区块（跳过无效 key，不产出 data["undefined"] 幽灵键）
    for (const section of customSections) {
      if (!isValidSectionKey(section.key)) continue;
      if (section.entries.length > 0) {
        data[section.key] = section.entries.map(e => ({
          ...e,
          highlights: e.highlights?.filter((h: string) => h.trim()),
        }));
      }
    }

    // emit meta：sections 始终输出（含 label，保证后端用 label 而非 key；并防 undefined key 项）
    // contactFields 仅在用户自定义后输出
    const sections = metaSections.value
      .filter((s) => isValidSectionKey(s.key))
      .map((s) => ({ ...s }));
    if (sections.length || contactDirty.value) {
      data.meta = {};
      if (sections.length) data.meta.sections = sections;
      if (contactDirty.value) data.meta.contactFields = customizedContact.map(f => ({ ...f }));
    }

    return data;
  }

  /** 从 JSON 加载数据 */
  function fromJSON(data: any) {
    if (data.basics) {
      Object.assign(basics, data.basics);
      if (!basics.contact) {
        basics.contact = { email: '', phone: '', github: '', website: '', linkedin: '', location: '' };
      }
    }
    if (data.experience) {
      experience.splice(0, experience.length, ...data.experience);
    }
    if (data.education) {
      education.splice(0, education.length, ...data.education);
    }
    if (data.skills) {
      skills.splice(0, skills.length, ...data.skills.map((s: any) => ({
        category: s.category,
        items: Array.isArray(s.items) ? s.items.join('、') : s.items,
      })));
    }

    // 加载自定义区块（meta 不属于自定义区块，排除；跳过无效 key，丢弃幽灵 "undefined" 键）
    const builtinKeys = ['basics', 'experience', 'education', 'skills', 'meta'];
    customSections.splice(0, customSections.length);
    for (const [key, value] of Object.entries(data)) {
      if (!builtinKeys.includes(key) && isValidSectionKey(key) && Array.isArray(value)) {
        customSections.push({
          key,
          label: sectionKeyToLabel(key),
          entries: value as Entry[],
        });
      }
    }

    // 加载区块管理配置
    customizedMeta.sections.splice(0, customizedMeta.sections.length);
    if (Array.isArray(data.meta?.sections) && data.meta.sections.length > 0) {
      // 过滤掉 key 无效的 meta 项（如序列化丢失 key 的幽灵项）
      const validSections = data.meta.sections.filter((s: any) => isValidSectionKey(s.key));
      // 合并校验：data 有数据但 meta 未列出的 section 追加默认项，防部分 meta 丢数据
      const listed = new Set(validSections.map((s: any) => s.key));
      const merged: SectionMeta[] = validSections.map((s: any) => ({ ...s }));
      const pushMissing = (key: string, type: SectionType, label: string) => {
        if (!listed.has(key)) {
          const arr = (data as any)[key];
          if (Array.isArray(arr) && arr.length > 0) {
            merged.push({ key, label, type, visible: true, column: 'main' });
          }
        }
      };
      pushMissing('experience', 'experience', DEFAULT_LABELS.experience);
      pushMissing('education', 'education', DEFAULT_LABELS.education);
      pushMissing('skills', 'skills', DEFAULT_LABELS.skills);
      for (const cs of customSections) {
        if (!listed.has(cs.key)) {
          merged.push({ key: cs.key, label: cs.label, type: 'custom', visible: true, column: 'main' });
        }
      }
      customizedMeta.sections.splice(0, 0, ...merged);
      metaDirty.value = true;
    } else {
      metaDirty.value = false;
    }

    // 加载联系字段配置
    customizedContact.splice(0, customizedContact.length);
    if (Array.isArray(data.meta?.contactFields) && data.meta.contactFields.length > 0) {
      customizedContact.splice(0, 0, ...data.meta.contactFields.map((f: any) => ({ ...f })));
      contactDirty.value = true;
    } else {
      contactDirty.value = false;
    }
  }

  /** 将 key 转为可读标签 */
  function sectionKeyToLabel(key: string): string {
    const knownLabels: Record<string, string> = {
      projects: '项目经历',
      certifications: '证书资质',
      publications: '发表论文',
      awards: '获奖经历',
      volunteer: '志愿经历',
      languages: '语言能力',
      interests: '兴趣爱好',
    };
    return knownLabels[key] || key;
  }

  // ── 持久化 ──

  /** 收集当前完整状态 */
  function collectState(): PersistedState {
    const meta: PersistedState['meta'] = {};
    // sections 始终持久化（用 metaSections 视图，含 label；过滤无效 key，清洁幽灵项）
    const sections = metaSections.value
      .filter((s) => isValidSectionKey(s.key))
      .map((s) => ({ ...s }));
    if (sections.length) meta.sections = sections;
    if (contactDirty.value) meta.contactFields = customizedContact.map(f => ({ ...f }));
    return {
      basics: { ...basics, contact: basics.contact ? { ...basics.contact } : undefined },
      experience: experience.map(e => ({
        ...e,
        highlights: e.highlights ? [...e.highlights] : undefined,
        groups: e.groups ? e.groups.map(g => ({ name: g.name, highlights: [...g.highlights] })) : undefined,
      })),
      education: education.map(e => ({ ...e })),
      skills: skills.map(s => ({ ...s })),
      customSections: customSections
        .filter((s) => isValidSectionKey(s.key))
        .map(s => ({
          key: s.key,
          label: s.label,
          entries: s.entries.map(e => ({ ...e, highlights: e.highlights ? [...e.highlights] : undefined })),
        })),
      meta: (meta.sections || meta.contactFields) ? meta : undefined,
      metaDirty: metaDirty.value,
      contactDirty: contactDirty.value,
      layout: layout.value,
      theme: theme.value,
      primaryColor: primaryColor.value,
      fontSize: fontSize.value,
      spacingLine: spacingLine.value,
      spacingSection: spacingSection.value,
      spacingItem: spacingItem.value,
    };
  }

  /** 从状态恢复 */
  function applyState(state: PersistedState) {
    Object.assign(basics, state.basics);
    if (!basics.contact) {
      basics.contact = { email: '', phone: '', github: '', website: '', linkedin: '', location: '' };
    }
    experience.splice(0, experience.length, ...state.experience);
    education.splice(0, education.length, ...state.education);
    skills.splice(0, skills.length, ...state.skills);
    // 恢复时丢弃无效 key 的自定义区块（清洁持久化的幽灵数据）
    customSections.splice(0, customSections.length, ...state.customSections.filter((s) => isValidSectionKey(s.key)));
    customizedMeta.sections.splice(0, customizedMeta.sections.length);
    if (state.metaDirty && state.meta?.sections?.length) {
      customizedMeta.sections.splice(0, 0, ...state.meta.sections
        .filter((s: SectionMeta) => isValidSectionKey(s.key))
        .map((s: SectionMeta) => ({ ...s })));
      metaDirty.value = true;
    } else {
      metaDirty.value = false;
    }
    customizedContact.splice(0, customizedContact.length);
    if (state.contactDirty && state.meta?.contactFields?.length) {
      customizedContact.splice(0, 0, ...state.meta.contactFields.map((f: ContactFieldMeta) => ({ ...f })));
      contactDirty.value = true;
    } else {
      contactDirty.value = false;
    }
    layout.value = state.layout;
    theme.value = state.theme;
    primaryColor.value = state.primaryColor;
    fontSize.value = state.fontSize;
    spacingLine.value = state.spacingLine ?? 1.6;
    spacingSection.value = state.spacingSection ?? 24;
    spacingItem.value = state.spacingItem ?? 16;
  }

  /** 保存到 localStorage（更新当前文档的 data 并写整个容器） */
  function saveToStorage() {
    try {
      const doc = resumes.value.find((r) => r.id === currentId.value);
      if (doc) {
        doc.data = collectState();
        doc.updatedAt = Date.now();
      }
      saveContainer();
      markSaved();
    } catch (err) {
      console.error('保存失败:', err);
    }
  }

  /** 写整个多文档容器到 localStorage */
  function saveContainer() {
    const container: ResumeStore = {
      version: STORAGE_VERSION,
      resumes: resumes.value,
      currentId: currentId.value,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(container));
  }

  /**
   * 从 localStorage 读取多文档容器，含旧格式迁移：
   * - 旧单文档（顶层有 basics）→ 包成第一份简历
   * - 新容器格式 → 直接用，并对每个 doc.data 跑 spacing 兜底
   * - 无数据 → null
   */
  function loadContainer(): ResumeStore | null {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }

    // 旧单文档格式：顶层有 basics
    if (parsed && parsed.basics) {
      const now = Date.now();
      const id = genId();
      migrateDocSpacing(parsed as PersistedState);
      const container: ResumeStore = {
        version: STORAGE_VERSION,
        resumes: [{
          id,
          name: parsed.basics.name?.trim() || '我的简历',
          createdAt: now,
          updatedAt: now,
          data: parsed as PersistedState,
        }],
        currentId: id,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(container));
      return container;
    }

    // 新容器格式
    if (parsed && parsed.version && Array.isArray(parsed.resumes)) {
      // 对每个文档兜底 spacing 字段
      for (const doc of parsed.resumes) {
        if (doc.data) migrateDocSpacing(doc.data);
      }
      return parsed as ResumeStore;
    }

    return null;
  }

  /** 单份文档的 spacing 兜底：缺字段时从该文档 theme 取主题默认值补 */
  function migrateDocSpacing(data: PersistedState) {
    if (data.spacingLine !== undefined) return;
    const t = availableThemes.value.find((x) => x.key === data.theme);
    if (t) {
      data.spacingLine = t.spacing.line;
      data.spacingSection = t.spacing.section;
      data.spacingItem = t.spacing.item;
    } else {
      data.spacingLine = 1.6;
      data.spacingSection = 24;
      data.spacingItem = 16;
    }
  }

  /** 从 localStorage 恢复（多文档容器） */
  function loadFromStorage(): boolean {
    const container = loadContainer();
    if (!container || !container.resumes.length) return false;
    resumes.value = container.resumes;
    currentId.value = container.currentId && container.resumes.some((r) => r.id === container.currentId)
      ? container.currentId
      : container.resumes[0].id;
    const doc = resumes.value.find((r) => r.id === currentId.value);
    if (doc) applyState(doc.data);
    return true;
  }

  /** 生成空白 PersistedState（新建空白简历用） */
  function emptyPersistedState(): PersistedState {
    return {
      basics: {
        name: '', title: '', photo: '',
        contact: { email: '', phone: '', github: '', website: '', linkedin: '', location: '' },
        summary: '',
      },
      experience: [],
      education: [],
      skills: [],
      customSections: [],
      metaDirty: false,
      contactDirty: false,
      layout: 'two-column',
      theme: 'professional',
      primaryColor: '#2563EB',
      fontSize: 14,
      spacingLine: 1.6,
      spacingSection: 24,
      spacingItem: 16,
    };
  }

  /** 清除本地存储（全部） */
  function clearStorage() {
    localStorage.removeItem(STORAGE_KEY);
  }

  // ── 多简历 CRUD ──

  /**
   * 新建简历并切换为当前
   * @param fromExample true=从内置示例数据创建，false=空白
   */
  async function createResume(name: string, fromExample: boolean) {
    // 构造新文档 data 期间暂停自动保存，防 fromJSON/collectState 触发写回旧当前简历
    isSwitching.value = true;
    let data: PersistedState;
    if (fromExample) {
      try {
        const res = await fetch('/api/example');
        const json = res.ok ? await res.json() : {};
        fromJSON(json);
        data = collectState();
      } catch {
        data = emptyPersistedState();
      }
    } else {
      data = emptyPersistedState();
    }
    const now = Date.now();
    const doc: ResumeDoc = {
      id: genId(),
      name: name.trim() || '新简历',
      createdAt: now,
      updatedAt: now,
      data,
    };
    resumes.value.push(doc);
    currentId.value = doc.id;
    applyState(doc.data);
    isSwitching.value = false;
    await fetchPreview();
    saveContainer();
    markSaved();
  }

  /** 切换当前简历（暂停自动保存防幽灵写入） */
  async function switchResume(id: string) {
    const doc = resumes.value.find((r) => r.id === id);
    if (!doc) return;
    isSwitching.value = true;
    applyState(doc.data);
    currentId.value = id;
    await fetchPreview();
    await nextTick();
    isSwitching.value = false;
  }

  /** 复制简历（深拷贝 data，独立编辑） */
  async function duplicateResume(id: string) {
    const doc = resumes.value.find((r) => r.id === id);
    if (!doc) return;
    // 深拷贝：优先 structuredClone，不可用则回退 JSON（纯数据结构均安全）
    let data: PersistedState;
    try {
      data = (typeof structuredClone === 'function')
        ? structuredClone(doc.data)
        : JSON.parse(JSON.stringify(doc.data));
    } catch {
      data = JSON.parse(JSON.stringify(doc.data));
    }
    const now = Date.now();
    const copy: ResumeDoc = {
      id: genId(),
      name: doc.name + ' 副本',
      createdAt: now,
      updatedAt: now,
      data,
    };
    resumes.value.push(copy);
    await switchResume(copy.id);
  }

  /** 重命名简历 */
  function renameResume(id: string, name: string) {
    const doc = resumes.value.find((r) => r.id === id);
    if (doc) {
      doc.name = name.trim() || doc.name;
      saveContainer();
    }
  }

  /** 删除简历（删当前则切到其余第一份，全删则建空白） */
  async function deleteResume(id: string) {
    const idx = resumes.value.findIndex((r) => r.id === id);
    if (idx < 0) return;
    resumes.value.splice(idx, 1);

    if (resumes.value.length === 0) {
      // 全删：建一份空白
      await createResume('我的简历', false);
      return;
    }
    if (currentId.value === id) {
      await switchResume(resumes.value[0].id);
    } else {
      saveContainer();
    }
  }

  /** 加载示例数据到当前简历（覆盖当前内容） */
  async function loadExampleData() {
    try {
      const res = await fetch('/api/example');
      if (res.ok) {
        const data = await res.json();
        fromJSON(data);
        await fetchPreview();
        saveToStorage();
      }
    } catch (err) {
      console.error('加载示例失败:', err);
    }
  }

  /** 清空当前简历内容（重置为空白，不影响其他简历） */
  async function clearAll() {
    applyState(emptyPersistedState());
    await fetchPreview();
    saveToStorage();
  }

  // ── 渲染 & 导出 ──

  /** 请求后端渲染预览 */
  async function fetchPreview() {
    isLoading.value = true;
    renderError.value = '';
    try {
      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: toJSON(),
          layout: layout.value,
          theme: theme.value,
          primaryColor: primaryColor.value,
          fontSize: fontSize.value,
          spacingLine: spacingLine.value,
          spacingSection: spacingSection.value,
          spacingItem: spacingItem.value,
        }),
      });
      if (res.ok) {
        previewHTML.value = await res.text();
        renderError.value = '';
      } else {
        renderError.value = '渲染失败，请稍后重试';
        previewHTML.value = '';
      }
    } catch (err) {
      console.error('渲染失败:', err);
      renderError.value = '渲染服务暂不可用，请重启应用';
      previewHTML.value = '';
    } finally {
      isLoading.value = false;
    }
  }

  /** 保存到服务端文件 */
  async function saveToFile() {
    isSaving.value = true;
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(collectState()),
      });
      if (res.ok) {
        const result = await res.json();
        console.log('已保存到:', result.path);
      }
    } catch (err) {
      console.error('保存文件失败:', err);
    } finally {
      isSaving.value = false;
    }
  }

  // ── 初始化 ──

  async function initialize() {
    // 1. 加载可用布局和主题
    try {
      const [layoutsRes, themesRes] = await Promise.all([
        fetch('/api/layouts'),
        fetch('/api/themes'),
      ]);
      if (layoutsRes.ok) availableLayouts.value = await layoutsRes.json();
      if (themesRes.ok) availableThemes.value = await themesRes.json();
    } catch (err) {
      console.error('加载选项失败:', err);
    }

    // 2. 优先从 localStorage 恢复（含旧单文档迁移），否则新建第一份示例简历
    const restored = loadFromStorage();
    if (!restored) {
      await createResume('我的简历', true);
    }

    // 3. 渲染初始预览
    await fetchPreview();

    // 4. 开启自动保存（仅监听内容相关字段，防抖 1 秒；切换简历期间跳过防幽灵写入）
    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    watch(
      [() => ({ ...basics }), () => [...experience], () => [...education], () => [...skills],
       () => [...customSections], () => customizedMeta.sections.map(s => ({ ...s })),
       () => customizedContact.map(f => ({ ...f })),
       layout, theme, primaryColor, fontSize,
       spacingLine, spacingSection, spacingItem],
      () => {
        if (isSwitching.value) return;
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          saveToStorage();
        }, 1000);
      },
      { deep: true },
    );
  }

  return {
    basics, experience, education, skills, customSections,
    metaSections, metaDirty,
    contactFields, contactDirty,
    layout, theme, primaryColor, fontSize,
    spacingLine, spacingSection, spacingItem,
    availableLayouts, availableThemes,
    previewHTML, isLoading, isSaving, renderError, pageCount,
    // 多简历管理
    resumes, currentId, currentResume, resumeList, saveStatus,
    createResume, switchResume, duplicateResume, renameResume, deleteResume,
    addExperience, removeExperience, moveExperienceUp, moveExperienceDown,
    addHighlight, removeHighlight,
    addEducation, removeEducation,
    addSkillGroup, removeSkillGroup,
    addCustomSection, removeCustomSection,
    addCustomEntry, removeCustomEntry,
    addCustomHighlight, removeCustomHighlight,
    addExperienceGroup, removeExperienceGroup,
    moveExperienceGroupUp, moveExperienceGroupDown,
    addExperienceGroupHighlight, removeExperienceGroupHighlight,
    moveSectionUp, moveSectionDown, setSectionLabel,
    toggleSectionVisible, setSectionColumn, resetMeta,
    addContactField, removeContactField,
    moveContactFieldUp, moveContactFieldDown,
    setContactFieldLabel, setContactFieldIcon,
    toggleContactFieldVisible, resetContact,
    toJSON, fromJSON, fetchPreview, saveToFile,
    initialize, saveToStorage, loadFromStorage, clearStorage,
    loadExampleData, clearAll,
  };
});
