/**
 * QueryCommand 单元测试
 */
import { loadAnalyzeResult } from '../../src/cli/analyzeCommand';
import { AnalyzeResult } from '../../src/types/event';
import fs from 'fs';
import path from 'path';

describe('QueryCommand', () => {
  // 创建测试用的 mock 分析结果
  const createMockAnalyzeResult = (): AnalyzeResult => ({
    export_info: {
      total_patients: 3,
      total_events: 15,
      total_anomalies: 2,
      export_timestamp: '2026-04-25T10:00:00',
    },
    patients: [
      {
        patient_id: 'P001',
        events: [
          {
            patient_id: 'P001',
            event_type: 'REGISTER',
            event_name: '挂号',
            dept: '门诊部',
            location: '一楼大厅',
            timestamp: '2026-04-25T08:00:00',
            duration: 10,
            anomalies: [],
          },
          {
            patient_id: 'P001',
            event_type: 'WAIT',
            event_name: '候诊',
            dept: '内科',
            location: '三楼内科诊室',
            timestamp: '2026-04-25T08:30:00',
            duration: 45,
            anomalies: [],
          },
          {
            patient_id: 'P001',
            event_type: 'EXAM',
            event_name: '问诊',
            dept: '内科',
            location: '三楼内科诊室',
            timestamp: '2026-04-25T09:15:00',
            duration: 15,
            anomalies: [],
          },
          {
            patient_id: 'P001',
            event_type: 'DISPENSARY',
            event_name: '取药',
            dept: '药房',
            location: '一楼药房',
            timestamp: '2026-04-25T10:30:00',
            duration: 10,
            anomalies: [
              {
                anomaly_type: 'WAIT_LONG',
                level: 'WARNING',
                patient_id: 'P001',
                event_index: 3,
                message: '候诊时间超过60分钟',
                details: { wait_minutes: 75 },
              },
            ],
          },
        ],
        statistics: {
          patient_id: 'P001',
          total_duration_minutes: 150,
          event_count: 4,
          anomaly_count: 1,
          beat_score: 0.8,
          event_type_counts: {
            REGISTER: 1,
            WAIT: 1,
            EXAM: 1,
            DISPENSARY: 1,
          },
        },
      },
      {
        patient_id: 'P002',
        events: [
          {
            patient_id: 'P002',
            event_type: 'REGISTER',
            event_name: '挂号',
            dept: '门诊部',
            location: '一楼大厅',
            timestamp: '2026-04-25T08:00:00',
            duration: 10,
            anomalies: [],
          },
          {
            patient_id: 'P002',
            event_type: 'EXAM',
            event_name: '问诊',
            dept: '外科',
            location: '二楼外科诊室',
            timestamp: '2026-04-25T08:20:00',
            duration: 20,
            anomalies: [],
          },
        ],
        statistics: {
          patient_id: 'P002',
          total_duration_minutes: 30,
          event_count: 2,
          anomaly_count: 0,
          beat_score: 0.9,
          event_type_counts: {
            REGISTER: 1,
            EXAM: 1,
          },
        },
      },
      {
        patient_id: 'P003',
        events: [
          {
            patient_id: 'P003',
            event_type: 'REGISTER',
            event_name: '挂号',
            dept: '门诊部',
            location: '一楼大厅',
            timestamp: '2026-04-25T08:00:00',
            duration: 10,
            anomalies: [],
          },
          {
            patient_id: 'P003',
            event_type: 'WAIT',
            event_name: '候诊',
            dept: '内科',
            location: '三楼内科诊室',
            timestamp: '2026-04-25T08:30:00',
            duration: 120,
            anomalies: [
              {
                anomaly_type: 'WAIT_LONG',
                level: 'CRITICAL',
                patient_id: 'P003',
                event_index: 1,
                message: '候诊时间超过60分钟',
                details: { wait_minutes: 120 },
              },
            ],
          },
          {
            patient_id: 'P003',
            event_type: 'EXAM',
            event_name: '问诊',
            dept: '内科',
            location: '三楼内科诊室',
            timestamp: '2026-04-25T10:30:00',
            duration: 15,
            anomalies: [],
          },
        ],
        statistics: {
          patient_id: 'P003',
          total_duration_minutes: 165,
          event_count: 3,
          anomaly_count: 1,
          beat_score: 0.6,
          event_type_counts: {
            REGISTER: 1,
            WAIT: 1,
            EXAM: 1,
          },
        },
      },
    ],
    global_statistics: {
      total_patients: 3,
      total_events: 9,
      total_anomalies: 2,
      anomaly_type_counts: {
        WAIT_LONG: 2,
      },
      avg_events_per_patient: 3,
      avg_anomalies_per_patient: 0.67,
    },
  });

  const testDataDir = path.join(__dirname, 'test-data');
  const testDataFile = path.join(testDataDir, 'analyze_result.json');

  beforeAll(() => {
    if (!fs.existsSync(testDataDir)) {
      fs.mkdirSync(testDataDir, { recursive: true });
    }
    const mockResult = createMockAnalyzeResult();
    fs.writeFileSync(testDataFile, JSON.stringify(mockResult), 'utf-8');
  });

  afterAll(() => {
    if (fs.existsSync(testDataFile)) {
      fs.unlinkSync(testDataFile);
    }
    if (fs.existsSync(testDataDir)) {
      fs.rmdirSync(testDataDir);
    }
  });

  describe('loadAnalyzeResult', () => {
    it('should load analyze result from JSON file', () => {
      const result = loadAnalyzeResult(testDataFile);
      expect(result).not.toBeNull();
      expect(result!.export_info.total_patients).toBe(3);
    });

    it('should return null for non-existent file', () => {
      const result = loadAnalyzeResult('/non/existent/file.json');
      expect(result).toBeNull();
    });

    it('should parse patient timelines correctly', () => {
      const result = loadAnalyzeResult(testDataFile);
      expect(result!.patients).toHaveLength(3);
      expect(result!.patients[0].patient_id).toBe('P001');
    });

    it('should parse patient statistics correctly', () => {
      const result = loadAnalyzeResult(testDataFile);
      const p001 = result!.patients.find((p) => p.patient_id === 'P001');
      expect(p001!.statistics.total_duration_minutes).toBe(150);
      expect(p001!.statistics.event_count).toBe(4);
      expect(p001!.statistics.anomaly_count).toBe(1);
    });

    it('should parse global statistics correctly', () => {
      const result = loadAnalyzeResult(testDataFile);
      expect(result!.global_statistics.total_patients).toBe(3);
      expect(result!.global_statistics.total_anomalies).toBe(2);
    });
  });

  describe('patient query logic', () => {
    it('should find patient by ID', () => {
      const result = loadAnalyzeResult(testDataFile);
      const patient = result!.patients.find((p) => p.patient_id === 'P001');
      expect(patient).toBeDefined();
      expect(patient!.patient_id).toBe('P001');
    });

    it('should return undefined for non-existent patient', () => {
      const result = loadAnalyzeResult(testDataFile);
      const patient = result!.patients.find((p) => p.patient_id === 'NONEXISTENT');
      expect(patient).toBeUndefined();
    });

    it('should find patients with anomalies', () => {
      const result = loadAnalyzeResult(testDataFile);
      const patientsWithAnomalies = result!.patients.filter(
        (p) => p.statistics.anomaly_count > 0
      );
      expect(patientsWithAnomalies).toHaveLength(2);
    });

    it('should sort patients by anomaly count', () => {
      const result = loadAnalyzeResult(testDataFile);
      const sorted = [...result!.patients].sort(
        (a, b) => b.statistics.anomaly_count - a.statistics.anomaly_count
      );
      expect(sorted[0].patient_id).toBe('P001'); // Has 1 anomaly
      expect(sorted[1].patient_id).toBe('P003'); // Has 1 anomaly
      expect(sorted[2].patient_id).toBe('P002'); // Has 0 anomalies
    });
  });

  describe('anomaly details', () => {
    it('should extract anomaly details from events', () => {
      const result = loadAnalyzeResult(testDataFile);
      const p001 = result!.patients.find((p) => p.patient_id === 'P001');
      const eventsWithAnomalies = p001!.events.filter((e) => e.anomalies && e.anomalies.length > 0);
      expect(eventsWithAnomalies).toHaveLength(1);
      expect(eventsWithAnomalies[0].anomalies[0].level).toBe('WARNING');
    });

    it('should distinguish CRITICAL vs WARNING anomaly levels', () => {
      const result = loadAnalyzeResult(testDataFile);
      const p003 = result!.patients.find((p) => p.patient_id === 'P003');
      const eventsWithAnomalies = p003!.events.filter((e) => e.anomalies && e.anomalies.length > 0);
      expect(eventsWithAnomalies[0].anomalies[0].level).toBe('CRITICAL');
    });
  });
});
