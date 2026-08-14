/**
 * 本地开发服务器
 * 提供前端静态文件 + 渲染 API + PDF 导出
 */

import express from 'express';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { parseResumeFile } from '../core/parser.js';
import { renderHTML, listLayouts, listThemes, loadTheme } from '../core/renderer.js';
import type { ResumeData } from '../core/schema.js';

export interface DevServerOptions {
  port?: number;
  yamlFile?: string;
}

export function createDevServer(options: DevServerOptions = {}) {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // ── API: 加载示例简历 ──
  app.get('/api/example', (_req, res) => {
    if (options.yamlFile && existsSync(options.yamlFile)) {
      const { data, errors } = parseResumeFile(options.yamlFile);
      if (data) {
        res.json(data);
        return;
      }
    }
    // 回退到内置示例
    const examplePath = resolve(
      new URL('../../example/resume.yaml', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')
    );
    if (existsSync(examplePath)) {
      const { data } = parseResumeFile(examplePath);
      if (data) {
        res.json(data);
        return;
      }
    }
    res.json({ basics: { name: '', title: '' } });
  });

  // ── API: 列出可用布局（含中文名） ──
  const layoutLabels: Record<string, string> = {
    'two-column': '双栏',
    'single-column': '单栏',
    'sidebar': '侧边栏',
    'card': '卡片',
    'timeline': '时间轴',
    'skillbar': '技能进度条',
    'minimal': '极简',
    'banner': '横幅',
  };
  app.get('/api/layouts', (_req, res) => {
    res.json(listLayouts().map(key => ({ key, label: layoutLabels[key] || key })));
  });

  // ── API: 列出可用主题（含中文名 + 主色 + spacing 默认值，供前端切主题时重置） ──
  const themeLabels: Record<string, string> = {
    'professional': '专业',
    'creative': '创意',
    'academic': '学术',
    'forest': '森林',
    'sunset': '日落',
    'dark': '暗夜',
  };
  app.get('/api/themes', (_req, res) => {
    res.json(listThemes().map(key => {
      const t = loadTheme(key);
      return {
        key,
        label: themeLabels[key] || key,
        primaryColor: t.colors.primary,
        spacing: {
          section: parseFloat(t.spacing.section),
          item: parseFloat(t.spacing.item),
          line: parseFloat(t.spacing.line),
        },
      };
    }));
  });

  // ── API: 保存简历数据到文件 ──
  app.post('/api/save', (req, res) => {
    try {
      const data = req.body;
      const saveDir = resolve(process.cwd(), '.resumecraft');
      if (!existsSync(saveDir)) {
        mkdirSync(saveDir, { recursive: true });
      }
      const savePath = join(saveDir, 'resume.json');
      writeFileSync(savePath, JSON.stringify(data, null, 2), 'utf-8');
      res.json({ success: true, path: savePath });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── API: 渲染 HTML 预览 ──
  app.post('/api/render', (req, res) => {
    try {
      const { data, layout, theme, primaryColor, fontSize, spacingLine, spacingSection, spacingItem } = req.body;

      // 校验 data
      if (!data || !data.basics || !data.basics.name) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send('<html><body style="display:flex;align-items:center;justify-content:center;height:100vh;color:#9ca3af;font-family:sans-serif"><p>请填写姓名后预览</p></body></html>');
        return;
      }

      const renderOpts = {
        layout: layout || 'two-column',
        theme: theme || 'professional',
        primaryColor: primaryColor,
        fontSize: fontSize,
        spacingLine, spacingSection, spacingItem,
      };

      const html = renderHTMLWithOverrides(data, renderOpts);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (err: any) {
      console.error('渲染错误:', err.message);
      res.status(500).send(`渲染失败: ${err.message}`);
    }
  });

  // ── API: 导出 PDF（已废弃，前端改用 window.print()） ──
  // 保留接口但返回提示信息
  app.post('/api/export/pdf', (_req, res) => {
    res.status(410).json({
      error: '此接口已废弃，请使用浏览器的打印功能导出 PDF',
      hint: '点击页面右上角「导出 PDF」按钮，在打印对话框中选择「另存为 PDF」',
    });
  });

  // ── 静态文件：开发时由 Vite 代理，生产时从 dist/web 提供服务 ──
  const webDistPath = resolve(
    new URL('../../dist/web', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')
  );
  if (existsSync(webDistPath)) {
    app.use(express.static(webDistPath));
    // SPA fallback
    app.get('*', (_req, res) => {
      res.sendFile(join(webDistPath, 'index.html'));
    });
  }

  return app;
}

/**
 * 带自定义覆盖的渲染
 * 允许前端传入主色和字体大小覆盖主题默认值
 */
function renderHTMLWithOverrides(
  data: ResumeData,
  opts: {
    layout: string; theme: string;
    primaryColor?: string; fontSize?: number;
    spacingLine?: number; spacingSection?: number; spacingItem?: number;
  }
): string {
  const html = renderHTML(data, { layout: opts.layout, theme: opts.theme });

  // 注入自定义样式覆盖
  let overrides = '';
  if (opts.primaryColor) {
    overrides += `:root { --color-primary: ${opts.primaryColor}; }\n`;
  }
  if (opts.fontSize) {
    // 覆盖基准字号变量，所有 calc 字号等比缩放；.resume 宽度仍恒为 A4，打印兼容
    overrides += `:root { --font-base: ${opts.fontSize}px; }\n`;
  }
  // 间距覆盖：行距无单位（line-height 接受倍数），段/条目间距带 px（margin 长度）
  if (opts.spacingLine != null) {
    overrides += `:root { --spacing-line: ${opts.spacingLine}; }\n`;
  }
  if (opts.spacingSection != null) {
    overrides += `:root { --spacing-section: ${opts.spacingSection}px; }\n`;
  }
  if (opts.spacingItem != null) {
    overrides += `:root { --spacing-item: ${opts.spacingItem}px; }\n`;
  }

  if (overrides) {
    return html.replace('</head>', `<style>${overrides}</style>\n</head>`);
  }

  return html;
}
