/**
 * CLI 命令框架 - 使用 commander.js 实现
 */
import { Command } from 'commander';
import path from 'path';
import fs from 'fs';
import { callPythonAnalyze, callPythonVisualize } from '../python/interop';
import { AnalyzeResult } from '../types/event';
import { registerAnalyzeCommand } from './analyzeCommand';
import { registerBatchCommand } from './batchCommand';
import { registerStatsCommand } from './statsCommand';
import { registerQueryCommand } from './queryCommand';

/** 注册所有 CLI 命令 */
export function registerCommands(program: Command): void {
  // 注册 analyze 子命令（使用 rich 库）
  registerAnalyzeCommand(program);
  // 注册 batch 子命令（批量生成 HTML）
  registerBatchCommand(program);
  // 注册 stats 子命令（全院统计）
  registerStatsCommand(program);
  // 注册 query 子命令（单患者查询）
  registerQueryCommand(program);
  program
    .command('visualize')
    .description('生成 HTML 时间线可视化')
    .requiredOption('-i, --input <file>', '输入 JSON/CSV 文件路径')
    .requiredOption('-o, --output <file>', '输出 HTML 文件路径')
    .option('-l, --lang <lang>', '语言 (zh/en)', 'zh')
    .option('--threshold <minutes>', '异常候诊阈值（分钟）', '60')
    .action(async (options) => {
      try {
        console.log(`[visualize] 输入: ${options.input}`);
        console.log(`[visualize] 输出: ${options.output}`);
        console.log(`[visualize] 语言: ${options.lang}`);

        // 调用 Python 引擎进行分析
        const outputDir = path.dirname(options.output);
        const result = callPythonAnalyze(options.input, outputDir, {
          threshold: parseInt(options.threshold, 10),
          format: 'json',
        });

        if (!result || !result.patients || result.patients.length === 0) {
          console.error('[visualize] 错误: Python 引擎未返回有效数据');
          process.exit(1);
        }

        // 生成 HTML（这里直接调用，后续 renderer 会完成）
        console.log(`[visualize] 分析完成: ${result.patients.length} 个患者轨迹`);

        // 输出结果供后续渲染使用
        const outputJson = options.output.replace('.html', '.json');
        fs.writeFileSync(outputJson, JSON.stringify(result, null, 2), 'utf-8');
        console.log(`[visualize] JSON 结果已保存: ${outputJson}`);
        console.log('[visualize] 请使用 renderer 模块生成最终 HTML');
      } catch (error) {
        console.error('[visualize] 错误:', error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}

/** 默认导出的命令配置 */
export const commands = {
  visualize: 'visualize',
  analyze: 'analyze',
  batch: 'batch',
  stats: 'stats',
  query: 'query',
};
