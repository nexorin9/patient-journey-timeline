/**
 * CLI 全局统计命令 - 输出全院层面的统计摘要
 */
import chalk from 'chalk';
import Table from 'cli-table3';
import path from 'path';
import fs from 'fs';
import { callPythonAnalyze } from '../python/interop';
import { AnalyzeResult, EventType } from '../types/event';

/** 全院统计数据 */
export interface HospitalStats {
  total_patients: number;
  total_events: number;
  total_anomalies: number;
  avg_wait_time_by_dept: Record<string, number>;
  anomaly_ratio_by_type: Record<string, number>;
  high_anomaly_patients: Array<{
    patient_id: string;
    anomaly_count: number;
    total_duration: number;
  }>;
}

/**
 * 计算全院统计数据
 */
export function computeHospitalStats(result: AnalyzeResult): HospitalStats {
  const stats: HospitalStats = {
    total_patients: result.global_statistics.total_patients,
    total_events: result.global_statistics.total_events,
    total_anomalies: result.global_statistics.total_anomalies,
    avg_wait_time_by_dept: {},
    anomaly_ratio_by_type: {},
    high_anomaly_patients: [],
  };

  // 按科室统计平均候诊时间
  const deptWaitTimes: Record<string, { total: number; count: number }> = {};
  // 按事件类型统计异常比率
  const eventTypeAnomalies: Record<string, { anomalies: number; total: number }> = {};

  for (const patient of result.patients) {
    // 收集高异常患者
    if (patient.statistics.anomaly_count > 0) {
      stats.high_anomaly_patients.push({
        patient_id: patient.patient_id,
        anomaly_count: patient.statistics.anomaly_count,
        total_duration: patient.statistics.total_duration_minutes,
      });
    }

    for (const event of patient.events) {
      // 统计候诊时间
      if (event.event_type === EventType.WAIT) {
        const dept = event.dept || '未知科室';
        if (!deptWaitTimes[dept]) {
          deptWaitTimes[dept] = { total: 0, count: 0 };
        }
        deptWaitTimes[dept].total += event.duration;
        deptWaitTimes[dept].count += 1;
      }

      // 统计异常
      if (!eventTypeAnomalies[event.event_type]) {
        eventTypeAnomalies[event.event_type] = { anomalies: 0, total: 0 };
      }
      eventTypeAnomalies[event.event_type].total += 1;
      if (event.anomalies && event.anomalies.length > 0) {
        eventTypeAnomalies[event.event_type].anomalies += 1;
      }
    }
  }

  // 计算平均候诊时间
  for (const [dept, data] of Object.entries(deptWaitTimes)) {
    stats.avg_wait_time_by_dept[dept] = Math.round(data.total / data.count);
  }

  // 计算异常比率
  for (const [type, data] of Object.entries(eventTypeAnomalies)) {
    stats.anomaly_ratio_by_type[type] = data.total > 0
      ? Math.round((data.anomalies / data.total) * 100) / 100
      : 0;
  }

  // 排序高异常患者
  stats.high_anomaly_patients.sort((a, b) => b.anomaly_count - a.anomaly_count);

  return stats;
}

/**
 * 打印统计摘要到终端
 */
export function printStatsSummary(stats: HospitalStats, format: 'table' | 'json'): void {
  if (format === 'json') {
    console.log(JSON.stringify(stats, null, 2));
    return;
  }

  // 标题
  console.log(chalk.bold.cyan('\n========== 全院就诊轨迹统计 ==========\n'));

  // 总体统计
  console.log(chalk.white('【总体统计】'));
  console.log(`  患者总数: ${chalk.yellow(stats.total_patients)}`);
  console.log(`  事件总数: ${chalk.blue(stats.total_events)}`);
  console.log(`  异常总数: ${chalk.red(stats.total_anomalies)}`);
  console.log();

  // 各科室平均候诊时间
  console.log(chalk.white('【各科室平均候诊时间】'));
  const waitTable = new Table({
    head: ['科室', '平均候诊(分钟)'],
    colWidths: [25, 15],
  });

  const sortedDepts = Object.entries(stats.avg_wait_time_by_dept)
    .sort((a, b) => b[1] - a[1]);

  if (sortedDepts.length === 0) {
    console.log(chalk.gray('  暂无数据'));
  } else {
    for (const [dept, avgTime] of sortedDepts) {
      const timeColor = avgTime > 60 ? chalk.red : (avgTime > 30 ? chalk.yellow : chalk.green);
      waitTable.push([dept, timeColor(avgTime.toString())]);
    }
    console.log(waitTable.toString());
  }
  console.log();

  // 各类型事件异常比率
  console.log(chalk.white('【各类型事件异常比率】'));
  const anomalyTable = new Table({
    head: ['事件类型', '异常比率'],
    colWidths: [20, 12],
  });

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

  const sortedAnomalies = Object.entries(stats.anomaly_ratio_by_type)
    .sort((a, b) => b[1] - a[1]);

  if (sortedAnomalies.length === 0) {
    console.log(chalk.gray('  暂无数据'));
  } else {
    for (const [type, ratio] of sortedAnomalies) {
      const label = eventTypeLabels[type] || type;
      const ratioColor = ratio > 0.3 ? chalk.red : (ratio > 0.1 ? chalk.yellow : chalk.green);
      anomalyTable.push([label, ratioColor(`${(ratio * 100).toFixed(1)}%`)]);
    }
    console.log(anomalyTable.toString());
  }
  console.log();

  // 高异常患者排名
  console.log(chalk.white('【高异常患者排名 Top 5】'));
  const topPatients = stats.high_anomaly_patients.slice(0, 5);
  const patientTable = new Table({
    head: ['排名', '患者ID', '异常数', '总时长(分钟)'],
    colWidths: [8, 15, 10, 15],
  });

  if (topPatients.length === 0) {
    console.log(chalk.gray('  暂无异常患者'));
  } else {
    const rankColors = [chalk.yellow, chalk.gray, chalk.gray, chalk.gray, chalk.gray];
    topPatients.forEach((p, i) => {
      patientTable.push([
        rankColors[i](`${i + 1}`),
        chalk.cyan(p.patient_id),
        chalk.red(p.anomaly_count.toString()),
        chalk.blue(p.total_duration.toString()),
      ]);
    });
    console.log(patientTable.toString());
  }

  console.log(chalk.bold.cyan('\n====================================\n'));
}

/**
 * 保存统计结果到 JSON 文件
 */
export function saveStatsToFile(stats: HospitalStats, outputPath: string): void {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(outputPath, JSON.stringify(stats, null, 2), 'utf-8');
}

/**
 * 注册 stats 子命令
 */
export function registerStatsCommand(program: any): void {
  program
    .command('stats')
    .description('输出全院层面的统计摘要（各科室平均候诊时间、异常占比、高异常患者排名）')
    .requiredOption('-i, --input <file>', '输入包含多个患者的 JSON/CSV 文件')
    .option('-f, --format <format>', '输出格式 (table/json)', 'table')
    .option('-o, --output <file>', '输出 JSON 文件路径（可选）')
    .option('--threshold <minutes>', '异常候诊阈值（分钟）', '60')
    .action(async (options: any) => {
      try {
        console.log(chalk.cyan('[stats] 开始全院统计...'));
        console.log(chalk.gray(`  输入: ${options.input}`));

        // 调用 Python 引擎进行分析
        const outputDir = path.dirname(options.input) || '.';
        const result = callPythonAnalyze(options.input, outputDir, {
          threshold: parseInt(options.threshold, 10),
          format: 'json',
        });

        if (!result || !result.patients || result.patients.length === 0) {
          console.error(chalk.red('[stats] 错误: Python 引擎未返回有效数据'));
          process.exit(1);
        }

        console.log(chalk.green(`[stats] 分析完成，共 ${result.patients.length} 个患者`));

        // 计算统计数据
        const stats = computeHospitalStats(result);

        // 输出统计摘要
        printStatsSummary(stats, options.format);

        // 保存到文件
        if (options.output) {
          saveStatsToFile(stats, options.output);
          console.log(chalk.green(`[stats] 统计结果已保存: ${options.output}`));
        }
      } catch (error) {
        console.error(chalk.red('[stats] 错误:'), error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}
