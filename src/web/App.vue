<template>
  <div class="app-layout">
    <!-- 顶部工具栏 -->
    <header class="toolbar">
      <div class="toolbar-left">
        <div class="logo-group">
          <span class="logo-text">ResumeCraft</span>
          <span class="logo-tagline">专业简历制作</span>
        </div>
        <div class="toolbar-divider"></div>
        <select
          class="resume-select"
          :value="store.currentId"
          @change="onSwitchResume(($event.target as HTMLSelectElement).value)"
          :title="'切换简历'"
        >
          <option v-for="r in store.resumeList" :key="r.id" :value="r.id">{{ r.name }}</option>
        </select>
        <button class="btn-ghost" @click="showManager = true">管理简历</button>
      </div>
      <div class="toolbar-right">
        <div class="save-status" :class="store.saveStatus">
          <span v-if="store.saveStatus === 'saved'" class="status-dot saved"></span>
          <span v-else-if="store.saveStatus === 'saving'" class="status-dot saving"></span>
          <span class="status-text">{{ store.saveStatus === 'saved' ? '已保存' : store.saveStatus === 'saving' ? '保存中' : '' }}</span>
        </div>
        <button class="btn-ghost btn-danger-text" @click="handleClear()">清空</button>
        <button class="btn-primary" @click="handleExportPDF()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="12" y1="18" x2="12" y2="12"></line>
            <line x1="9" y1="15" x2="12" y2="12"></line>
            <line x1="15" y1="15" x2="12" y2="12"></line>
          </svg>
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
      <div class="left-panel" :style="{ width: leftPanelWidth + 'px' }">
        <div class="left-scroll">
          <EditorForm />
        </div>
        <StylePanel />
      </div>

      <!-- 可拖拽分隔条 -->
      <div
        class="resize-handle"
        @mousedown="startResize"
        :class="{ active: isResizing }"
      >
        <div class="handle-line"></div>
      </div>

      <!-- 右侧预览 -->
      <div class="right-panel">
        <ResumePreview ref="previewRef" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useResumeStore } from './stores/resume';
import EditorForm from './components/EditorForm.vue';
import ResumePreview from './components/ResumePreview.vue';
import StylePanel from './components/StylePanel.vue';

const store = useResumeStore();
const previewRef = ref<InstanceType<typeof ResumePreview> | null>(null);

// 简历管理面板显隐
const showManager = ref(false);

// 面板宽度调整
const leftPanelWidth = ref(400);
const isResizing = ref(false);
const MIN_WIDTH = 320;
const MAX_WIDTH = 600;

onMounted(() => {
  store.initialize();
  // 恢复用户偏好的宽度
  const savedWidth = localStorage.getItem('resumecraft-panel-width');
  if (savedWidth) {
    const w = parseInt(savedWidth, 10);
    if (w >= MIN_WIDTH && w <= MAX_WIDTH) {
      leftPanelWidth.value = w;
    }
  }
});

onUnmounted(() => {
  document.removeEventListener('mousemove', onResize);
  document.removeEventListener('mouseup', stopResize);
});

function startResize(e: MouseEvent) {
  isResizing.value = true;
  document.addEventListener('mousemove', onResize);
  document.addEventListener('mouseup', stopResize);
  e.preventDefault();
}

function onResize(e: MouseEvent) {
  if (!isResizing.value) return;
  const container = document.querySelector('.main-area');
  if (!container) return;
  const rect = container.getBoundingClientRect();
  const newWidth = e.clientX - rect.left;
  if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
    leftPanelWidth.value = newWidth;
  }
}

function stopResize() {
  if (isResizing.value) {
    isResizing.value = false;
    localStorage.setItem('resumecraft-panel-width', String(leftPanelWidth.value));
    document.removeEventListener('mousemove', onResize);
    document.removeEventListener('mouseup', stopResize);
  }
}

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
/* 全局样式 & Design Tokens */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body, #app {
  height: 100%;
  overflow: hidden;
}

:root {
  /* 文字层级 */
  --text-xs: 11px;
  --text-sm: 12px;
  --text-base: 14px;
  --text-lg: 15px;
  --text-xl: 18px;

  /* 间距 */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;

  /* 圆角 */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-full: 9999px;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  color: #1f2937;
  background: #f0f1f3;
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
  height: 52px;
  background: #fff;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  flex-shrink: 0;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.logo-group {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.logo-text {
  font-size: 15px;
  font-weight: 700;
  color: #1f2937;
  letter-spacing: -0.3px;
}

.logo-tagline {
  font-size: 10px;
  color: #9ca3af;
  letter-spacing: 0.5px;
}

.toolbar-divider {
  width: 1px;
  height: 20px;
  background: #e5e7eb;
}

.save-status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #6b7280;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.status-dot.saved {
  background: #10b981;
}

.status-dot.saving {
  background: #f59e0b;
  animation: pulse 1s ease-in-out infinite;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-ghost {
  padding: 6px 12px;
  background: transparent;
  color: #6b7280;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-ghost:hover {
  background: #f3f4f6;
  color: #374151;
}

.btn-danger-text {
  color: #ef4444;
}

.btn-danger-text:hover {
  background: #fef2f2;
  color: #dc2626;
}

.btn-primary {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 16px;
  background: #1f2937;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-primary:hover {
  background: #111827;
}

.btn-primary:active {
  transform: scale(0.98);
}

.btn-secondary {
  padding: 7px 14px;
  background: #fff;
  color: #374151;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-secondary:hover {
  background: #f9fafb;
  border-color: #d1d5db;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.main-area {
  flex: 1;
  display: flex;
  overflow: hidden;
  background: #f8f9fa;
  user-select: none;
}

.left-panel {
  min-width: 320px;
  max-width: 600px;
  background: #ffffff;
  border-right: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 2px 0 8px rgba(0, 0, 0, 0.03);
}

.left-scroll {
  flex: 1;
  overflow-y: auto;
  user-select: text;
}

.right-panel {
  flex: 1;
  overflow: hidden;
  background: #f0f1f3;
}

/* ── 可拖拽分隔条 ── */
.resize-handle {
  width: 12px;
  cursor: col-resize;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  transition: background 0.15s;
  flex-shrink: 0;
  position: relative;
  margin-left: -6px;
  z-index: 10;
}

.resize-handle::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 4px;
  height: 48px;
  background: #d1d5db;
  border-radius: 2px;
  opacity: 0;
  transition: opacity 0.2s;
}

.resize-handle:hover::before,
.resize-handle.active::before {
  opacity: 1;
  background: #9ca3af;
}

/* ── 简历切换下拉 ── */
.resume-select {
  padding: 5px 28px 5px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E") no-repeat right 8px center;
  color: #374151;
  cursor: pointer;
  max-width: 160px;
  appearance: none;
}

.resume-select:focus {
  outline: none;
  border-color: #9ca3af;
  box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.05);
}

/* ── 简历管理面板 ── */
.manager-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 80px;
  z-index: 1000;
}

.manager-panel {
  width: 440px;
  max-height: 70vh;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.manager-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px;
  border-bottom: 1px solid #f3f4f6;
}

.manager-title {
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

.manager-close {
  background: none;
  border: none;
  font-size: 18px;
  color: #9ca3af;
  cursor: pointer;
  padding: 4px;
  line-height: 1;
  border-radius: 4px;
  transition: all 0.15s;
}

.manager-close:hover {
  color: #374151;
  background: #f3f4f6;
}

.manager-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.manager-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: #fafafa;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  transition: all 0.2s ease;
  cursor: pointer;
}

.manager-item:hover {
  background: #f5f5f5;
  border-color: #e5e7eb;
  transform: translateY(-1px);
}

.manager-item.active {
  border-color: #374151;
  background: #374151;
}

.manager-item.active .manager-name {
  color: #fff;
}

.manager-item.active .mini-btn {
  background: rgba(255, 255, 255, 0.15);
  border-color: rgba(255, 255, 255, 0.3);
  color: #fff;
}

.manager-item.active .mini-btn:hover {
  background: rgba(255, 255, 255, 0.25);
}

.manager-item.active .mini-btn.btn-danger:hover {
  background: rgba(239, 68, 68, 0.3);
}

.manager-name {
  flex: 1;
  font-size: 14px;
  color: #1f2937;
  background: transparent;
  border: none;
  border-bottom: 1px dashed transparent;
  outline: none;
  cursor: text;
  font-weight: 500;
}

.manager-name:focus {
  border-bottom-color: #1f2937;
}

.manager-actions {
  display: flex;
  gap: 6px;
}

.mini-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 14px;
  color: #6b7280;
  cursor: pointer;
  transition: all 0.15s;
}

.mini-btn:hover {
  background: #fff;
  color: #374151;
  border-color: #d1d5db;
}

.mini-btn.btn-danger:hover {
  background: #fef2f2;
  border-color: #fca5a5;
  color: #ef4444;
}

.manager-foot {
  display: flex;
  gap: 10px;
  padding: 16px 20px;
  border-top: 1px solid #f3f4f6;
  justify-content: flex-end;
}
</style>
