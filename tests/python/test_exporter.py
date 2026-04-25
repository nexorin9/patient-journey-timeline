"""数据导出器测试"""
import pytest
import json
import tempfile
from pathlib import Path
from patient_journey.data.models import PatientVisitEvent, EventType
from patient_journey.engine.exporter import export_timeline_json, export_single_patient_json


def test_export_timeline_json():
    """测试导出的JSON结构"""
    events = [
        PatientVisitEvent("P001", EventType.REGISTER, "挂号", "内科", "1号楼", "2026-04-25 08:00:00", 10),
        PatientVisitEvent("P001", EventType.WAIT, "候诊", "内科", "1号楼", "2026-04-25 08:10:00", 70),
        PatientVisitEvent("P001", EventType.EXAM, "问诊", "内科", "1号楼", "2026-04-25 09:30:00", 15),
        PatientVisitEvent("P001", EventType.LAB, "检验", "内科", "1号楼", "2026-04-25 09:45:00", 30),
        PatientVisitEvent("P001", EventType.DISPENSARY, "取药", "内科", "1号楼", "2026-04-25 10:15:00", 10),
    ]

    with tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False) as f:
        temp_path = f.name

    try:
        result = export_timeline_json(events, temp_path)

        # 验证顶层结构
        assert "export_info" in result
        assert "patients" in result
        assert "global_statistics" in result

        # 验证export_info
        assert result["export_info"]["total_patients"] == 1
        assert result["export_info"]["total_events"] == 5

        # 验证patients
        assert len(result["patients"]) == 1
        assert result["patients"][0]["patient_id"] == "P001"
        assert len(result["patients"][0]["events"]) == 5
        assert result["patients"][0]["statistics"]["event_count"] == 5
        assert result["patients"][0]["statistics"]["anomaly_count"] >= 1

        # 验证global_statistics
        assert result["global_statistics"]["total_patients"] == 1
        assert result["global_statistics"]["total_events"] == 5

    finally:
        Path(temp_path).unlink(missing_ok=True)


def test_export_single_patient_json():
    """测试单患者导出"""
    events = [
        PatientVisitEvent("P001", EventType.REGISTER, "挂号", "内科", "1号楼", "2026-04-25 08:00:00", 10),
        PatientVisitEvent("P001", EventType.WAIT, "候诊", "内科", "1号楼", "2026-04-25 08:10:00", 70),
        PatientVisitEvent("P001", EventType.EXAM, "问诊", "内科", "1号楼", "2026-04-25 09:30:00", 15),
    ]

    with tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False) as f:
        temp_path = f.name

    try:
        result = export_single_patient_json(events, temp_path)

        assert result["patient_id"] == "P001"
        assert len(result["events"]) == 3
        assert result["statistics"]["event_count"] == 3
        assert "anomalies" in result

    finally:
        Path(temp_path).unlink(missing_ok=True)
