<template>
  <div class="preview-container">
    <div class="preview-toolbar">
      <div class="toolbar-left">
        <span class="page-info">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
          </svg>
          实时预览
        </span>
        <span v-if="store.isLoading" class="loading-indicator">
          <span class="loading-dot"></span>
          渲染中
        </span>
      </div>
      <div class="toolbar-right">
        <span
          v-if="!store.isLoading && store.previewHTML"
          class="page-count"
          :class="{ 'page-warning': store.pageCount > 1 }"
        >
          <template v-if="store.pageCount === 1">{{ store.pageCount }} 页</template>
          <template v-else>{{ store.pageCount }} 页 · 超出</template>
        </span>
      </div>
    </div>
    <!-- 错误状态 -->
    <div v-if="store.renderError" class="error-state">
      <div class="error-icon">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
      </div>
      <div class="error-title">渲染失败</div>
      <div class="error-desc">{{ store.renderError }}</div>
      <button class="retry-btn" @click="store.fetchPreview()">重试</button>
    </div>
    <!-- 空状态引导 -->
    <div v-else-if="!store.previewHTML && !store.isLoading" class="empty-state">
      <div class="empty-illustration">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="16" y1="13" x2="8" y2="13"></line>
          <line x1="16" y1="17" x2="8" y2="17"></line>
          <polyline points="10 9 9 9 8 9"></polyline>
        </svg>
      </div>
      <div class="empty-title">开始创建你的简历</div>
      <div class="empty-desc">在左侧填写信息，实时预览效果</div>
      <div class="empty-steps">
        <div class="step">
          <span class="step-num">1</span>
          <span class="step-text">填写基本信息</span>
        </div>
        <div class="step-arrow">→</div>
        <div class="step">
          <span class="step-num">2</span>
          <span class="step-text">添加工作经历</span>
        </div>
        <div class="step-arrow">→</div>
        <div class="step">
          <span class="step-num">3</span>
          <span class="step-text">导出 PDF</span>
        </div>
      </div>
      <div class="empty-tips">
        <div class="tip-item">支持 **加粗** 文字</div>
        <div class="tip-item">多种布局和主题可选</div>
      </div>
    </div>
    <!-- 简历预览 -->
    <div v-if="store.previewHTML && !store.renderError" class="preview-viewport">
      <iframe
        ref="iframeRef"
        :srcdoc="store.previewHTML"
        class="preview-iframe"
        :class="{ loading: store.isLoading }"
        @load="onIframeLoad"
      ></iframe>
      <div v-if="store.isLoading" class="loading-overlay">
        <div class="loading-spinner"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useResumeStore } from '../stores/resume';

const store = useResumeStore();
const iframeRef = ref<HTMLIFrameElement | null>(null);

/** A4 页面高度 (297mm at 96dpi) */
const A4_HEIGHT_PX = 1123;

/** 注入到 iframe 中的页边线容器 class */
const BREAK_LINE_CONTAINER = 'resumecraft-page-breaks';

/**
 * iframe 加载完成后：计算页数、调整高度、注入页边线
 */
function onIframeLoad() {
  const iframe = iframeRef.value;
  if (!iframe?.contentDocument?.documentElement) return;

  // 1. 计算页数
  const contentHeight = iframe.contentDocument.documentElement.scrollHeight;
  const pages = Math.max(1, Math.ceil(contentHeight / A4_HEIGHT_PX));
  store.pageCount = pages;

  // 2. 调整 iframe 高度以匹配内容
  iframe.style.height = `${contentHeight}px`;

  // 3. 注入页边线
  injectPageBreakLines(iframe, pages);
}

/**
 * 在 iframe 中注入虚线页边线，仅在超出一页时显示
 */
function injectPageBreakLines(iframe: HTMLIFrameElement, pages: number) {
  const doc = iframe.contentDocument;
  if (!doc?.body) return;

  // 清除旧的页边线
  const oldContainer = doc.querySelector(`.${BREAK_LINE_CONTAINER}`);
  if (oldContainer) oldContainer.remove();

  // 只有一页时不显示页边线
  if (pages <= 1) return;

  // 确保 body 可以作为定位参考
  const body = doc.body;
  const currentPosition = getComputedStyle(body).position;
  if (currentPosition === 'static') {
    body.style.position = 'relative';
  }

  // 创建容器
  const container = doc.createElement('div');
  container.className = BREAK_LINE_CONTAINER;
  container.setAttribute('style', `
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    pointer-events: none;
    z-index: 9999;
  `);

  // 在每个分页处添加虚线 + 标签
  for (let i = 1; i < pages; i++) {
    const top = A4_HEIGHT_PX * i;

    // 虚线
    const line = doc.createElement('div');
    line.setAttribute('style', `
      position: absolute;
      top: ${top}px;
      left: 0;
      right: 0;
      height: 0;
      border-top: 1px dashed #c0c0c0;
    `);
    container.appendChild(line);

    // 页码标签
    const label = doc.createElement('div');
    label.setAttribute('style', `
      position: absolute;
      top: ${top - 1}px;
      right: 8px;
      font-size: 10px;
      color: #b0b0b0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: var(--color-background, #fff);
      padding: 0 6px;
      line-height: 18px;
      transform: translateY(-50%);
    `);
    label.textContent = `第 ${i + 1} 页`;
    container.appendChild(label);
  }

  // 注入打印时隐藏的样式
  let styleEl = doc.querySelector('#resumecraft-break-style') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = doc.createElement('style');
    styleEl.id = 'resumecraft-break-style';
    styleEl.textContent = `
      @media print {
        .${BREAK_LINE_CONTAINER} {
          display: none !important;
        }
      }
    `;
    doc.head.appendChild(styleEl);
  }

  body.appendChild(container);
}

/**
 * 通过浏览器打印功能导出 PDF
 * 用户在打印对话框中选择"另存为 PDF"即可
 */
function printPDF() {
  const iframe = iframeRef.value;
  if (!iframe || !iframe.contentWindow) {
    alert('预览尚未加载完成');
    return;
  }
  iframe.contentWindow.focus();
  iframe.contentWindow.print();
}

// 暴露给父组件调用
defineExpose({ printPDF });
</script>

<style scoped>
.preview-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f0f1f3;
}

.preview-toolbar {
  padding: 10px 16px;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.page-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
  color: #374151;
}

.page-info svg {
  color: #9ca3af;
}

.loading-indicator {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #9ca3af;
  font-size: 12px;
}

.loading-dot {
  width: 6px;
  height: 6px;
  background: #9ca3af;
  border-radius: 50%;
  animation: pulse 1s ease-in-out infinite;
}

.page-count {
  font-size: 11px;
  font-weight: 500;
  color: #059669;
  background: #ecfdf5;
  padding: 3px 10px;
  border-radius: 10px;
}

.page-count.page-warning {
  color: #d97706;
  background: #fffbeb;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(0.8); }
}

/* 错误状态 */
.error-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px;
}

.error-icon {
  color: #fca5a5;
  margin-bottom: 16px;
}

.error-title {
  font-size: 16px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 8px;
}

.error-desc {
  font-size: 13px;
  color: #9ca3af;
  margin-bottom: 20px;
  text-align: center;
}

.retry-btn {
  padding: 8px 20px;
  background: #fff;
  color: #374151;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.retry-btn:hover {
  background: #f9fafb;
  border-color: #d1d5db;
}

/* 空状态引导 */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px;
}

.empty-illustration {
  margin-bottom: 20px;
  color: #d1d5db;
}

.empty-title {
  font-size: 18px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 8px;
}

.empty-desc {
  font-size: 14px;
  color: #9ca3af;
  margin-bottom: 28px;
}

.empty-steps {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 28px;
}

.step {
  display: flex;
  align-items: center;
  gap: 8px;
}

.step-num {
  width: 24px;
  height: 24px;
  background: #f3f4f6;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
}

.step-text {
  font-size: 13px;
  color: #6b7280;
}

.step-arrow {
  color: #d1d5db;
  font-size: 14px;
}

.empty-tips {
  display: flex;
  gap: 16px;
}

.tip-item {
  font-size: 12px;
  color: #9ca3af;
  background: #fff;
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid #f0f0f0;
}

/* 简历预览 */
.preview-viewport {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 24px;
  overflow: auto;
  position: relative;
}

.preview-iframe {
  width: 210mm;
  min-height: 297mm;
  height: auto;
  background: #fff;
  border: none;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.08);
  border-radius: 4px;
  transition: opacity 0.2s;
}

.preview-iframe.loading {
  opacity: 0.7;
}

.loading-overlay {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.loading-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #e5e7eb;
  border-top-color: #374151;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
