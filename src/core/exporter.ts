/**
 * 导出器
 * HTML 导出为文件；PDF 导出已迁移至浏览器打印方式
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import type { ExportOptions } from './schema.js';

/**
 * 将 HTML 内容导出为 HTML 文件
 * @param html 渲染好的 HTML 字符串
 * @param options 导出选项
 */
export async function exportHTML(html: string, options: ExportOptions): Promise<void> {
  const { output } = options;
  const outputPath = resolve(output);

  // 确保输出目录存在
  await mkdir(dirname(outputPath), { recursive: true });

  await writeFile(outputPath, html, 'utf-8');
  console.log(`HTML 已导出: ${outputPath}`);
}
