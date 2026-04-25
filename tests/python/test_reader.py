"""数据读取器测试"""
import pytest
import json
import tempfile
from pathlib import Path
from patient_journey.data.reader import read_json_events, read_csv_events, read_events


def test_read_json_events():
    """测试JSON文件读取"""
    events_data = [
        {
            "patient_id": "P001",
            "event_type": "register",
            "event_name": "挂号",
            "dept": "内科",
            "location": "1号楼",
            "timestamp": "2026-04-25 08:00:00",
            "duration": 10
        },
        {
            "patient_id": "P001",
            "event_type": "wait",
            "event_name": "候诊",
            "dept": "内科",
            "location": "1号楼",
            "timestamp": "2026-04-25 08:10:00",
            "duration": 30
        }
    ]

    with tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False) as f:
        json.dump(events_data, f)
        temp_path = f.name

    try:
        events = read_json_events(temp_path)

        assert len(events) == 2
        assert events[0].patient_id == "P001"
        assert events[0].event_type.value == "register"
        assert events[1].event_type.value == "wait"

    finally:
        Path(temp_path).unlink(missing_ok=True)


def test_read_json_events_with_chinese_fields():
    """测试带中文字段名的JSON读取"""
    events_data = [
        {
            "患者ID": "P002",
            "事件类型": "挂号",
            "事件名称": "挂号",
            "科室": "外科",
            "地点": "2号楼",
            "时间戳": "2026-04-25 09:00:00",
            "持续时长": 15
        }
    ]

    with tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False) as f:
        json.dump(events_data, f)
        temp_path = f.name

    try:
        events = read_json_events(temp_path)

        assert len(events) == 1
        assert events[0].patient_id == "P002"
        assert events[0].event_type.value == "register"

    finally:
        Path(temp_path).unlink(missing_ok=True)


def test_read_nonexistent_file():
    """测试读取不存在的文件"""
    events = read_json_events("nonexistent_file.json")
    assert len(events) == 0


def test_read_events_auto_detect():
    """测试自动检测文件格式"""
    events_data = [
        {
            "patient_id": "P001",
            "event_type": "register",
            "event_name": "挂号",
            "dept": "内科",
            "location": "1号楼",
            "timestamp": "2026-04-25 08:00:00",
            "duration": 10
        }
    ]

    with tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False) as f:
        json.dump(events_data, f)
        temp_path = f.name

    try:
        events = read_events(temp_path)
        assert len(events) == 1

    finally:
        Path(temp_path).unlink(missing_ok=True)
