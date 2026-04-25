"""患者就诊轨迹时间线对齐引擎"""
from typing import List, Dict
from patient_journey.data.models import PatientVisitEvent


def build_patient_timeline(events: List[PatientVisitEvent]) -> Dict[str, List[PatientVisitEvent]]:
    """按patient_id分组并按时间排序，构建患者就诊时间线

    Args:
        events: 患者就诊事件列表

    Returns:
        Dict[str, List[PatientVisitEvent]]: 以patient_id为键的时间线字典
    """
    timeline: Dict[str, List[PatientVisitEvent]] = {}

    # 按patient_id分组
    for event in events:
        if event.patient_id not in timeline:
            timeline[event.patient_id] = []
        timeline[event.patient_id].append(event)

    # 每个患者的事件按timestamp排序
    for patient_id in timeline:
        timeline[patient_id].sort(key=lambda e: e.timestamp)

    return timeline


def calculate_intervals(events: List[PatientVisitEvent]) -> List[Dict]:
    """计算相邻事件之间的时间间隔（分钟）

    Args:
        events: 已按时间排序的事件列表

    Returns:
        List[Dict]: 每个间隔的详细信息列表
    """
    intervals = []

    for i in range(len(events) - 1):
        from_event = events[i]
        to_event = events[i + 1]

        # 解析时间戳
        from_ts = _parse_timestamp(from_event.timestamp)
        to_ts = _parse_timestamp(to_event.timestamp)

        # 计算间隔（分钟）
        interval_minutes = (to_ts - from_ts).total_seconds() / 60.0

        intervals.append({
            "from_event": from_event,
            "to_event": to_event,
            "interval_minutes": interval_minutes,
        })

    return intervals


def calculate_beat_score(events: List[PatientVisitEvent]) -> float:
    """计算时间线的'节拍分数'

    节拍分数反映事件的密集程度：
    - 事件越密集（平均间隔小）→ 分数越高（越正常）
    - 事件越稀疏（平均间隔大）→ 分数越低（越可疑）

    计算方式：100 / (1 + 平均间隔分钟数)

    Args:
        events: 已按时间排序的事件列表

    Returns:
        float: 节拍分数（0-100）
    """
    if len(events) < 2:
        return 100.0

    intervals = calculate_intervals(events)
    if not intervals:
        return 100.0

    total_minutes = sum(iv["interval_minutes"] for iv in intervals)
    avg_interval = total_minutes / len(intervals)

    # 节拍分数：间隔越小分数越高，上限100
    beat_score = 100.0 / (1.0 + avg_interval)
    return beat_score


def _parse_timestamp(ts: str):
    """解析ISO格式时间戳"""
    from datetime import datetime
    # 支持多种格式
    formats = [
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%dT%H:%M:%S.%f",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M:%S.%f",
    ]
    for fmt in formats:
        try:
            return datetime.strptime(ts, fmt)
        except ValueError:
            continue
    # 最后尝试ISO格式
    from datetime import datetime
    return datetime.fromisoformat(ts)
