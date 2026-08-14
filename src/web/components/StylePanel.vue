<template>
  <div class="style-panel">
    <h3 class="panel-title">样式调整</h3>

    <!-- 布局选择 -->
    <div class="style-row">
      <label>布局</label>
      <select v-model="store.layout" @change="store.fetchPreview()">
        <option v-for="l in store.availableLayouts" :key="l.key" :value="l.key">{{ l.label }}</option>
      </select>
    </div>

    <!-- 主题选择 -->
    <div class="style-row">
      <label>主题</label>
      <select v-model="store.theme" @change="onThemeChange()">
        <option v-for="t in store.availableThemes" :key="t.key" :value="t.key">{{ t.label }}</option>
      </select>
    </div>

    <!-- 主色 -->
    <div class="style-row">
      <label>主色</label>
      <div class="color-picker">
        <input type="color" v-model="store.primaryColor" @input="store.fetchPreview()" />
        <span class="color-value">{{ store.primaryColor }}</span>
      </div>
    </div>

    <!-- 字体大小 -->
    <div class="style-row">
      <label>字体大小</label>
      <div class="slider-row">
        <input
          type="range"
          v-model.number="store.fontSize"
          min="12"
          max="18"
          step="1"
          @input="store.fetchPreview()"
        />
        <span class="slider-value">{{ store.fontSize }}px</span>
      </div>
    </div>

    <!-- 快速预设色 -->
    <div class="style-row">
      <label>快速配色</label>
      <div class="color-presets">
        <button
          v-for="color in presetColors"
          :key="color"
          class="color-swatch"
          :class="{ active: store.primaryColor === color }"
          :style="{ background: color }"
          @click="store.primaryColor = color; store.fetchPreview()"
          :title="color"
        ></button>
      </div>
    </div>

    <!-- 排版微调 -->
    <div class="style-row">
      <label>行距</label>
      <div class="slider-row">
        <input
          type="range"
          v-model.number="store.spacingLine"
          min="1.2"
          max="2.0"
          step="0.05"
          @input="store.fetchPreview()"
        />
        <span class="slider-value">{{ store.spacingLine.toFixed(2) }}</span>
      </div>
    </div>

    <div class="style-row">
      <label>段间距</label>
      <div class="slider-row">
        <input
          type="range"
          v-model.number="store.spacingSection"
          min="12"
          max="40"
          step="1"
          @input="store.fetchPreview()"
        />
        <span class="slider-value">{{ store.spacingSection }}px</span>
      </div>
    </div>

    <div class="style-row">
      <label>条目间距</label>
      <div class="slider-row">
        <input
          type="range"
          v-model.number="store.spacingItem"
          min="6"
          max="28"
          step="1"
          @input="store.fetchPreview()"
        />
        <span class="slider-value">{{ store.spacingItem }}px</span>
      </div>
    </div>

    <!-- 页数提示 -->
    <div class="style-row page-indicator" :class="{ 'page-warn': store.pageCount > 1 }">
      <span v-if="store.pageCount === 1">当前 1 页</span>
      <span v-else>当前 {{ store.pageCount }} 页 — 建议精简内容或缩小字号</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useResumeStore } from '../stores/resume';

const store = useResumeStore();

const presetColors = [
  '#2563EB', // 蓝
  '#7C3AED', // 紫
  '#059669', // 绿
  '#DC2626', // 红
  '#D97706', // 橙
  '#374151', // 灰
  '#0891B2', // 青
  '#BE185D', // 粉
];

function onThemeChange() {
  // 切换主题时重置主色 + 间距为该主题默认值（采纳该主题整体视觉语言）
  const t = store.availableThemes.find((x) => x.key === store.theme);
  if (t) {
    store.primaryColor = t.primaryColor;
    store.spacingLine = t.spacing.line;
    store.spacingSection = t.spacing.section;
    store.spacingItem = t.spacing.item;
  }
  store.fetchPreview();
}
</script>

<style scoped>
.style-panel {
  padding: 16px;
  border-top: 1px solid #e5e7eb;
}

.panel-title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 14px;
}

.style-row {
  margin-bottom: 14px;
}

.style-row > label {
  display: block;
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 4px;
  font-weight: 500;
}

.style-row select {
  width: 100%;
  padding: 6px 10px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 13px;
  background: #fff;
  cursor: pointer;
}

.style-row select:focus {
  outline: none;
  border-color: #2563eb;
}

.color-picker {
  display: flex;
  align-items: center;
  gap: 8px;
}

.color-picker input[type="color"] {
  width: 32px;
  height: 32px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  cursor: pointer;
  padding: 2px;
}

.color-value {
  font-size: 12px;
  color: #6b7280;
  font-family: monospace;
}

.slider-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.slider-row input[type="range"] {
  flex: 1;
  accent-color: #2563eb;
}

.slider-value {
  font-size: 12px;
  color: #6b7280;
  font-family: monospace;
  min-width: 36px;
}

.color-presets {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.color-swatch {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: 2px solid transparent;
  cursor: pointer;
  transition: all 0.15s;
}

.color-swatch:hover {
  transform: scale(1.15);
}

.color-swatch.active {
  border-color: #1f2937;
  box-shadow: 0 0 0 2px #fff, 0 0 0 4px #1f2937;
}

.page-indicator {
  font-size: 12px;
  color: #059669;
  background: #ecfdf5;
  padding: 6px 10px;
  border-radius: 6px;
  text-align: center;
}

.page-indicator.page-warn {
  color: #d97706;
  background: #fffbeb;
}
</style>
