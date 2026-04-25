/**
 * 单患者查询命令 - 根据患者ID查询轨迹数据
 */
import chalk from 'chalk';
import path from 'path';
import fs from 'fs';
import { loadAnalyzeResult } from './analyzeCommand';
import { TimelineRenderer } from '../renderer/timelineRenderer';

/**
 * 注册 query 子命令
 */
export function registerQueryCommand(program: any): void {
  program
    .command('query')
    .description('根据患者ID查询轨迹数据，输出该患者的摘要信息和HTML路径')
    .requiredOption('-i, --input <file>', '输入包含多个患者的 JSON/CSV 文件或批量结果目录')
    .requiredOption('--id <patient_id>', '患者ID')
    .option('-o, --output <file>', '输出 HTML 文件路径（可选）')
    .option('-l, --lang <lang>', '语言 (zh/en)', 'zh')
    .option('--threshold <minutes>', '异常候诊阈值（分钟）', '60')
    .action(async (options: any) => {
      try {
        console.log(chalk.cyan('[query] 开始查询患者...'));
        console.log(chalk.gray(`  患者ID: ${options.id}`));
        console.log(chalk.gray(`  输入: ${options.input}`));

        // 判断输入是文件还是目录
        const inputPath = options.input;
        const isDir = fs.existsSync(inputPath) && fs.statSync(inputPath).isDirectory();

        let patientTimeline = null;

        if (isDir) {
          // 输入是目录，查找患者专属目录下的 timeline.html
          const patientDir = path.join(inputPath, `patient_${options.id}`);
          const timelinePath = path.join(patientDir, 'timeline.html');

          if (fs.existsSync(timelinePath)) {
            console.log(chalk.green(`[query] 找到患者 ${options.id} 的时间线: ${timelinePath}`));

            // 读取分析结果JSON（如果存在）
            const jsonPath = path.join(patientDir, 'analysis_result.json');
            if (fs.existsSync(jsonPath)) {
              const result = loadAnalyzeResult(jsonPath);
              if (result) {
                patientTimeline = result.patients?.find((t: any) => t.patient_id === options.id);
              }
            }

            // 输出HTML路径
            console.log(chalk.white('\n========== 查询结果 ==========\n'));
            console.log(chalk.white('患者ID: ') + chalk.cyan(options.id));
            console.log(chalk.white('HTML路径: ') + chalk.blue(timelinePath));
            console.log(chalk.white('状态: ') + chalk.green('已生成'));

            if (patientTimeline) {
              console.log(chalk.white('总时长: ') + chalk.yellow(`${patientTimeline.statistics.total_duration_minutes}分钟`));
              console.log(chalk.white('事件数: ') + chalk.blue(patientTimeline.statistics.event_count.toString()));
              console.log(chalk.white('异常数: ') + (patientTimeline.statistics.anomaly_count > 0
                ? chalk.red(patientTimeline.statistics.anomaly_count.toString())
                : chalk.green('0')));
            }
            console.log(chalk.cyan('\n================================\n'));

            // 如果指定了输出路径，复制文件
            if (options.output) {
              fs.copyFileSync(timelinePath, options.output);
              console.log(chalk.green(`[query] 已复制到: ${options.output}`));
            }
            return;
          } else {
            console.error(chalk.red(`[query] 错误: 在目录 ${inputPath} 中未找到患者 ${options.id} 的数据`));
            process.exit(1);
          }
        } else {
          // 输入是文件，解析JSON并查找该患者
          const result = loadAnalyzeResult(inputPath);

          if (!result || !result.patients || result.patients.length === 0) {
            console.error(chalk.red('[query] 错误: 无法解析输入文件或文件中没有患者数据'));
            process.exit(1);
          }

          patientTimeline = result.patients.find((t: any) => t.patient_id === options.id);

          if (!patientTimeline) {
            console.error(chalk.red(`[query] 错误: 未找到患者 ${options.id}`));
            console.log(chalk.yellow(`[query] 提示: 文件中共有 ${result.patients.length} 个患者`));
            const patientIds = result.patients.slice(0, 5).map((t: any) => t.patient_id);
            console.log(chalk.gray(`  前5个患者ID: ${patientIds.join(', ')}`));
            process.exit(1);
          }

          console.log(chalk.green(`[query] 找到患者 ${options.id}`));

          // 输出摘要信息
          console.log(chalk.white('\n========== 患者轨迹摘要 ==========\n'));
          console.log(chalk.white('患者ID: ') + chalk.cyan(patientTimeline.patient_id));
          console.log(chalk.white('总时长: ') + chalk.yellow(`${patientTimeline.statistics.total_duration_minutes}分钟`));
          console.log(chalk.white('事件数: ') + chalk.blue(patientTimeline.statistics.event_count.toString()));
          console.log(chalk.white('异常数: ') + (patientTimeline.statistics.anomaly_count > 0
            ? chalk.red(patientTimeline.statistics.anomaly_count.toString())
            : chalk.green('0')));

          // 异常详情
          if (patientTimeline.statistics.anomaly_count > 0) {
            console.log(chalk.white('\n【异常详情】'));
            const anomalies = patientTimeline.events.filter((e: any) => e.anomalies && e.anomalies.length > 0);
            anomalies.forEach((e: any, idx: number) => {
              const anomaly = e.anomalies[0];
              const levelColor = anomaly.level === 'CRITICAL' ? chalk.red
                : (anomaly.level === 'WARNING' ? chalk.yellow : chalk.gray);
              console.log(`  ${idx + 1}. [${levelColor(anomaly.level)}] ${anomaly.message}`);
              console.log(chalk.gray(`     时间: ${e.timestamp}`));
            });
          }

          // 生成HTML（如果指定了输出路径）
          if (options.output) {
            const renderer = new TimelineRenderer({ lang: options.lang });
            const html = renderer.render(
              patientTimeline.patient_id,
              patientTimeline.events,
              patientTimeline.statistics,
              patientTimeline.events
                .filter((e: any) => e.anomalies && e.anomalies.length > 0)
                .map((e: any) => e.anomalies[0])
            );

            renderer.saveToFile(html, options.output);
            console.log(chalk.white('\nHTML已生成: ') + chalk.blue(options.output));
          }

          console.log(chalk.cyan('\n================================\n'));
        }
      } catch (error) {
        console.error(chalk.red('[query] 错误:'), error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}
