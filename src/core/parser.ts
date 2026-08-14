/**
 * YAML 解析器
 * 读取 YAML 文件，解析为 ResumeData 对象，校验必填字段
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import yaml from 'js-yaml';
import type { ResumeData, ValidationError } from './schema.js';

/**
 * 解析 YAML 文件为 ResumeData
 * @param filePath YAML 文件路径
 * @returns 解析后的简历数据和校验错误
 */
export function parseResumeFile(filePath: string): {
  data: ResumeData | null;
  errors: ValidationError[];
} {
  const errors: ValidationError[] = [];

  // 1. 读取文件
  let rawContent: string;
  try {
    rawContent = readFileSync(resolve(filePath), 'utf-8');
  } catch (err: any) {
    return {
      data: null,
      errors: [{ field: 'file', message: `无法读取文件: ${err.message}` }],
    };
  }

  // 2. 解析 YAML
  let parsed: any;
  try {
    parsed = yaml.load(rawContent);
  } catch (err: any) {
    return {
      data: null,
      errors: [{ field: 'yaml', message: `YAML 语法错误: ${err.message}` }],
    };
  }

  // 3. 基本校验
  if (!parsed || typeof parsed !== 'object') {
    return {
      data: null,
      errors: [{ field: 'root', message: 'YAML 内容必须是一个对象' }],
    };
  }

  if (!parsed.basics) {
    errors.push({ field: 'basics', message: '缺少必填字段 basics' });
  } else if (!parsed.basics.name) {
    errors.push({ field: 'basics.name', message: '缺少必填字段 basics.name' });
  }

  // 4. 返回结果
  if (errors.length > 0) {
    return { data: null, errors };
  }

  return { data: parsed as ResumeData, errors: [] };
}

/**
 * 解析 YAML 字符串为 ResumeData（用于 dev 模式的实时编辑）
 * @param content YAML 字符串
 * @returns 解析后的简历数据和校验错误
 */
export function parseResumeString(content: string): {
  data: ResumeData | null;
  errors: ValidationError[];
} {
  const errors: ValidationError[] = [];

  let parsed: any;
  try {
    parsed = yaml.load(content);
  } catch (err: any) {
    return {
      data: null,
      errors: [{ field: 'yaml', message: `YAML 语法错误: ${err.message}` }],
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      data: null,
      errors: [{ field: 'root', message: 'YAML 内容必须是一个对象' }],
    };
  }

  if (!parsed.basics) {
    errors.push({ field: 'basics', message: '缺少必填字段 basics' });
  } else if (!parsed.basics.name) {
    errors.push({ field: 'basics.name', message: '缺少必填字段 basics.name' });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return { data: parsed as ResumeData, errors: [] };
}
