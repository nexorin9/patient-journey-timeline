/**
 * CLI 分析摘要命令 - 使用 rich 库输出彩色分析摘要
 */
import chalk from 'chalk';
import Table from 'cli-table3';
import path from 'path';
import fs from 'fs';
import { callPythonAnalyze } from '../python/interop';
import { AnalyzeResult } from '../types/event';

/**
 * 打印彩色分析摘要到终端
 */
export function printAnalyzeSummary(result: AnalyzeResult, format: 'table' | 'json'): void {
  if (format === 'json') {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  // 标题
  console.log(chalk.bold.cyan('\n========== 患者就诊轨迹分析摘要 ==========\n'));

  // 总体统计
  console.log(chalk.white('【总体统计】'));
  console.log(`  患者总数: ${chalk.yellow(result.global_statistics.total_patients)}`);
  console.log(`  事件总数: ${chalk.blue(result.global_statistics.total_events)}`);
  console.log(`  异常总数: ${chalk.red(result.global_statistics.total_anomalies)}`);
  console.log();

  // 事件类型统计表
  console.log(chalk.white('【各类型事件统计】'));
  const table = new Table({
    head: ['类型', '数量'],
    colWidths: [20, 10],
  });

  // 汇总各类型事件
  const eventTypeCounts: Record<string, number> = {};
  for (const patient of result.patients) {
    for (const event of patient.events) {
      const type = event.event_type;
      eventTypeCounts[type] = (eventTypeCounts[type] || 0) + 1;
    }
  }

  const eventTypeLabels: Record<string, string> = {
    register: '挂号',
    wait: '候诊',
    exam: '问诊',
    lab: '检验',
    image: '影像检查',
    injection: '输液',
    dispensary: '取药',
    inpatient: '入院',
    discharge: '离院',
    other: '其他',
  };

  for (const [type, count] of Object.entries(eventTypeCounts)) {
    const label = eventTypeLabels[type] || type;
    table.push([label, count.toString()]);
  }
  console.log(table.toString());

  // Top 3 异常患者
  console.log(chalk.white('【Top 3 异常患者】'));
  const topPatients = result.patients
    .filter(t => t.statistics.anomaly_count > 0)
    .sort((a, b) => b.statistics.anomaly_count - a.statistics.anomaly_count)
    .slice(0, 3);

  if (topPatients.length === 0) {
    console.log('  无异常患者');
  } else {
    topPatients.forEach((t, i) => {
      const rank = i + 1;
      const color = rank === 1 ? chalk.yellow : chalk.gray;
      console.log(
        `  ${color(`${rank}.`)} 患者 ${chalk.cyan(t.patient_id)}: ` +
        `${chalk.red(t.statistics.anomaly_count)} 个异常 ` +
        `(总时长: ${chalk.blue(t.statistics.total_duration_minutes)}分钟)`
      );
    });
  }

  console.log(chalk.bold.cyan('\n============================================\n'));
}

/**
 * 从 JSON 文件加载分析结果
 */
export function loadAnalyzeResult(inputFile: string): AnalyzeResult | null {
  try {
    const content = fs.readFileSync(inputFile, 'utf-8');
    return JSON.parse(content) as AnalyzeResult;
  } catch {
    return null;
  }
}

/**
 * 注册 analyze 子命令
 */
export function registerAnalyzeCommand(program: any): void {
  program
    .command('analyze')
    .description('输出分析摘要到终端（彩色输出）')
    .requiredOption('-i, --input <file>', '输入 JSON/CSV 文件路径')
    .option('-f, --format <format>', '输出格式 (table/json)', 'table')
    .option('--threshold <minutes>', '异常候诊阈值（分钟）', '60')
    .action(async (options: any) => {
      try {
        console.log(`[analyze] 输入: ${options.input}`);

        const outputDir = path.dirname(options.input) || '.';
        const result = callPythonAnalyze(options.input, outputDir, {
          threshold: parseInt(options.threshold, 10),
          format: 'json',
        });

        if (!result) {
          console.error(chalk.red('[analyze] 错误: Python 引擎未返回有效数据'));
          process.exit(1);
        }

        printAnalyzeSummary(result, options.format);
      } catch (error) {
        console.error(chalk.red('[analyze] 错误:'), error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}