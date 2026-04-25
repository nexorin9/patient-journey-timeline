"""时间线对齐引擎测试"""
import pytest
from patient_journey.data.models import PatientVisitEvent, EventType
from patient_journey.engine.aligner import build_patient_timeline, calculate_intervals, calculate_beat_score


def test_build_patient_timeline():
    """测试按patient_id分组并按时间排序"""
    events = [
        PatientVisitEvent("P001", EventType.WAIT, "候诊", "内科", "1号楼", "2026-04-25 08:30:00", 30),
        PatientVisitEvent("P001", EventType.REGISTER, "挂号", "内科", "1号楼", "2026-04-25 08:00:00", 10),
        PatientVisitEvent("P001", EventType.EXAM, "问诊", "内科", "1号楼", "2026-04-25 09:00:00", 15),
        PatientVisitEvent("P002", EventType.REGISTER, "挂号", "外科", "2号楼", "2026-04-25 08:00:00", 10),
    ]

    timeline = build_patient_timeline(events)

    assert len(timeline) == 2
    assert "P001" in timeline
    assert "P002" in timeline

    # P001的事件应该按时间排序
    p001_events = timeline["P001"]
    assert len(p001_events) == 3
    assert p001_events[0].event_type == EventType.REGISTER
    assert p001_events[1].event_type == EventType.WAIT
    assert p001_events[2].event_type == EventType.EXAM


def test_calculate_intervals():
    """测试计算相邻事件间隔"""
    events = [
        PatientVisitEvent("P001", EventType.REGISTER, "挂号", "内科", "1号楼", "2026-04-25 08:00:00", 10),
        PatientVisitEvent("P001", EventType.WAIT, "候诊", "内科", "1号楼", "2026-04-25 08:30:00", 30),
        PatientVisitEvent("P001", EventType.EXAM, "问诊", "内科", "1号楼", "2026-04-25 09:00:00", 15),
    ]

    intervals = calculate_intervals(events)

    assert len(intervals) == 2
    assert intervals[0]["interval_minutes"] == 30  # 08:00 到 08:30
    assert intervals[1]["interval_minutes"] == 30  # 08:30 到 09:00


def test_calculate_beat_score():
    """测试节拍分数计算"""
    events = [
        PatientVisitEvent("P001", EventType.REGISTER, "挂号", "内科", "1号楼", "2026-04-25 08:00:00", 10),
        PatientVisitEvent("P001", EventType.WAIT, "候诊", "内科", "1号楼", "2026-04-25 08:05:00", 30),
        PatientVisitEvent("P001", EventType.EXAM, "问诊", "内科", "1号楼", "2026-04-25 08:10:00", 15),
    ]

    score = calculate_beat_score(events)
    # 平均间隔5分钟，100 / (1 + 5) ≈ 16.67
    assert 15 < score < 20


def test_calculate_beat_score_single_event():
    """测试单事件的节拍分数（默认100）"""
    events = [
        PatientVisitEvent("P001", EventType.REGISTER, "挂号", "内科", "1号楼", "2026-04-25 08:00:00", 10),
    ]

    score = calculate_beat_score(events)
    assert score == 100.0
