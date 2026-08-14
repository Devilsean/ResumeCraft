#!/usr/bin/env node

/**
 * Resumecraft CLI 入口
 * 内容一次写，模板随便换 — 程序员简历格式工具
 */

import { Command } from 'commander';
import { buildCommand } from './build.js';
import { devCommand } from './dev.js';
import { listLayouts, listThemes } from '../core/renderer.js';

const program = new Command();

program
  .name('resume')
  .description('ResumeCraft — 内容一次写，模板随便换')
  .version('0.1.0');

program
  .command('dev')
  .description('启动本地开发服务器，浏览器实时编辑简历')
  .option('-p, --port <number>', 'API 服务器端口', '3000')
  .option('-y, --yaml <path>', '加载 YAML 简历文件')
  .action(async (options: any) => {
    await devCommand({
      port: parseInt(options.port),
      yaml: options.yaml,
    });
  });

program
  .command('build')
  .description('从 YAML 构建简历 PDF/HTML')
  .argument('<yaml>', '简历 YAML 文件路径')
  .option('-l, --layout <name>', '布局模板', 'two-column')
  .option('-t, --theme <name>', '主题风格', 'professional')
  .option('-o, --output <path>', '输出文件路径')
  .option('-f, --format <type>', '输出格式: pdf | html', 'pdf')
  .option('-p, --preview', '导出前预览（打开浏览器）')
  .action(async (yaml: string, options: any) => {
    await buildCommand(yaml, options);
  });

program
  .command('list')
  .description('列出可用的布局模板和主题')
  .action(() => {
    console.log('\n可用布局模板:');
    for (const name of listLayouts()) {
      console.log(`   - ${name}`);
    }
    console.log('\n可用主题:');
    for (const name of listThemes()) {
      console.log(`   - ${name}`);
    }
    console.log();
  });

program.parse();
