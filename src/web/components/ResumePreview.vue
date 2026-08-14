<template>
  <div class="preview-container">
    <div class="preview-toolbar">
      <span class="page-info">A4 预览</span>
      <span v-if="store.isLoading" class="loading-indicator">渲染中...</span>
      <span
        v-if="!store.isLoading && store.previewHTML"
        class="page-count"
        :class="{ 'page-warning': store.pageCount > 1 }"
      >
        <template v-if="store.pageCount === 1">1 页</template>
        <template v-else>{{ store.pageCount }} 页 — 超出 1 页</template>
      </span>
    </div>
    <!-- 空状态引导 -->
    <div v-if="!store.previewHTML && !store.isLoading" class="empty-state">
      <div class="empty-icon">简历</div>
      <div class="empty-title">开始编辑你的简历</div>
      <div class="empty-desc">在左侧填写基本信息，右侧将实时预览效果</div>
      <div class="empty-tips">
        <div class="tip">输入姓名即可看到预览</div>
        <div class="tip">下方可切换布局、主题和配色</div>
        <div class="tip">编辑完成后点击右上角「导出 PDF」</div>
        <div class="tip">**加粗** 用两个星号包裹文字</div>
      </div>
    </div>
    <!-- 简历预览 -->
    <div v-else class="preview-viewport">
      <iframe
        ref="iframeRef"
        :srcdoc="store.previewHTML"
        class="preview-iframe"
        @load="onIframeLoad"
      ></iframe>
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
  background: #e5e7eb;
}

.preview-toolbar {
  padding: 8px 16px;
  background: #fff;
  border-bottom: 1px solid #d1d5db;
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  color: #6b7280;
}

.page-info {
  font-weight: 500;
}

.loading-indicator {
  color: #2563eb;
  font-size: 12px;
  animation: pulse 1s ease-in-out infinite;
}

.page-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 500;
  color: #059669;
  background: #ecfdf5;
  padding: 2px 10px;
  border-radius: 10px;
}

.page-count.page-warning {
  color: #d97706;
  background: #fffbeb;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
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

.empty-icon {
  font-size: 24px;
  font-weight: 700;
  color: #9ca3af;
  margin-bottom: 16px;
}

.empty-title {
  font-size: 18px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 8px;
}

.empty-desc {
  font-size: 14px;
  color: #6b7280;
  margin-bottom: 24px;
}

.empty-tips {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tip {
  font-size: 13px;
  color: #6b7280;
  background: rgba(255, 255, 255, 0.8);
  padding: 8px 16px;
  border-radius: 8px;
}

/* 简历预览 */
.preview-viewport {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 20px;
  overflow: auto;
}

.preview-iframe {
  width: 210mm;
  min-height: 297mm;
  height: auto;
  background: #fff;
  border: none;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  border-radius: 2px;
}
</style>
