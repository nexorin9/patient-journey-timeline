/**
 * HTML 时间线渲染器 - 将患者就诊轨迹数据渲染为 HTML
 */
import fs from 'fs';
import path from 'path';
import { PatientVisitEvent, AnomalyAnnotation, TimelineStatistics } from '../types/event';
import { i18n, I18n } from './i18n';

// 事件类型图标映射
const EVENT_ICONS: Record<string, string> = {
  REGISTER: '📋',
  WAIT: '⏳',
  EXAM: '🩺',
  LAB: '🧪',
  IMAGE: '🔬',
  INJECTION: '💉',
  DISPENSARY: '💊',
  INPATIENT: '🏥',
  DISCHARGE: '🚪',
  OTHER: '📌',
};

// 事件类型中文名映射
const EVENT_TYPE_NAMES_ZH: Record<string, string> = {
  REGISTER: '挂号',
  WAIT: '候诊',
  EXAM: '问诊',
  LAB: '检验',
  IMAGE: '检查',
  INJECTION: '输液',
  DISPENSARY: '取药',
  INPATIENT: '住院',
  DISCHARGE: '离院',
  OTHER: '其他',
};

export interface TimelineRendererOptions {
  lang?: 'zh' | 'en';
  template?: string;
}

/**
 * 时间线渲染器类
 */
export class TimelineRenderer {
  private lang: 'zh' | 'en';
  private template: string;
  private i18n: I18n;

  constructor(options: TimelineRendererOptions = {}) {
    this.lang = options.lang || 'zh';
    const templatePath = options.template || path.join(__dirname, '..', 'templates', 'timeline.html');

    // 尝试读取模板文件，如果失败使用内置默认模板
    try {
      if (fs.existsSync(templatePath)) {
        this.template = fs.readFileSync(templatePath, 'utf-8');
      } else {
        console.warn(`[renderer] 模板文件不存在: ${templatePath}，使用内置模板`);
        this.template = this.getDefaultTemplate();
      }
    } catch {
      console.warn('[renderer] 读取模板失败，使用内置模板');
      this.template = this.getDefaultTemplate();
    }

    this.i18n = i18n[this.lang];
  }

  /**
   * 渲染单个患者的时间线 HTML
   */
  render(
    patientId: string,
    events: PatientVisitEvent[],
    statistics: TimelineStatistics,
    anomalies: AnomalyAnnotation[]
  ): string {
    // 计算总时长
    const totalDuration = this.calculateTotalDuration(events);

    // 渲染时间线项
    const timelineItems = events.map((event, index) => {
      const hasAnomaly = event.anomalies && event.anomalies.length > 0;
      const firstAnomaly = hasAnomaly ? event.anomalies[0] : null;
      const icon = EVENT_ICONS[event.event_type] || EVENT_ICONS.OTHER;

      return {
        timestamp: this.formatTimestamp(event.timestamp),
        icon,
        event_name: event.event_name,
        dept: event.dept || '',
        location: event.location || '',
        duration: event.duration || 0,
        notes: event.notes || '',
        anomaly: hasAnomaly,
        anomalyDescriptions: firstAnomaly ? [firstAnomaly.message] : [],
      };
    });

    // 统计各类型事件数量
    const eventTypeStats = this.calculateEventTypeStats(events);

    // 异常列表 - 从事件中提取
    const anomalyList = events
      .filter((e) => e.anomalies && e.anomalies.length > 0)
      .map((e) => {
        const anomaly = e.anomalies[0];
        return {
          description: anomaly.message,
          timestamp: e.timestamp,
          level: anomaly.level,
        };
      });

    // 使用模板引擎替换占位符
    return this.injectData(this.template, {
      patient_id: patientId,
      visit_date: events[0]?.timestamp?.split('T')[0] || '',
      total_duration: totalDuration,
      event_count: events.length,
      anomaly_count: anomalies.length,
      events: timelineItems,
      event_type_stats: eventTypeStats,
      anomaly_list: anomalyList,
      lang: this.lang,
    });
  }

  /**
   * 保存渲染结果到文件
   */
  saveToFile(html: string, outputPath: string): void {
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    fs.writeFileSync(outputPath, html, 'utf-8');
  }

  /**
   * 计算总时长（分钟）
   */
  private calculateTotalDuration(events: PatientVisitEvent[]): string {
    if (events.length < 2) return '0分钟';

    const sorted = [...events].sort((a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    const first = new Date(sorted[0].timestamp).getTime();
    const last = new Date(sorted[sorted.length - 1].timestamp).getTime();
    const diffMs = last - first;
    const diffMinutes = Math.round(diffMs / 60000);

    if (diffMinutes >= 60) {
      const hours = Math.floor(diffMinutes / 60);
      const mins = diffMinutes % 60;
      return `${hours}小时${mins > 0 ? `${mins}分钟` : ''}`;
    }
    return `${diffMinutes}分钟`;
  }

  /**
   * 格式化时间戳
   */
  private formatTimestamp(timestamp: string): string {
    try {
      const date = new Date(timestamp);
      return date.toLocaleString(this.lang === 'zh' ? 'zh-CN' : 'en-US', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return timestamp;
    }
  }

  /**
   * 计算各类型事件统计
   */
  private calculateEventTypeStats(events: PatientVisitEvent[]): Array<{ type: string; count: number }> {
    const counts: Record<string, number> = {};
    for (const event of events) {
      const typeName = this.lang === 'zh'
        ? EVENT_TYPE_NAMES_ZH[event.event_type] || event.event_type
        : event.event_type;
      counts[typeName] = (counts[typeName] || 0) + 1;
    }
    return Object.entries(counts).map(([type, count]) => ({ type, count }));
  }

  /**
   * 向模板注入数据
   */
  private injectData(template: string, data: Record<string, unknown>): string {
    let result = template;

    // 替换简单占位符
    for (const [key, value] of Object.entries(data)) {
      const placeholder = `{{${key}}}`;
      if (result.includes(placeholder)) {
        result = result.replace(new RegExp(`{{${key}}}`, 'g'), String(value));
      }
    }

    // 处理条件块 {{#if condition}}...{{/if}}
    result = this.processConditionals(result, data);

    // 处理循环块 {{#each items}}...{{/each}}
    result = this.processEach(result, data);

    return result;
  }

  /**
   * 处理条件块
   */
  private processConditionals(template: string, data: Record<string, unknown>): string {
    const conditionalRegex = /\{\{#if\s+(\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g;
    return template.replace(conditionalRegex, (_match, key, content) => {
      const value = data[key];
      if (value && (typeof value === 'number' ? value > 0 : !!value)) {
        return content;
      }
      return '';
    });
  }

  /**
   * 处理循环块
   */
  private processEach(template: string, data: Record<string, unknown>): string {
    const eachRegex = /\{\{#each\s+(\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g;
    return template.replace(eachRegex, (_match, key, itemTemplate) => {
      const items = data[key];
      if (!Array.isArray(items)) return '';

      return items.map((item) => this.injectData(itemTemplate, { [key]: item, ...data, ...item }))
        .join('');
    });
  }

  /**
   * 获取默认内置模板
   */
  private getDefaultTemplate(): string {
    return `<!DOCTYPE html>
<html lang="{{lang}}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{patient_id}} - 就诊轨迹时间线</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f5f5f5; color: #333; padding: 20px; }
    .container { max-width: 800px; margin: 0 auto; }
    .patient-card { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border-radius: 12px; padding: 24px; margin-bottom: 24px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
    .patient-card h1 { font-size: 1.5em; margin-bottom: 12px; }
    .patient-info { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
    .info-item { background: rgba(255,255,255,0.1); padding: 12px; border-radius: 8px; }
    .info-item label { font-size: 0.85em; opacity: 0.8; display: block; }
    .info-item span { font-size: 1.1em; font-weight: 600; }
    .anomaly-badge { background: #ff4757; color: white; padding: 4px 12px; border-radius: 20px; font-size: 0.9em; margin-top: 12px; display: inline-block; }
    .normal-badge { background: #2ed573; color: white; padding: 4px 12px; border-radius: 20px; font-size: 0.9em; margin-top: 12px; display: inline-block; }
    .timeline { position: relative; padding-left: 30px; margin-bottom: 24px; }
    .timeline::before { content: ''; position: absolute; left: 12px; top: 0; bottom: 0; width: 3px; background: #ddd; border-radius: 2px; }
    .timeline-item { position: relative; margin-bottom: 20px; background: white; border-radius: 10px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .timeline-item::before { content: ''; position: absolute; left: -24px; top: 20px; width: 14px; height: 14px; border-radius: 50%; background: #667eea; border: 3px solid white; box-shadow: 0 0 0 2px #667eea; }
    .timeline-item.anomaly::before { background: #ff4757; box-shadow: 0 0 0 2px #ff4757; }
    .timeline-item.anomaly { border-left: 4px solid #ff4757; }
    .event-time { color: #666; font-size: 0.85em; margin-bottom: 6px; }
    .event-icon { font-size: 1.5em; margin-right: 8px; }
    .event-title { font-size: 1.1em; font-weight: 600; margin-bottom: 4px; }
    .event-dept { color: #666; font-size: 0.9em; }
    .event-duration { color: #888; font-size: 0.85em; margin-top: 6px; }
    .anomaly-tag { background: #ff4757; color: white; padding: 2px 8px; border-radius: 4px; font-size: 0.8em; margin-left: 8px; }
    .stats-section { background: white; border-radius: 12px; padding: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .stats-section h2 { font-size: 1.2em; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 2px solid #f0f0f0; }
    .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; margin-bottom: 20px; }
    .stat-item { text-align: center; padding: 16px; background: #f8f9fa; border-radius: 8px; }
    .stat-item .stat-value { font-size: 1.8em; font-weight: 700; color: #667eea; }
    .stat-item .stat-label { font-size: 0.85em; color: #666; margin-top: 4px; }
    .anomaly-list { margin-top: 16px; }
    .anomaly-list h3 { font-size: 1em; margin-bottom: 10px; color: #ff4757; }
    .anomaly-list ul { list-style: none; }
    .anomaly-list li { padding: 8px 12px; background: #fff5f5; border-left: 3px solid #ff4757; margin-bottom: 8px; border-radius: 0 4px 4px 0; font-size: 0.9em; }
    @media (max-width: 600px) { body { padding: 12px; } .patient-card { padding: 16px; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="patient-card">
      <h1>患者ID: {{patient_id}}</h1>
      <div class="patient-info">
        <div class="info-item"><label>就诊日期</label><span>{{visit_date}}</span></div>
        <div class="info-item"><label>总时长</label><span>{{total_duration}}</span></div>
        <div class="info-item"><label>事件数</label><span>{{event_count}}</span></div>
      </div>
      {{#if anomaly_count}}<div class="anomaly-badge">⚠️ {{anomaly_count}} 个异常</div>{{else}}<div class="normal-badge">✓ 流程正常</div>{{/if}}
    </div>
    <div class="timeline">
      {{#each events}}<div class="timeline-item {{#if anomaly}}anomaly{{/if}}">
        <div class="event-time">{{timestamp}}</div>
        <div><span class="event-icon">{{icon}}</span><span class="event-title">{{event_name}}{{#if anomaly}}<span class="anomaly-tag">异常</span>{{/if}}</span></div>
        <div class="event-dept">{{dept}} · {{location}}</div>
        {{#if duration}}<div class="event-duration">停留时长: {{duration}}分钟</div>{{/if}}
      </div>{{/each}}
    </div>
    <div class="stats-section">
      <h2>📊 统计摘要</h2>
      <div class="stats-grid">{{#each event_type_stats}}<div class="stat-item"><div class="stat-value">{{count}}</div><div class="stat-label">{{type}}</div></div>{{/each}}</div>
      {{#if anomaly_list.length}}<div class="anomaly-list"><h3>⚠️ 异常事件</h3><ul>{{#each anomaly_list}}<li>{{description}} ({{timestamp}})</li>{{/each}}</ul></div>{{/if}}
    </div>
  </div>
</body>
</html>`;
  }
}
