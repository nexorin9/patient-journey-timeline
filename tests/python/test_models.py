"""Python数据模型测试"""
import pytest
from patient_journey.data.models import PatientVisitEvent, EventType


def test_patient_visit_event_creation():
    """测试创建患者就诊事件"""
    event = PatientVisitEvent(
        patient_id="P001",
        event_type=EventType.REGISTER,
        event_name="挂号",
        dept="内科",
        location="1号楼1层",
        timestamp="2026-04-25 08:00:00",
        duration=10
    )
    assert event.patient_id == "P001"
    assert event.event_type == EventType.REGISTER
    assert event.event_name == "挂号"
    assert event.dept == "内科"
    assert event.duration == 10


def test_event_type_enum():
    """测试事件类型枚举"""
    assert EventType.REGISTER.value == "register"
    assert EventType.WAIT.value == "wait"
    assert EventType.EXAM.value == "exam"
    assert EventType.LAB.value == "lab"
    assert EventType.IMAGE.value == "image"
    assert EventType.INJECTION.value == "injection"
    assert EventType.DISPENSARY.value == "dispensary"
    assert EventType.INPATIENT.value == "inpatient"
    assert EventType.DISCHARGE.value == "discharge"
    assert EventType.OTHER.value == "other"


def test_patient_visit_event_asdict():
    """测试转换为字典"""
    event = PatientVisitEvent(
        patient_id="P001",
        event_type=EventType.REGISTER,
        event_name="挂号",
        dept="内科",
        location="1号楼1层",
        timestamp="2026-04-25 08:00:00",
        duration=10
    )
    d = event.asdict()
    assert d["patient_id"] == "P001"
    assert d["event_type"] == "register"
    assert d["event_name"] == "挂号"
