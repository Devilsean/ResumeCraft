/**
 * resume build 命令
 * 解析 YAML → 渲染 HTML → 导出 HTML（PDF 请使用 resume dev 浏览器打印）
 */

import { parseResumeFile } from '../core/parser.js';
import { renderHTML } from '../core/renderer.js';
import { exportHTML } from '../core/exporter.js';
import type { RenderOptions, ExportOptions } from '../core/schema.js';

export interface BuildCommandOptions {
  layout?: string;
  theme?: string;
  output?: string;
  format?: string;
  preview?: boolean;
}

export async function buildCommand(yamlFile: string, options: BuildCommandOptions): Promise<void> {
  console.log('正在构建简历...');

  // 1. 解析 YAML
  const { data, errors } = parseResumeFile(yamlFile);
  if (!data || errors.length > 0) {
    console.error('简历内容有误:');
    for (const err of errors) {
      console.error(`   ${err.field}: ${err.message}`);
    }
    process.exit(1);
  }

  // 2. 渲染 HTML
  const renderOpts: RenderOptions = {
    layout: options.layout || 'two-column',
    theme: options.theme || 'professional',
  };

  let html: string;
  try {
    html = renderHTML(data, renderOpts);
  } catch (err: any) {
    console.error(`渲染失败: ${err.message}`);
    process.exit(1);
  }

  // 3. 导出
  const format = options.format || 'html';
  const outputPath = options.output || `./output/${data.basics.name}_简历.html`;

  const exportOpts: ExportOptions = {
    format: 'html',
    output: outputPath,
  };

  try {
    await exportHTML(html, exportOpts);
  } catch (err: any) {
    console.error(`导出失败: ${err.message}`);
    process.exit(1);
  }

  // 提示 PDF 导出方式
  if (format === 'pdf') {
    console.log('');
    console.log('PDF 导出提示:');
    console.log('   1. 运行 resume dev 启动编辑器');
    console.log('   2. 点击右上角「导出 PDF」按钮');
    console.log('   3. 在浏览器打印对话框中选择「另存为 PDF」');
    console.log('');
    console.log('   已先生成 HTML 文件，可直接在浏览器中打开后打印为 PDF。');
  }
}
