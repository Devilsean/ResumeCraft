<template>
  <div class="app-layout">
    <!-- 顶部工具栏 -->
    <header class="toolbar">
      <div class="toolbar-left">
        <span class="logo">ResumeCraft</span>
        <!-- 简历切换下拉 -->
        <select
          class="resume-select"
          :value="store.currentId"
          @change="onSwitchResume(($event.target as HTMLSelectElement).value)"
          :title="'切换简历'"
        >
          <option v-for="r in store.resumeList" :key="r.id" :value="r.id">{{ r.name }}</option>
        </select>
        <button class="btn-secondary" @click="showManager = true">管理</button>
        <span v-if="store.saveStatus === 'saved'" class="save-hint">已自动保存</span>
        <span v-else-if="store.saveStatus === 'saving'" class="save-hint saving">保存中...</span>
      </div>
      <div class="toolbar-right">
        <button class="btn-secondary btn-danger-text" @click="handleClear()">清空当前</button>
        <button class="btn-export" @click="handleExportPDF()">
          导出 PDF
        </button>
      </div>
    </header>

    <!-- 简历管理面板 -->
    <div v-if="showManager" class="manager-overlay" @click.self="showManager = false">
      <div class="manager-panel">
        <div class="manager-head">
          <span class="manager-title">简历管理</span>
          <button class="manager-close" @click="showManager = false">✕</button>
        </div>
        <div class="manager-list">
          <div
            v-for="r in store.resumeList"
            :key="r.id"
            class="manager-item"
            :class="{ active: r.id === store.currentId }"
          >
            <input
              class="inline-edit manager-name"
              :value="r.name"
              @change="store.renameResume(r.id, ($event.target as HTMLInputElement).value)"
              @click.stop="store.switchResume(r.id)"
            />
            <div class="manager-actions">
              <button class="mini-btn" title="复制" @click.stop="store.duplicateResume(r.id)">⧉</button>
              <button class="mini-btn btn-danger" title="删除" @click.stop="handleDelete(r.id, r.name)">✕</button>
            </div>
          </div>
        </div>
        <div class="manager-foot">
          <button class="btn-secondary" @click="startCreate(false)">+ 新建空白</button>
          <button class="btn-secondary" @click="startCreate(true)">+ 从示例新建</button>
        </div>
      </div>
    </div>

    <!-- 主体：左侧编辑 + 右侧预览 -->
    <div class="main-area">
      <!-- 左侧面板 -->
      <div class="left-panel">
        <div class="left-scroll">
          <EditorForm />
        </div>
        <StylePanel />
      </div>

      <!-- 右侧预览 -->
      <div class="right-panel">
        <ResumePreview ref="previewRef" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useResumeStore } from './stores/resume';
import EditorForm from './components/EditorForm.vue';
import ResumePreview from './components/ResumePreview.vue';
import StylePanel from './components/StylePanel.vue';

const store = useResumeStore();
const previewRef = ref<InstanceType<typeof ResumePreview> | null>(null);

// 简历管理面板显隐
const showManager = ref(false);

onMounted(() => {
  store.initialize();
});

function handleExportPDF() {
  previewRef.value?.printPDF();
}

/** 下拉切换简历 */
function onSwitchResume(id: string) {
  store.switchResume(id);
}

/** 删除简历（带确认） */
function handleDelete(id: string, name: string) {
  if (confirm(`确定删除「${name}」吗？此操作不可撤销。`)) {
    store.deleteResume(id);
  }
}

/** 新建简历（空白或从示例） */
function startCreate(fromExample: boolean) {
  const name = prompt('请输入简历名称：', fromExample ? '示例简历' : '新简历');
  if (name === null) return;
  store.createResume(name, fromExample);
  showManager.value = false;
}

function handleClear() {
  if (confirm('确定要清空当前简历的所有内容吗？此操作不可撤销。')) {
    store.clearAll();
  }
}
</script>

<style>
/* 全局样式 */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body, #app {
  height: 100%;
  overflow: hidden;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  color: #1f2937;
  background: #f3f4f6;
}

/* 打印时隐藏编辑器，只显示简历预览 */
@media print {
  .toolbar,
  .left-panel {
    display: none !important;
  }
  .main-area {
    display: block !important;
  }
  .right-panel {
    width: 100% !important;
    overflow: visible !important;
  }
  .preview-container {
    background: none !important;
  }
  .preview-toolbar {
    display: none !important;
  }
  .preview-viewport {
    padding: 0 !important;
  }
  .preview-iframe {
    box-shadow: none !important;
    width: 100% !important;
    min-height: auto !important;
  }
}
</style>

<style scoped>
.app-layout {
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.toolbar {
  height: 48px;
  background: #fff;
  border-bottom: 1px solid #d1d5db;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  flex-shrink: 0;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo {
  font-size: 16px;
  font-weight: 700;
  color: #2563eb;
  letter-spacing: -0.5px;
}

.save-hint {
  font-size: 12px;
  color: #059669;
  transition: opacity 0.3s;
}

.save-hint.saving {
  color: #d97706;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-secondary {
  padding: 5px 12px;
  background: #f3f4f6;
  color: #374151;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-secondary:hover {
  background: #e5e7eb;
}

.btn-danger-text {
  color: #ef4444;
}

.btn-danger-text:hover {
  background: #fef2f2;
  border-color: #fca5a5;
}

.btn-export {
  padding: 6px 16px;
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;
}

.btn-export:hover {
  background: #1d4ed8;
}

.main-area {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.left-panel {
  width: 420px;
  min-width: 380px;
  background: #fff;
  border-right: 1px solid #d1d5db;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.left-scroll {
  flex: 1;
  overflow-y: auto;
}

.right-panel {
  flex: 1;
  overflow: hidden;
}

/* ── 简历切换下拉 ── */
.resume-select {
  padding: 4px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 13px;
  background: #fff;
  color: #374151;
  cursor: pointer;
  max-width: 160px;
}

.resume-select:focus {
  outline: none;
  border-color: #2563eb;
}

/* ── 简历管理面板 ── */
.manager-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.25);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 80px;
  z-index: 1000;
}

.manager-panel {
  width: 420px;
  max-height: 70vh;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.18);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.manager-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid #e5e7eb;
}

.manager-title {
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

.manager-close {
  background: none;
  border: none;
  font-size: 16px;
  color: #9ca3af;
  cursor: pointer;
  padding: 2px 6px;
}

.manager-close:hover {
  color: #6b7280;
}

.manager-list {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.manager-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  transition: border-color 0.15s;
}

.manager-item.active {
  border-color: #2563eb;
  background: #eff6ff;
}

.manager-name {
  flex: 1;
  font-size: 13px;
  color: #1f2937;
  background: transparent;
  border: none;
  border-bottom: 1px dashed transparent;
  outline: none;
  cursor: text;
}

.manager-name:focus {
  border-bottom-color: #2563eb;
}

.manager-actions {
  display: flex;
  gap: 4px;
}

.mini-btn {
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 13px;
  color: #6b7280;
  cursor: pointer;
  transition: all 0.15s;
}

.mini-btn:hover {
  background: #f3f4f6;
  color: #374151;
}

.mini-btn.btn-danger:hover {
  background: #fef2f2;
  border-color: #fca5a5;
  color: #ef4444;
}

.manager-foot {
  display: flex;
  gap: 8px;
  padding: 12px 18px;
  border-top: 1px solid #e5e7eb;
  justify-content: flex-end;
}
</style>
