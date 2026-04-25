/** 事件类型枚举（与Python侧 EventType 对齐） */
export enum EventType {
  REGISTER = 'register',        // 挂号
  WAIT = 'wait',               // 候诊
  EXAM = 'exam',               // 问诊
  LAB = 'lab',                 // 检验
  IMAGE = 'image',             // 影像检查
  INJECTION = 'injection',     // 输液
  DISPENSARY = 'dispensary',   // 取药
  INPATIENT = 'inpatient',     // 入院
  DISCHARGE = 'discharge',     // 离院
  OTHER = 'other',             // 其他
}

/** 异常标注 */
export interface AnomalyAnnotation {
  anomaly_type: string;
  level: string;
  patient_id: string;
  event_index: number;
  message: string;
  details: Record<string, any>;
}

/** 患者就诊事件 */
export interface PatientVisitEvent {
  patient_id: string;
  event_type: string;
  event_name: string;
  dept: string;
  location: string;
  timestamp: string;       // ISO格式
  duration: number;       // 分钟
  notes?: string;
  anomalies: AnomalyAnnotation[];
}

/** 时间线统计信息 */
export interface TimelineStatistics {
  patient_id: string;
  total_duration_minutes: number;    // 总时长（分钟）
  event_count: number;       // 事件总数
  anomaly_count: number;     // 异常总数
  beat_score: number;        // 节拍分数（越密集越正常）
  event_type_counts: Record<string, number>;
  first_event_time?: string;
  last_event_time?: string;
}

/** 患者完整时间线 */
export interface PatientTimeline {
  patient_id: string;
  events: PatientVisitEvent[];
  statistics: TimelineStatistics;
}

/** Python引擎输出的分析结果 */
export interface AnalyzeResult {
  export_info: {
    total_patients: number;
    total_events: number;
    total_anomalies: number;
    export_timestamp: string;
  };
  patients: PatientTimeline[];
  global_statistics: {
    total_patients: number;
    total_events: number;
    total_anomalies: number;
    anomaly_type_counts: Record<string, number>;
    avg_events_per_patient: number;
    avg_anomalies_per_patient: number;
  };
}
