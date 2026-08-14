<template>
  <div class="style-panel">
    <div class="panel-header">
      <h3 class="panel-title">样式</h3>
      <div class="page-indicator" :class="{ 'page-warn': store.pageCount > 1 }">
        <span v-if="store.pageCount === 1">1 页</span>
        <span v-else>{{ store.pageCount }} 页</span>
      </div>
    </div>

    <div class="style-group">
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
    </div>

    <div class="style-group">
      <div class="style-row">
        <label>配色</label>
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
      <div class="style-row color-row-detail">
        <input type="color" v-model="store.primaryColor" @input="store.fetchPreview()" class="color-input" />
        <span class="color-value">{{ store.primaryColor }}</span>
      </div>
    </div>

    <div class="style-group advanced-controls" :class="{ expanded: showAdvanced }">
      <button class="advanced-toggle" @click="showAdvanced = !showAdvanced">
        <span>排版微调</span>
        <svg class="toggle-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline :points="showAdvanced ? '18 15 12 9 6 15' : '6 9 12 15 18 9'"></polyline>
        </svg>
      </button>
      <div v-if="showAdvanced" class="advanced-content">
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
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useResumeStore } from '../stores/resume';

const store = useResumeStore();
const showAdvanced = ref(false);

const presetColors = [
  '#1E3A5F', // 深蓝（专业）
  '#8B5A83', // 紫（创意）
  '#059669', // 绿（森林）
  '#B45309', // 橙（暖色）
  '#374151', // 深灰（学术）
  '#0f172a', // 暗夜
  '#0891B2', // 青
  '#dc2626', // 红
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
  padding: 14px 16px;
  border-top: 1px solid #e5e7eb;
  background: #fafafa;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.panel-title {
  font-size: 13px;
  font-weight: 600;
  color: #374151;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.page-indicator {
  font-size: 11px;
  font-weight: 500;
  color: #059669;
  background: #ecfdf5;
  padding: 3px 10px;
  border-radius: 10px;
}

.page-indicator.page-warn {
  color: #d97706;
  background: #fffbeb;
}

.style-group {
  margin-bottom: 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid #f0f0f0;
}

.style-group:last-child {
  border-bottom: none;
  margin-bottom: 0;
  padding-bottom: 0;
}

.style-row {
  margin-bottom: 10px;
}

.style-row:last-child {
  margin-bottom: 0;
}

.style-row > label {
  display: block;
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 5px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.style-row select {
  width: 100%;
  padding: 7px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  background: #fff;
  cursor: pointer;
  color: #374151;
}

.style-row select:focus {
  outline: none;
  border-color: #9ca3af;
  box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.05);
}

.color-row-detail {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.color-input {
  width: 28px;
  height: 28px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  cursor: pointer;
  padding: 2px;
  background: #fff;
}

.color-value {
  font-size: 12px;
  color: #9ca3af;
  font-family: monospace;
}

.slider-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.slider-row input[type="range"] {
  flex: 1;
  accent-color: #374151;
}

.slider-value {
  font-size: 11px;
  color: #9ca3af;
  font-family: monospace;
  min-width: 36px;
  text-align: right;
}

.color-presets {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.color-swatch {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  transition: all 0.15s;
}

.color-swatch:hover {
  transform: scale(1.1);
}

.color-swatch.active {
  border-color: #fff;
  box-shadow: 0 0 0 2px #374151;
}

/* Advanced controls */
.advanced-controls {
  border-bottom: none;
  margin-bottom: 0;
  padding-bottom: 0;
}

.advanced-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 0;
  background: none;
  border: none;
  cursor: pointer;
  font-size: 12px;
  color: #6b7280;
  font-weight: 500;
}

.advanced-toggle:hover {
  color: #374151;
}

.toggle-icon {
  transition: transform 0.2s;
}

.advanced-content {
  padding-top: 10px;
}
</style>
