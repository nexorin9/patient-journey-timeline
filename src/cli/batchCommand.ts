/**
 * 批量处理命令 - 批量生成多个患者的 HTML 时间线
 */
import chalk from 'chalk';
import path from 'path';
import fs from 'fs';
import { callPythonAnalyze } from '../python/interop';
import { TimelineRenderer } from '../renderer/timelineRenderer';
import { AnalyzeResult } from '../types/event';

/**
 * 注册 batch 子命令
 */
export function registerBatchCommand(program: any): void {
  program
    .command('batch')
    .description('批量处理多个患者轨迹，生成独立的 HTML 时间线')
    .requiredOption('-i, --input <file>', '输入包含多个患者的 JSON/CSV 文件')
    .requiredOption('-o, --output <dir>', '输出目录')
    .option('-l, --lang <lang>', '语言 (zh/en)', 'zh')
    .option('--threshold <minutes>', '异常候诊阈值（分钟）', '60')
    .action(async (options: any) => {
      try {
        console.log(chalk.cyan('[batch] 开始批量处理...'));
        console.log(chalk.gray(`  输入: ${options.input}`));
        console.log(chalk.gray(`  输出: ${options.output}`));

        // 确保输出目录存在
        if (!fs.existsSync(options.output)) {
          fs.mkdirSync(options.output, { recursive: true });
        }

        // 调用 Python 引擎进行分析
        const result = callPythonAnalyze(options.input, options.output, {
          threshold: parseInt(options.threshold, 10),
          format: 'json',
        });

        if (!result || !result.patients || result.patients.length === 0) {
          console.error(chalk.red('[batch] 错误: Python 引擎未返回有效数据'));
          process.exit(1);
        }

        console.log(chalk.green(`[batch] 分析完成，共 ${result.patients.length} 个患者`));

        // 创建 HTML 渲染器
        const renderer = new TimelineRenderer({ lang: options.lang });

        // 批量生成每个患者的 HTML
        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < result.patients.length; i++) {
          const patient = result.patients[i];
          const patientId = patient.patient_id;

          // 显示进度
          const progress = `[${i + 1}/${result.patients.length}]`;
          console.log(chalk.gray(`${progress} 处理患者 ${patientId}...`));

          try {
            // 创建患者专属目录
            const patientDir = path.join(options.output, `patient_${patientId}`);
            if (!fs.existsSync(patientDir)) {
              fs.mkdirSync(patientDir, { recursive: true });
            }

            // 提取异常列表
            const anomalies = patient.events
              .filter((e) => e.anomalies && e.anomalies.length > 0)
              .map((e) => e.anomalies![0]);

            // 生成 HTML
            const html = renderer.render(
              patientId,
              patient.events,
              patient.statistics,
              anomalies
            );

            // 保存 HTML 文件
            const outputPath = path.join(patientDir, 'timeline.html');
            renderer.saveToFile(html, outputPath);

            successCount++;
          } catch (error) {
            failCount++;
            console.warn(chalk.yellow(`  警告: 患者 ${patientId} 处理失败: ${error instanceof Error ? error.message : error}`));
          }
        }

        // 输出统计信息
        console.log(chalk.cyan('\n========== 批量处理完成 ==========\n'));
        console.log(chalk.white(`  总患者数: ${chalk.yellow(result.patients.length)}`));
        console.log(chalk.white(`  成功: ${chalk.green(successCount)}`));
        if (failCount > 0) {
          console.log(chalk.white(`  失败: ${chalk.red(failCount)}`));
        }
        console.log(chalk.white(`  输出目录: ${chalk.blue(options.output)}`));
        console.log(chalk.cyan('\n================================\n'));

        if (failCount > 0) {
          process.exit(1);
        }
      } catch (error) {
        console.error(chalk.red('[batch] 错误:'), error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}
