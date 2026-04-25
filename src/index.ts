/**
 * CLI 主入口 - 患者就诊轨迹时间线
 */
import { Command } from 'commander';
import { registerCommands } from './cli/commands';

const program = new Command();

program
  .name('patient-journey')
  .description('患者就诊轨迹时间线 - 将患者在院内的扫码事件串联为HTML时间线可视化')
  .version('1.0.0');

registerCommands(program);

program.parse(process.argv);
