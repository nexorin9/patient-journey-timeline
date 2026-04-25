/**
 * TimelineRenderer 单元测试
 */
import { TimelineRenderer } from '../../src/renderer/timelineRenderer';
import { PatientVisitEvent, AnomalyAnnotation, TimelineStatistics } from '../../src/types/event';
import fs from 'fs';
import path from 'path';

describe('TimelineRenderer', () => {
  const mockEvents: PatientVisitEvent[] = [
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
      event_type: 'LAB',
      event_name: '血常规检查',
      dept: '检验科',
      location: '二楼检验科',
      timestamp: '2026-04-25T09:45:00',
      duration: 5,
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
          event_index: 4,
          message: '候诊时间超过60分钟',
          details: { wait_minutes: 75 },
        },
      ],
    },
  ];

  const mockStatistics: TimelineStatistics = {
    patient_id: 'P001',
    total_duration_minutes: 150,
    event_count: 5,
    anomaly_count: 1,
    beat_score: 0.8,
    event_type_counts: {
      REGISTER: 1,
      WAIT: 1,
      EXAM: 1,
      LAB: 1,
      DISPENSARY: 1,
    },
    first_event_time: '2026-04-25T08:00:00',
    last_event_time: '2026-04-25T10:30:00',
  };

  const mockAnomalies: AnomalyAnnotation[] = [
    {
      anomaly_type: 'WAIT_LONG',
      level: 'WARNING',
      patient_id: 'P001',
      event_index: 4,
      message: '候诊时间超过60分钟',
      details: { wait_minutes: 75 },
    },
  ];

  describe('constructor', () => {
    it('should create renderer with default options', () => {
      const renderer = new TimelineRenderer();
      expect(renderer).toBeInstanceOf(TimelineRenderer);
    });

    it('should create renderer with custom language', () => {
      const renderer = new TimelineRenderer({ lang: 'en' });
      expect(renderer).toBeInstanceOf(TimelineRenderer);
    });

    it('should use default template when template file does not exist', () => {
      const renderer = new TimelineRenderer({ template: '/non/existent/path.html' });
      expect(renderer).toBeInstanceOf(TimelineRenderer);
    });
  });

  describe('render', () => {
    it('should render HTML with patient ID', () => {
      const renderer = new TimelineRenderer({ lang: 'zh' });
      const html = renderer.render('P001', mockEvents, mockStatistics, mockAnomalies);
      expect(html).toContain('P001');
    });

    it('should render HTML with event count', () => {
      const renderer = new TimelineRenderer({ lang: 'zh' });
      const html = renderer.render('P001', mockEvents, mockStatistics, mockAnomalies);
      expect(html).toContain(mockEvents.length.toString());
    });

    it('should render HTML with anomaly count when anomalies exist', () => {
      const renderer = new TimelineRenderer({ lang: 'zh' });
      const html = renderer.render('P001', mockEvents, mockStatistics, mockAnomalies);
      expect(html).toContain('异常');
      expect(html).toContain('1');
    });

    it('should render HTML with event content even when anomalies are empty array', () => {
      const renderer = new TimelineRenderer({ lang: 'zh' });
      // Pass statistics with anomaly_count=0 and empty anomalies
      const statsNoAnomaly: TimelineStatistics = {
        ...mockStatistics,
        anomaly_count: 0,
      };
      const html = renderer.render('P001', mockEvents, statsNoAnomaly, []);
      // Verify basic content is rendered
      expect(html).toContain('P001');
      expect(html).toContain('挂号');
    });

    it('should include event icons in rendered HTML', () => {
      const renderer = new TimelineRenderer({ lang: 'zh' });
      const html = renderer.render('P001', mockEvents, mockStatistics, mockAnomalies);
      // Check for register icon
      expect(html).toContain('📋');
    });

    it('should render all events', () => {
      const renderer = new TimelineRenderer({ lang: 'zh' });
      const html = renderer.render('P001', mockEvents, mockStatistics, mockAnomalies);
      mockEvents.forEach((event) => {
        expect(html).toContain(event.event_name);
      });
    });
  });

  describe('saveToFile', () => {
    const testOutputDir = path.join(__dirname, 'test-output');
    const testOutputFile = path.join(testOutputDir, 'test-timeline.html');

    beforeAll(() => {
      if (!fs.existsSync(testOutputDir)) {
        fs.mkdirSync(testOutputDir, { recursive: true });
      }
    });

    afterAll(() => {
      // Clean up test output
      if (fs.existsSync(testOutputFile)) {
        fs.unlinkSync(testOutputFile);
      }
      if (fs.existsSync(testOutputDir)) {
        fs.rmdirSync(testOutputDir);
      }
    });

    it('should save rendered HTML to file', () => {
      const renderer = new TimelineRenderer({ lang: 'zh' });
      const html = renderer.render('P001', mockEvents, mockStatistics, mockAnomalies);
      renderer.saveToFile(html, testOutputFile);
      expect(fs.existsSync(testOutputFile)).toBe(true);
    });

    it('should save correct content to file', () => {
      const renderer = new TimelineRenderer({ lang: 'zh' });
      const html = renderer.render('P001', mockEvents, mockStatistics, mockAnomalies);
      renderer.saveToFile(html, testOutputFile);
      const savedContent = fs.readFileSync(testOutputFile, 'utf-8');
      expect(savedContent).toContain('P001');
    });
  });

  describe('calculateTotalDuration', () => {
    it('should return 0分钟 for empty events', () => {
      const renderer = new TimelineRenderer({ lang: 'zh' });
      const html = renderer.render('P001', [], mockStatistics, []);
      expect(html).toContain('0分钟');
    });
  });
});
