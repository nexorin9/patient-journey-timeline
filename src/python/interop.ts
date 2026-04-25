/**
 * Python 子进程调用封装 - 桥接 Python 引擎与 TypeScript CLI
 */
import { execSync, ExecSyncOptions } from 'child_process';
import path from 'path';
import fs from 'fs';
import { AnalyzeResult } from '../types/event';

interface PythonAnalyzeOptions {
  threshold?: number;
  format?: 'json' | 'csv';
  verbose?: boolean;
}

/** 调用 Python 分析引擎 */
export function callPythonAnalyze(
  inputFile: string,
  outputDir: string,
  options: PythonAnalyzeOptions = {}
): AnalyzeResult | null {
  const pythonEngine = findPythonEngine();

  if (!pythonEngine) {
    console.error('[interop] 错误: 找不到 Python 引擎，请确保已安装 Python 和 patient-journey 包');
    return null;
  }

  const args = [
    '-m', 'patient_journey',
    'analyze',
    '--input', inputFile,
    '--output', outputDir,
    '--format', options.format || 'json',
  ];

  if (options.verbose) {
    args.push('--verbose');
  }

  try {
    execSync(`python ${args.join(' ')}`, {
      encoding: 'utf-8',
      cwd: path.join(__dirname, '..', '..'), // 项目根目录
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    // 读取生成的 JSON 文件（Python 引擎将结果写入 analysis_result.json）
    const jsonPath = path.join(outputDir, 'analysis_result.json');
    if (fs.existsSync(jsonPath)) {
      const content = fs.readFileSync(jsonPath, 'utf-8');
      return JSON.parse(content) as AnalyzeResult;
    }

    console.error('[interop] 错误: Python 引擎未生成输出文件');
    return null;
  } catch (error) {
    console.error('[interop] 调用 Python 引擎失败:', error instanceof Error ? error.message : error);
    return null;
  }
}

/** 调用 Python 可视化引擎 */
export function callPythonVisualize(
  inputFile: string,
  outputFile: string,
  options: { lang?: string; template?: string } = {}
): void {
  const pythonEngine = findPythonEngine();

  if (!pythonEngine) {
    console.error('[interop] 错误: 找不到 Python 引擎');
    return;
  }

  const args = [
    '-m', 'patient_journey',
    'visualize',
    '--input', inputFile,
    '--output', outputFile,
    '--format', 'html',
  ];

  if (options.lang) {
    args.push('--lang', options.lang);
  }

  try {
    execSync(`python ${args.join(' ')}`, {
      encoding: 'utf-8',
      cwd: path.join(__dirname, '..', '..'),
      stdio: 'pipe',
    });
  } catch (error) {
    console.error('[interop] 调用 Python 可视化引擎失败:', error instanceof Error ? error.message : error);
  }
}

/** 查找 Python 引擎路径 */
function findPythonEngine(): string | null {
  // 优先使用 python（Windows），其次 python3（Unix）
  try {
    execSync('python --version', { stdio: 'ignore' });
    return 'python';
  } catch {
    try {
      execSync('python3 --version', { stdio: 'ignore' });
      return 'python3';
    } catch {
      return null;
    }
  }
}
