<template>
  <div class="editor-form">
    <!-- 区块管理（顺序 / 名称 / 显隐 / 跨栏） -->
    <section class="form-section">
      <h3 class="section-header section-header-clickable" @click="showSectionManager = !showSectionManager">
        <span>区块管理</span>
        <span class="toggle-icon">{{ showSectionManager ? '▾' : '▸' }}</span>
      </h3>
      <div v-if="showSectionManager" class="section-manager">
        <p v-if="!store.metaSections.length" class="manager-empty">暂无可管理的区块，先添加内容吧。</p>
        <div v-for="(s, i) in store.metaSections" :key="s.key" class="manager-row">
          <label class="manager-visible" :title="s.visible ? '显示' : '隐藏'">
            <input type="checkbox" :checked="s.visible"
                   @change="store.toggleSectionVisible(s.key); onChange()" />
            <span class="visibility-dot" :class="{ off: !s.visible }">{{ s.visible ? '●' : '○' }}</span>
          </label>
          <input class="inline-edit manager-label" :value="s.label"
                 @input="store.setSectionLabel(s.key, ($event.target as HTMLInputElement).value); onChange()"
                 placeholder="区块名称" />
          <select v-if="isTwoColumn" class="manager-column"
                  :value="s.column"
                  @change="store.setSectionColumn(s.key, ($event.target as HTMLSelectElement).value as 'main' | 'sidebar'); onChange()">
            <option value="main">主栏</option>
            <option value="sidebar">侧栏</option>
          </select>
          <div class="manager-actions">
            <button @click="store.moveSectionUp(i); onChange()" :disabled="i === 0" title="上移">▲</button>
            <button @click="store.moveSectionDown(i); onChange()" :disabled="i === store.metaSections.length - 1" title="下移">▼</button>
          </div>
        </div>
        <button v-if="store.metaDirty" class="btn-reset" @click="store.resetMeta(); onChange()">↺ 重置为默认</button>
      </div>
    </section>

    <!-- 基本信息 -->
    <section class="form-section">
      <h3 class="section-header section-header-static">基本信息</h3>
      <div class="form-row">
        <label>姓名</label>
        <input v-model="store.basics.name" placeholder="张三" @input="onChange" />
      </div>
      <div class="form-row">
        <label>职位</label>
        <input v-model="store.basics.title" placeholder="高级前端工程师" @input="onChange" />
      </div>
      <div class="form-row">
        <label>照片</label>
        <div class="photo-input">
          <input v-model="store.basics.photo" placeholder="图片网址（可选）" @input="onChange" />
          <button class="btn-upload" @click="photoFileInput?.click()" title="上传本地图片">上传</button>
          <input
            ref="photoFileInput"
            type="file"
            accept="image/*"
            class="photo-file-hidden"
            @change="onPhotoUpload"
          />
          <button
            v-if="store.basics.photo"
            class="btn-clear-photo"
            @click="store.basics.photo = ''; onChange()"
            title="清除照片"
          >✕</button>
        </div>
      </div>
      <div v-if="store.basics.photo" class="photo-preview">
        <img :src="store.basics.photo" alt="照片预览" />
      </div>
      <div class="form-row">
        <label>个人简介</label>
        <textarea v-model="store.basics.summary" rows="3" placeholder="简短介绍自己..." @input="onChange"></textarea>
      </div>
    </section>

    <!-- 联系方式（字段可自由增删/改名/排序） -->
    <section class="form-section">
      <h3 class="section-header" @click="toggleSection('contact')">
        <span class="section-title">联系方式</span>
        <span class="section-indicator" :class="{ expanded: !collapsedSections.contact }">
          <template v-if="store.contactFields.length > 0 && collapsedSections.contact">{{ store.contactFields.length }} 个字段</template>
          <template v-else-if="collapsedSections.contact">+</template>
          <template v-else>›</template>
        </span>
      </h3>
      <div v-if="!collapsedSections.contact">
        <button v-if="store.contactFields.length === 0" class="btn-add-full" @click="showAddContactField = true">+ 添加联系方式</button>
        <div v-for="(f, i) in store.contactFields" :key="f.key" class="contact-row">
          <label class="contact-visible" :title="f.visible ? '显示' : '隐藏'">
            <input type="checkbox" :checked="f.visible"
                   @change="store.toggleContactFieldVisible(i); onChange()" />
            <span>{{ f.visible ? '●' : '○' }}</span>
          </label>
          <input class="inline-edit contact-label" :value="f.label"
                 @input="store.setContactFieldLabel(i, ($event.target as HTMLInputElement).value); onChange()"
                 placeholder="字段名" />
          <input class="contact-icon-input" :value="f.icon" size="2" maxlength="2"
                 @input="store.setContactFieldIcon(i, ($event.target as HTMLInputElement).value); onChange()"
                 title="图标（可空）" placeholder="·" />
          <input v-model="store.basics.contact![f.key]" class="contact-value"
                 placeholder="值" @input="onChange" />
          <div class="entry-actions">
            <button @click="store.moveContactFieldUp(i); onChange()" :disabled="i === 0" title="上移">▲</button>
            <button @click="store.moveContactFieldDown(i); onChange()" :disabled="i === store.contactFields.length - 1" title="下移">▼</button>
            <button @click="store.removeContactField(i); onChange()" class="btn-danger" title="删除">✕</button>
          </div>
        </div>
      </div>
      <button v-if="store.contactDirty" class="btn-reset" @click="store.resetContact(); onChange()">↺ 重置为默认</button>
      <div v-if="showAddContactField" class="add-section-popup">
        <div class="popup-title">添加联系字段</div>
        <div class="popup-custom">
          <input v-model="newContactLabel" placeholder="字段名（如：微信）" class="popup-input" />
          <button class="popup-confirm"
                  :disabled="!newContactLabel.trim()"
                  @click="addContactFieldFromInput">
            添加
          </button>
        </div>
        <button class="popup-cancel" @click="showAddContactField = false; newContactLabel = ''">取消</button>
      </div>
    </section>


    <!-- 工作经历 -->
    <section class="form-section">
      <h3 class="section-header" @click="toggleSection('experience')">
        <span class="section-title">工作经历</span>
        <span class="section-indicator" :class="{ expanded: !collapsedSections.experience }">
          <template v-if="store.experience.length > 0 && collapsedSections.experience">{{ store.experience.length }} 条经历</template>
          <template v-else-if="collapsedSections.experience">+</template>
          <template v-else>›</template>
        </span>
      </h3>
      <div v-if="!collapsedSections.experience">
        <div v-for="(entry, i) in store.experience" :key="i" class="entry-card">
        <div class="entry-card-header">
          <span class="entry-index">{{ i + 1 }}</span>
          <div class="entry-actions">
            <button @click="store.moveExperienceUp(i); onChange()" :disabled="i === 0" title="上移">▲</button>
            <button @click="store.moveExperienceDown(i); onChange()" :disabled="i === store.experience.length - 1" title="下移">▼</button>
            <button @click="store.removeExperience(i); onChange()" class="btn-danger" title="删除">✕</button>
          </div>
        </div>
        <div class="form-grid">
          <div class="form-row">
            <label>公司</label>
            <input v-model="entry.company" placeholder="ABC科技" @input="onChange" />
          </div>
          <div class="form-row">
            <label>职位</label>
            <input v-model="entry.position" placeholder="高级前端工程师" @input="onChange" />
          </div>
        </div>
        <div class="form-row">
          <label>时间</label>
          <input v-model="entry.period" placeholder="2022.03 - 至今" @input="onChange" />
        </div>
        <div class="form-row">
          <label>链接</label>
          <input v-model="entry.url" placeholder="https://...（可选）" @input="onChange" />
        </div>
        <div class="form-row">
          <label>描述</label>
          <input v-model="entry.description" placeholder="一句话描述（可选）" @input="onChange" />
        </div>
        <!-- 平铺亮点（无分组时显示） -->
        <div v-if="!entry.groups || entry.groups.length === 0" class="highlights-section">
          <label>工作亮点</label>
          <div v-for="(h, hi) in entry.highlights" :key="hi" class="highlight-row">
            <span class="highlight-bullet">•</span>
            <input
              v-model="entry.highlights![hi]"
              placeholder="主导重构核心系统，性能提升 40%"
              @input="onChange"
            />
            <button @click="store.removeHighlight(i, hi); onChange()" class="btn-icon" title="删除">✕</button>
          </div>
          <button class="btn-add-sm" @click="store.addHighlight(i); onChange()">+ 添加亮点</button>
          <button class="btn-add-sm" @click="store.addExperienceGroup(i); onChange()">+ 添加产出分组</button>
        </div>
        <!-- 产出分组（有分组时显示，平铺亮点保留在数据中不显示） -->
        <div v-else class="groups-section">
          <label>产出分组</label>
          <div v-for="(g, gi) in entry.groups" :key="gi" class="entry-card compact group-card">
            <div class="entry-card-header">
              <input v-model="g.name" class="inline-edit" placeholder="分组名（如：核心项目）" @input="onChange" />
              <div class="entry-actions">
                <button @click="store.moveExperienceGroupUp(i, gi); onChange()" :disabled="gi === 0" title="上移">▲</button>
                <button @click="store.moveExperienceGroupDown(i, gi); onChange()" :disabled="gi === entry.groups.length - 1" title="下移">▼</button>
                <button @click="store.removeExperienceGroup(i, gi); onChange()" class="btn-danger" title="删除">✕</button>
              </div>
            </div>
            <div v-for="(h, hi) in g.highlights" :key="hi" class="highlight-row">
              <span class="highlight-bullet">•</span>
              <input v-model="g.highlights[hi]" placeholder="亮点描述..." @input="onChange" />
              <button @click="store.removeExperienceGroupHighlight(i, gi, hi); onChange()" class="btn-icon" title="删除">✕</button>
            </div>
            <button class="btn-add-sm" @click="store.addExperienceGroupHighlight(i, gi); onChange()">+ 添加亮点</button>
          </div>
          <button class="btn-add-sm" @click="store.addExperienceGroup(i); onChange()">+ 添加产出分组</button>
        </div>
        <button v-if="store.experience.length === 0" class="btn-add-full" @click="store.addExperience(); onChange()">+ 添加工作经历</button>
        <button v-else class="btn-add-inline" @click="store.addExperience(); onChange()">+ 添加工作经历</button>
        </div>
      </div>
    </section>

    <!-- 教育背景 -->
    <section class="form-section">
      <h3 class="section-header" @click="toggleSection('education')">
        <span class="section-title">教育背景</span>
        <span class="section-indicator" :class="{ expanded: !collapsedSections.education }">
          <template v-if="store.education.length > 0 && collapsedSections.education">{{ store.education.length }} 条记录</template>
          <template v-else-if="collapsedSections.education">+</template>
          <template v-else>›</template>
        </span>
      </h3>
      <div v-if="!collapsedSections.education">
        <div v-for="(entry, i) in store.education" :key="i" class="entry-card">
          <div class="entry-card-header">
            <span class="entry-index">{{ i + 1 }}</span>
            <button @click="store.removeEducation(i); onChange()" class="btn-danger" title="删除">✕</button>
          </div>
          <div class="form-grid">
            <div class="form-row">
              <label>学校</label>
              <input v-model="entry.school" placeholder="某大学" @input="onChange" />
            </div>
            <div class="form-row">
              <label>学位</label>
              <input v-model="entry.degree" placeholder="计算机科学 学士" @input="onChange" />
            </div>
          </div>
          <div class="form-row">
            <label>时间</label>
            <input v-model="entry.period" placeholder="2014 - 2018" @input="onChange" />
          </div>
        </div>
        <button v-if="store.education.length === 0" class="btn-add-full" @click="store.addEducation(); onChange()">+ 添加教育经历</button>
        <button v-else class="btn-add-inline" @click="store.addEducation(); onChange()">+ 添加教育经历</button>
      </div>
    </section>

    <!-- 技能 -->
    <section class="form-section">
      <h3 class="section-header" @click="toggleSection('skills')">
        <span class="section-title">技能</span>
        <span class="section-indicator" :class="{ expanded: !collapsedSections.skills }">
          <template v-if="store.skills.length > 0 && collapsedSections.skills">{{ store.skills.length }} 个分组</template>
          <template v-else-if="collapsedSections.skills">+</template>
          <template v-else>›</template>
        </span>
      </h3>
      <div v-if="!collapsedSections.skills">
        <div v-for="(group, i) in store.skills" :key="i" class="entry-card compact">
          <div class="form-grid">
            <div class="form-row">
              <label>分类</label>
              <input v-model="group.category" placeholder="前端" @input="onChange" />
            </div>
            <div class="form-row">
              <label>技能（用、分隔）</label>
              <input v-model="group.items" placeholder="React、TypeScript、Vue" @input="onChange" />
            </div>
          </div>
          <button @click="store.removeSkillGroup(i); onChange()" class="btn-danger-sm" title="删除分组">✕ 删除</button>
        </div>
        <button v-if="store.skills.length === 0" class="btn-add-full" @click="store.addSkillGroup(); onChange()">+ 添加技能分组</button>
        <button v-else class="btn-add-inline" @click="store.addSkillGroup(); onChange()">+ 添加技能分组</button>
      </div>
    </section>

    <!-- 自定义区块 -->
    <section v-for="(section, si) in store.customSections" :key="section.key" class="form-section">
      <h3 class="section-header" @click="toggleSection(section.key)">
        <span class="section-header-editable">
          <input
            :value="section.label"
            class="inline-edit"
            placeholder="区块名称"
            @input="store.setSectionLabel(section.key, ($event.target as HTMLInputElement).value); onChange()"
          />
        </span>
        <span class="section-indicator" :class="{ expanded: !collapsedSections[section.key] }">
          <template v-if="section.entries.length > 0 && collapsedSections[section.key]">{{ section.entries.length }} 条</template>
          <template v-else-if="collapsedSections[section.key]">+</template>
          <template v-else>›</template>
        </span>
      </h3>
      <div v-if="!collapsedSections[section.key]">
        <div v-for="(entry, ei) in section.entries" :key="ei" class="entry-card">
          <div class="entry-card-header">
            <span class="entry-index">{{ ei + 1 }}</span>
            <button @click="store.removeCustomEntry(si, ei); onChange()" class="btn-danger" title="删除">✕</button>
          </div>
          <div class="form-grid">
            <div class="form-row">
              <label>名称</label>
              <input v-model="entry.name" placeholder="项目/证书名称" @input="onChange" />
            </div>
            <div class="form-row">
              <label>时间</label>
              <input v-model="entry.period" placeholder="2023（可选）" @input="onChange" />
            </div>
          </div>
          <div class="form-row">
            <label>描述</label>
            <input v-model="entry.description" placeholder="简短描述..." @input="onChange" />
          </div>
          <div class="form-row">
            <label>链接</label>
            <input v-model="entry.url" placeholder="https://...（可选）" @input="onChange" />
          </div>
          <div class="highlights-section">
            <label>亮点</label>
            <div v-for="(h, hi) in entry.highlights" :key="hi" class="highlight-row">
              <span class="highlight-bullet">•</span>
              <input v-model="entry.highlights![hi]" placeholder="亮点描述..." @input="onChange" />
              <button @click="store.removeCustomHighlight(si, ei, hi); onChange()" class="btn-icon" title="删除">✕</button>
            </div>
            <button class="btn-add-sm" @click="store.addCustomHighlight(si, ei); onChange()">+ 添加亮点</button>
          </div>
        </div>
        <button v-if="section.entries.length === 0" class="btn-add-full" @click="store.addCustomEntry(si); onChange()">+ 添加条目</button>
        <button v-else class="btn-add-inline" @click="store.addCustomEntry(si); onChange()">+ 添加条目</button>
        <button class="btn-danger-sm" style="margin-top: 8px;" @click="store.removeCustomSection(si); onChange()">✕ 删除区块</button>
      </div>
    </section>

    <!-- 添加自定义区块按钮 -->
    <section class="form-section">
      <button class="btn-add-section" @click="showAddSection = true">
        + 添加自定义区块
      </button>
      <div v-if="showAddSection" class="add-section-popup">
        <div class="popup-title">选择要添加的区块</div>
        <div class="popup-options">
          <button v-for="preset in sectionPresets" :key="preset.key"
            class="popup-option"
            :disabled="store.customSections.some(s => s.key === preset.key)"
            @click="store.addCustomSection(preset.key, preset.label); showAddSection = false; onChange()">
            {{ preset.label }}
          </button>
        </div>
        <div class="popup-custom">
          <input v-model="customSectionName" placeholder="自定义名称..." class="popup-input" />
          <button class="popup-confirm"
            :disabled="!customSectionName.trim()"
            @click="const key = customSectionName.trim().replace(/\s+/g, '_').toLowerCase(); store.addCustomSection(key, customSectionName.trim()); customSectionName = ''; showAddSection = false; onChange()">
            添加
          </button>
        </div>
        <button class="popup-cancel" @click="showAddSection = false">取消</button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { useResumeStore } from '../stores/resume';

const store = useResumeStore();
const showAddSection = ref(false);
const customSectionName = ref('');
const showSectionManager = ref(false);
const showAddContactField = ref(false);
const newContactLabel = ref('');
const photoFileInput = ref<HTMLInputElement | null>(null);

/** Section 折叠状态：true = 折叠，false = 展开 */
const collapsedSections = reactive<Record<string, boolean>>({
  contact: true,     // 联系方式折叠
  experience: false, // 工作经历展开（第一个主要内容区）
  education: true,   // 教育背景折叠
  skills: true,      // 技能折叠
});

function toggleSection(key: string) {
  collapsedSections[key] = !collapsedSections[key];
}

function getEntryCount(key: string): number {
  switch (key) {
    case 'contact': return store.contactFields.length;
    case 'experience': return store.experience.length;
    case 'education': return store.education.length;
    case 'skills': return store.skills.length;
    case 'custom': return store.customSections.length;
    default: return 0;
  }
}

/** 双栏布局才显示跨栏选择 */
const isTwoColumn = computed(() =>
  ['two-column', 'sidebar', 'skillbar'].includes(store.layout)
);

/** 添加联系字段：从标签生成 key */
function addContactFieldFromInput() {
  const label = newContactLabel.value.trim();
  if (!label) return;
  const key = label.replace(/\s+/g, '_').toLowerCase();
  store.addContactField(key, label);
  newContactLabel.value = '';
  showAddContactField.value = false;
  onChange();
}

const sectionPresets = [
  { key: 'projects', label: '项目经历' },
  { key: 'certifications', label: '证书资质' },
  { key: 'awards', label: '获奖经历' },
  { key: 'publications', label: '发表论文' },
  { key: 'volunteer', label: '志愿经历' },
  { key: 'languages', label: '语言能力' },
];

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

/** 防抖触发预览更新 */
function onChange() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    store.fetchPreview();
  }, 300);
}

/**
 * 上传本地照片：读为 base64 写入 basics.photo
 * （base64 可随简历持久化、导出 PDF 时完整保留，无需图床）
 */
function onPhotoUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  // 限制 2MB，避免 base64 撑爆 localStorage
  if (file.size > 2 * 1024 * 1024) {
    alert('图片过大（超过 2MB），请压缩或换一张较小的图片。');
    input.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    store.basics.photo = reader.result as string;
    onChange();
  };
  reader.onerror = () => {
    alert('图片读取失败，请换一张试试。');
  };
  reader.readAsDataURL(file);
  // 重置 input，使同一文件可重复选择
  input.value = '';
}
</script>

<style scoped>
.editor-form {
  padding: 20px;
  overflow-y: auto;
  height: 100%;
}

.form-section {
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid #fafafa;
}

.form-section:last-child {
  border-bottom: none;
}

.section-header {
  font-size: 13px;
  font-weight: 600;
  color: #4B5563;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  user-select: none;
  transition: color 0.15s;
}

.section-header:hover {
  color: #374151;
}

.section-header-static {
  cursor: default;
}

.section-header-static:hover {
  color: #adb5bd;
}

.section-title {
  flex: 1;
}

.section-indicator {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #9CA3AF;
  margin-left: 8px;
}

/* CSS chevron 箭头 */
.section-indicator::before {
  content: '';
  display: inline-block;
  width: 5px;
  height: 5px;
  border-right: 1.5px solid #9CA3AF;
  border-bottom: 1.5px solid #9CA3AF;
  transform: rotate(45deg);
  transition: transform 0.2s;
}

.section-indicator.expanded::before {
  transform: rotate(225deg);
}

.form-row {
  margin-bottom: 10px;
}

.form-row label {
  display: block;
  font-size: 11px;
  color: #6B7280;
  margin-bottom: 4px;
  font-weight: 500;
}

.form-row input,
.form-row textarea {
  width: 100%;
  padding: 7px 10px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  font-size: 13px;
  transition: border-color 0.15s;
  background: #fff;
  color: #1f2937;
}

/* 辅助字段（时间、链接、描述）颜色稍淡 */
.form-row:has(> label:nth-child(1):not(:empty)):nth-child(n+3) input,
.form-row:has(> label:first-child:first-of-type) input:has(~ .form-row input) {
  color: #6B7280;
}

.form-row input:focus,
.form-row textarea:focus {
  outline: none;
  border-color: #d1d5db;
}

.form-row textarea {
  resize: vertical;
  font-family: inherit;
}

/* ── 照片上传 ── */
.photo-input {
  display: flex;
  gap: 8px;
  align-items: center;
}

.photo-input input[type="text"],
.photo-input input:not([type]) {
  flex: 1;
}

.photo-file-hidden {
  display: none;
}

.btn-upload {
  flex-shrink: 0;
  padding: 7px 12px;
  background: #fff;
  color: #6b7280;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.btn-upload:hover {
  background: #f9fafb;
  border-color: #d1d5db;
  color: #374151;
}

.btn-upload:active {
  transform: scale(0.98);
}

.btn-clear-photo {
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  padding: 0;
  background: #fff;
  color: #9ca3af;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-clear-photo:hover {
  background: #fef2f2;
  border-color: #fca5a5;
  color: #ef4444;
}

.photo-preview {
  margin-top: 10px;
}

.photo-preview img {
  width: 64px;
  height: 64px;
  object-fit: cover;
  border-radius: 50%;
  border: 2px solid #f5f5f5;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 10px;
}

/* Entry 内主要字段（公司、职位）稍突出 */
.form-grid .form-row input {
  font-weight: 500;
  color: #374151;
}

.entry-card {
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 0 0 20px 0;
  margin-bottom: 0;
  border-bottom: 1px solid #f0f0f0;
}

.entry-card:last-child {
  border-bottom: none;
}

.entry-card:hover .entry-actions {
  opacity: 1;
}

.entry-card.compact {
  padding: 12px 0;
  border-bottom: 1px solid #f0f0f0;
}

.entry-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.entry-index {
  font-size: 10px;
  font-weight: 500;
  color: #d1d5db;
}

.entry-actions {
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s;
}

.entry-actions button {
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  font-size: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color 0.15s;
  color: #d1d5db;
}

.entry-actions button:hover:not(:disabled) {
  color: #6b7280;
}

.entry-actions button:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.highlights-section {
  margin-top: 10px;
}

.highlights-section > label {
  display: block;
  font-size: 11px;
  color: #6B7280;
  margin-bottom: 6px;
  font-weight: 500;
}

.highlight-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.highlight-bullet {
  color: #d1d5db;
  flex-shrink: 0;
  font-size: 12px;
}

.highlight-row input {
  flex: 1;
  padding: 6px 10px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  font-size: 13px;
  transition: border-color 0.15s;
}

.highlight-row input:focus {
  outline: none;
  border-color: #d1d5db;
}

.btn-add {
  font-size: 11px;
  padding: 4px 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #adb5bd;
  cursor: pointer;
  transition: color 0.15s;
  font-weight: 400;
}

.btn-add:hover {
  color: #6b7280;
}

.btn-add-full {
  width: 100%;
  padding: 10px;
  border: 1px dashed #e5e7eb;
  border-radius: 6px;
  background: transparent;
  color: #9ca3af;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
  margin-top: 8px;
}

.btn-add-full:hover {
  border-color: #d1d5db;
  color: #6b7280;
  background: #fafafa;
}

.btn-add-inline {
  display: inline-block;
  padding: 4px 0;
  border: none;
  background: transparent;
  color: #adb5bd;
  font-size: 11px;
  cursor: pointer;
  transition: color 0.15s;
  margin-top: 8px;
}

.btn-add-inline:hover {
  color: #6b7280;
}

.btn-add-sm {
  font-size: 10px;
  padding: 2px 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #adb5bd;
  cursor: pointer;
  margin-top: 6px;
  transition: color 0.15s;
}

.btn-add-sm:hover {
  color: #6b7280;
}

.btn-danger {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #d1d5db;
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.btn-danger:hover {
  background: #fef2f2;
  color: #ef4444;
}

.btn-danger-sm {
  font-size: 11px;
  padding: 3px 8px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #d1d5db;
  cursor: pointer;
  margin-top: 6px;
  transition: all 0.15s;
}

.btn-danger-sm:hover {
  background: #fef2f2;
  color: #ef4444;
}

.btn-icon {
  width: 22px;
  height: 22px;
  border: none;
  background: none;
  color: #d1d5db;
  cursor: pointer;
  font-size: 12px;
  flex-shrink: 0;
  transition: color 0.15s;
}

.btn-icon:hover {
  color: #ef4444;
}

/* 自定义区块 */
.section-header-editable {
  display: flex;
  align-items: center;
  gap: 4px;
}

.inline-edit {
  border: none;
  border-bottom: 1px dashed #d1d5db;
  background: transparent;
  font-size: 12px;
  font-weight: 500;
  color: #6b7280;
  padding: 0 2px;
  width: auto;
  min-width: 60px;
}

.inline-edit:focus {
  outline: none;
  border-bottom-color: #6b7280;
}

.btn-add-section {
  width: 100%;
  padding: 12px;
  border: 1px dashed #e5e7eb;
  border-radius: 8px;
  background: transparent;
  color: #9ca3af;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-add-section:hover {
  border-color: #9ca3af;
  color: #6b7280;
  background: #fafafa;
}

.add-section-popup {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  padding: 14px;
  margin-top: 10px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.popup-title {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 12px;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.popup-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.popup-option {
  padding: 6px 12px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: #fafafa;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  color: #6b7280;
}

.popup-option:hover:not(:disabled) {
  border-color: #374151;
  background: #374151;
  color: #fff;
}

.popup-option:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.popup-custom {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

.popup-input {
  flex: 1;
  padding: 7px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
}

.popup-input:focus {
  outline: none;
  border-color: #9ca3af;
  box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.05);
}

.popup-confirm {
  padding: 7px 14px;
  border: none;
  border-radius: 6px;
  background: #374151;
  color: #fff;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s;
}

.popup-confirm:hover:not(:disabled) {
  background: #1f2937;
}

.popup-confirm:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.popup-cancel {
  width: 100%;
  padding: 7px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #9ca3af;
  font-size: 13px;
  cursor: pointer;
  transition: color 0.15s;
}

.popup-cancel:hover {
  color: #6b7280;
}

/* 联系字段行 */
.contact-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.contact-visible {
  display: flex;
  align-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.contact-visible input {
  display: none;
}

.contact-visible span {
  font-size: 13px;
  line-height: 1;
  color: #d1d5db;
}

.contact-label {
  width: 70px;
  flex-shrink: 0;
  font-size: 12px;
  border: none;
  border-bottom: 1px dashed #d1d5db;
  background: transparent;
  padding: 2px 4px;
  color: #6b7280;
}

.contact-label:focus {
  outline: none;
  border-bottom-color: #374151;
}

.contact-icon-input {
  width: 30px;
  flex-shrink: 0;
  padding: 5px 4px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  font-size: 12px;
  text-align: center;
  background: transparent;
}

.contact-icon-input:focus {
  outline: none;
  border-color: #d1d5db;
}

.contact-value {
  flex: 1;
  min-width: 0;
  padding: 6px 10px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  font-size: 13px;
  transition: border-color 0.15s;
}

.contact-value:focus {
  outline: none;
  border-color: #d1d5db;
}

/* 产出分组卡片 */
.groups-section {
  margin-top: 10px;
}

.groups-section > label {
  display: block;
  font-size: 11px;
  color: #6B7280;
  margin-bottom: 6px;
  font-weight: 500;
}

.group-card {
  background: transparent;
  border: none;
  border-left: 2px solid #f0f0f0;
  padding-left: 12px;
  margin-bottom: 10px;
}

/* 区块管理 */
.toggle-icon {
  font-size: 12px;
  color: #9ca3af;
}

.section-manager {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.manager-empty {
  font-size: 13px;
  color: #9ca3af;
  margin: 0;
  padding: 12px 0;
  text-align: center;
}

.manager-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background: #fafafa;
  border: 1px solid #f0f0f0;
  border-radius: 6px;
}

.manager-visible {
  display: flex;
  align-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.manager-visible input {
  display: none;
}

.visibility-dot {
  font-size: 14px;
  line-height: 1;
  color: #d1d5db;
}

.visibility-dot.off {
  color: #e5e7eb;
}

.manager-label {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  border: none;
  border-bottom: 1px dashed transparent;
  background: transparent;
  padding: 2px 4px;
}

.manager-label:focus {
  outline: none;
  border-bottom-color: #374151;
}

.manager-column {
  padding: 4px 8px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  font-size: 11px;
  background: #fff;
  color: #6b7280;
  cursor: pointer;
  flex-shrink: 0;
}

.manager-column:focus {
  outline: none;
  border-color: #9ca3af;
}

.manager-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

.manager-actions button {
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  font-size: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  color: #d1d5db;
}

.manager-actions button:hover:not(:disabled) {
  background: #f0f0f0;
  color: #6b7280;
}

.manager-actions button:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.btn-reset {
  align-self: flex-start;
  font-size: 11px;
  padding: 4px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: #fff;
  color: #9ca3af;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-reset:hover {
  border-color: #9ca3af;
  color: #6b7280;
  background: #fafafa;
}
</style>
