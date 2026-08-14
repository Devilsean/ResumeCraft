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
      <h3 class="section-header">基本信息</h3>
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
      <h3 class="section-header">联系方式
        <button class="btn-add" @click="showAddContactField = true">+ 添加字段</button>
      </h3>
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
      <h3 class="section-header">
        工作经历
        <button class="btn-add" @click="store.addExperience(); onChange()">+ 添加</button>
      </h3>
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
      </div>
    </section>

    <!-- 教育背景 -->
    <section class="form-section">
      <h3 class="section-header">
        教育背景
        <button class="btn-add" @click="store.addEducation(); onChange()">+ 添加</button>
      </h3>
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
    </section>

    <!-- 技能 -->
    <section class="form-section">
      <h3 class="section-header">
        技能
        <button class="btn-add" @click="store.addSkillGroup(); onChange()">+ 添加分组</button>
      </h3>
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
    </section>

    <!-- 自定义区块 -->
    <section v-for="(section, si) in store.customSections" :key="section.key" class="form-section">
      <h3 class="section-header">
        <span class="section-header-editable">
          <input
            :value="section.label"
            class="inline-edit"
            placeholder="区块名称"
            @input="store.setSectionLabel(section.key, ($event.target as HTMLInputElement).value); onChange()"
          />
        </span>
        <button class="btn-danger-sm" @click="store.removeCustomSection(si); onChange()">✕ 删除区块</button>
      </h3>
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
      <button class="btn-add" @click="store.addCustomEntry(si); onChange()">+ 添加条目</button>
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
import { ref, computed } from 'vue';
import { useResumeStore } from '../stores/resume';

const store = useResumeStore();
const showAddSection = ref(false);
const customSectionName = ref('');
const showSectionManager = ref(false);
const showAddContactField = ref(false);
const newContactLabel = ref('');
const photoFileInput = ref<HTMLInputElement | null>(null);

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
  margin-bottom: 24px;
  padding-bottom: 24px;
  border-bottom: 1px solid #f5f5f5;
}

.form-section:last-child {
  border-bottom: none;
}

.section-header {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.section-header-clickable {
  cursor: pointer;
  user-select: none;
}

.section-header-clickable:hover {
  color: #1f2937;
}

.form-row {
  margin-bottom: 10px;
}

.form-row label {
  display: block;
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 5px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.form-row input,
.form-row textarea {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 14px;
  transition: all 0.15s;
  background: #fff;
  color: #1f2937;
}

.form-row input:focus,
.form-row textarea:focus {
  outline: none;
  border-color: #9ca3af;
  box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.05);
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
  transition: all 0.15s;
  white-space: nowrap;
}

.btn-upload:hover {
  background: #f9fafb;
  border-color: #d1d5db;
  color: #374151;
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
  gap: 10px;
}

.entry-card {
  background: #fafafa;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  padding: 14px;
  margin-bottom: 12px;
  transition: all 0.15s;
}

.entry-card:hover {
  border-color: #e5e7eb;
}

.entry-card.compact {
  padding: 10px 14px;
}

.entry-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.entry-index {
  font-size: 11px;
  font-weight: 600;
  color: #9ca3af;
  background: #f5f5f5;
  padding: 2px 8px;
  border-radius: 10px;
}

.entry-actions {
  display: flex;
  gap: 4px;
}

.entry-actions button {
  width: 26px;
  height: 26px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  color: #9ca3af;
}

.entry-actions button:hover:not(:disabled) {
  background: #f0f0f0;
  color: #6b7280;
}

.entry-actions button:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.highlights-section {
  margin-top: 12px;
}

.highlights-section > label {
  display: block;
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 8px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.highlight-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.highlight-bullet {
  color: #d1d5db;
  font-weight: bold;
  flex-shrink: 0;
  font-size: 14px;
}

.highlight-row input {
  flex: 1;
  padding: 6px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  transition: all 0.15s;
}

.highlight-row input:focus {
  outline: none;
  border-color: #9ca3af;
  box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.05);
}

.btn-add {
  font-size: 12px;
  padding: 5px 12px;
  border: 1px dashed #d1d5db;
  border-radius: 6px;
  background: #fafafa;
  color: #6b7280;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-add:hover {
  background: #f5f5f5;
  border-color: #9ca3af;
  color: #374151;
}

.btn-add-sm {
  font-size: 11px;
  padding: 3px 8px;
  border: 1px dashed #e5e7eb;
  border-radius: 4px;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
  margin-top: 6px;
  transition: all 0.15s;
}

.btn-add-sm:hover {
  background: #fafafa;
  border-color: #9ca3af;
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
  font-weight: 600;
  color: #374151;
  padding: 0 2px;
  width: auto;
  min-width: 60px;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.inline-edit:focus {
  outline: none;
  border-bottom-color: #374151;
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
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 12px;
  text-align: center;
  background: #fafafa;
}

.contact-icon-input:focus {
  outline: none;
  border-color: #9ca3af;
}

.contact-value {
  flex: 1;
  min-width: 0;
  padding: 6px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  transition: all 0.15s;
}

.contact-value:focus {
  outline: none;
  border-color: #9ca3af;
  box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.05);
}

/* 产出分组卡片 */
.groups-section {
  margin-top: 12px;
}

.groups-section > label {
  display: block;
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 8px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.group-card {
  background: #fff;
  border: 1px dashed #e5e7eb;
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
