/**
 * 国际化语言包 - 中文/英文
 */

export interface I18n {
  patientId: string;
  visitDate: string;
  totalDuration: string;
  eventCount: string;
  anomalies: string;
  normalFlow: string;
  statistics: string;
  anomalyEvents: string;
  eventTypes: Record<string, string>;
  anomalyTags: {
    WAIT_LONG: string;
    GAP_UNNORMAL: string;
    MISSING_KEY_EVENT: string;
  };
}

export const i18n: Record<string, I18n> = {
  zh: {
    patientId: '患者ID',
    visitDate: '就诊日期',
    totalDuration: '总时长',
    eventCount: '事件数',
    anomalies: '个异常',
    normalFlow: '流程正常',
    statistics: '统计摘要',
    anomalyEvents: '异常事件',
    eventTypes: {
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
    },
    anomalyTags: {
      WAIT_LONG: '候诊超时',
      GAP_UNNORMAL: '间隔异常',
      MISSING_KEY_EVENT: '缺少关键节点',
    },
  },
  en: {
    patientId: 'Patient ID',
    visitDate: 'Visit Date',
    totalDuration: 'Total Duration',
    eventCount: 'Events',
    anomalies: 'anomalies',
    normalFlow: 'Normal Flow',
    statistics: 'Statistics',
    anomalyEvents: 'Anomaly Events',
    eventTypes: {
      REGISTER: 'Register',
      WAIT: 'Waiting',
      EXAM: 'Examination',
      LAB: 'Lab Test',
      IMAGE: 'Imaging',
      INJECTION: 'Injection',
      DISPENSARY: 'Dispensing',
      INPATIENT: 'Inpatient',
      DISCHARGE: 'Discharge',
      OTHER: 'Other',
    },
    anomalyTags: {
      WAIT_LONG: 'Long Wait',
      GAP_UNNORMAL: 'Abnormal Gap',
      MISSING_KEY_EVENT: 'Missing Key Event',
    },
  },
};
