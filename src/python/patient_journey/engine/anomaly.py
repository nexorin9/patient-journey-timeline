"""患者就诊异常检测规则引擎"""
from dataclasses import dataclass, field
from enum import Enum
from typing import List, Dict, Optional, Any
from patient_journey.data.models import PatientVisitEvent, EventType
from patient_journey.engine.aligner import calculate_intervals


class AnomalyLevel(Enum):
    """异常级别"""
    INFO = "info"       # 提示信息
    WARNING = "warning"  # 警告
    CRITICAL = "critical"  # 严重


class AnomalyType(Enum):
    """异常类型"""
    WAIT_LONG = "wait_long"  # 候诊时间过长
    GAP_UNNORMAL = "gap_unnormal"  # 间隔异常
    MISSING_KEY_EVENT = "missing_key_event"  # 缺少关键事件


@dataclass
class AnomalyAnnotation:
    """异常标注"""
    anomaly_type: AnomalyType
    level: AnomalyLevel
    patient_id: str
    event_index: int
    message: str
    details: Dict[str, Any] = field(default_factory=dict)

    def asdict(self) -> dict:
        """转换为字典"""
        return {
            "anomaly_type": self.anomaly_type.value,
            "level": self.level.value,
            "patient_id": self.patient_id,
            "event_index": self.event_index,
            "message": self.message,
            "details": self.details,
        }


@dataclass
class DetectionThresholds:
    """检测阈值配置"""
    wait_long_minutes: float = 60.0  # 候诊超时阈值（分钟）
    gap_std_multiplier: float = 3.0  # 间隔异常的标准差倍数
    gap_min_minutes: float = 1.0  # 最小有效间隔（分钟）

    @classmethod
    def from_dict(cls, d: Dict[str, Any]) -> "DetectionThresholds":
        """从字典创建"""
        return cls(
            wait_long_minutes=d.get("wait_long_minutes", 60.0),
            gap_std_multiplier=d.get("gap_std_multiplier", 3.0),
            gap_min_minutes=d.get("gap_min_minutes", 1.0),
        )


def load_thresholds_from_yaml(config_path: str = None) -> DetectionThresholds:
    """从YAML文件加载检测阈值

    Args:
        config_path: YAML配置文件路径（可选，默认使用内置配置）

    Returns:
        DetectionThresholds: 阈值配置对象
    """
    if config_path is None:
        return DetectionThresholds()

    import yaml
    with open(config_path, "r", encoding="utf-8") as f:
        config = yaml.safe_load(f)
    thresholds = config.get("anomaly_detection", {})
    return DetectionThresholds.from_dict(thresholds)


class AnomalyDetector:
    """异常检测器"""

    # 关键事件类型（用于检测缺少关键节点）
    KEY_EVENT_TYPES = {
        EventType.LAB,
        EventType.IMAGE,
        EventType.DISPENSARY,
    }

    def __init__(self, thresholds: Optional[DetectionThresholds] = None):
        """初始化异常检测器

        Args:
            thresholds: 检测阈值配置（默认为内置值）
        """
        self.thresholds = thresholds or DetectionThresholds()

    def detect_wait_long(self, events: List[PatientVisitEvent]) -> List[AnomalyAnnotation]:
        """检测候诊时间过长的异常

        Args:
            events: 已按时间排序的事件列表

        Returns:
            List[AnomalyAnnotation]: 异常标注列表
        """
        anomalies = []
        patient_id = events[0].patient_id if events else "unknown"

        for i, event in enumerate(events):
            if event.event_type == EventType.WAIT:
                # 获取候诊时长（从duration字段）
                wait_duration = event.duration
                if wait_duration > self.thresholds.wait_long_minutes:
                    anomalies.append(AnomalyAnnotation(
                        anomaly_type=AnomalyType.WAIT_LONG,
                        level=AnomalyLevel.WARNING,
                        patient_id=patient_id,
                        event_index=i,
                        message=f"候诊时间过长（{wait_duration}分钟 > {self.thresholds.wait_long_minutes}分钟阈值）",
                        details={
                            "duration_minutes": wait_duration,
                            "threshold_minutes": self.thresholds.wait_long_minutes,
                            "event_name": event.event_name,
                            "location": event.location,
                        }
                    ))

        return anomalies

    def detect_gap_unnormal(self, events: List[PatientVisitEvent]) -> List[AnomalyAnnotation]:
        """检测相邻事件间隔异常

        通过计算所有间隔的标准差，找出超过正常范围3倍的间隔

        Args:
            events: 已按时间排序的事件列表

        Returns:
            List[AnomalyAnnotation]: 异常标注列表
        """
        anomalies = []
        if len(events) < 2:
            return anomalies

        intervals = calculate_intervals(events)
        if not intervals:
            return anomalies

        # 计算间隔的统计信息
        gap_values = [iv["interval_minutes"] for iv in intervals]
        if not gap_values:
            return anomalies

        # 计算均值和标准差
        mean_gap = sum(gap_values) / len(gap_values)
        if len(gap_values) > 1:
            variance = sum((g - mean_gap) ** 2 for g in gap_values) / len(gap_values)
            std_gap = variance ** 0.5
        else:
            std_gap = 0.0

        upper_threshold = mean_gap + self.thresholds.gap_std_multiplier * std_gap

        patient_id = events[0].patient_id

        for i, iv in enumerate(intervals):
            gap = iv["interval_minutes"]
            # 跳过太小的间隔（认为是同时发生的正常事件）
            if gap < self.thresholds.gap_min_minutes:
                continue
            # 检查是否超过上限
            if std_gap > 0 and gap > upper_threshold:
                level = AnomalyLevel.CRITICAL if gap > upper_threshold * 1.5 else AnomalyLevel.WARNING
                anomalies.append(AnomalyAnnotation(
                    anomaly_type=AnomalyType.GAP_UNNORMAL,
                    level=level,
                    patient_id=patient_id,
                    event_index=i + 1,  # 标记第二个事件
                    message=f"事件间隔异常（{gap:.1f}分钟，超过均值+{self.thresholds.gap_std_multiplier}倍标准差 {upper_threshold:.1f}分钟）",
                    details={
                        "gap_minutes": gap,
                        "mean_gap": mean_gap,
                        "std_gap": std_gap,
                        "threshold": upper_threshold,
                        "from_event": iv["from_event"].event_name,
                        "to_event": iv["to_event"].event_name,
                    }
                ))

        return anomalies

    def detect_missing_key_events(self, events: List[PatientVisitEvent]) -> List[AnomalyAnnotation]:
        """检测缺少关键事件

        检查患者就诊轨迹是否包含关键事件（如检验、影像、取药）

        Args:
            events: 患者事件列表

        Returns:
            List[AnomalyAnnotation]: 异常标注列表
        """
        anomalies = []
        if not events:
            return anomalies

        patient_id = events[0].patient_id
        event_types = {e.event_type for e in events}

        missing_key_events = self.KEY_EVENT_TYPES - event_types

        if missing_key_events and len(events) > 2:
            # 只有当患者有足够多事件但仍缺少关键事件时才报警
            for missing_type in missing_key_events:
                level = AnomalyLevel.INFO if missing_type in {EventType.LAB, EventType.IMAGE} else AnomalyLevel.WARNING
                anomalies.append(AnomalyAnnotation(
                    anomaly_type=AnomalyType.MISSING_KEY_EVENT,
                    level=level,
                    patient_id=patient_id,
                    event_index=-1,  # 表示全局异常
                    message=f"缺少关键就诊节点（{missing_type.value}）",
                    details={
                        "missing_event_type": missing_type.value,
                        "existing_event_types": [t.value for t in event_types],
                    }
                ))

        return anomalies

    def detect(self, events: List[PatientVisitEvent]) -> List[AnomalyAnnotation]:
        """执行完整异常检测

        Args:
            events: 已按时间排序的事件列表

        Returns:
            List[AnomalyAnnotation]: 所有异常标注列表
        """
        all_anomalies = []

        # 候诊超时检测
        all_anomalies.extend(self.detect_wait_long(events))

        # 间隔异常检测
        all_anomalies.extend(self.detect_gap_unnormal(events))

        # 缺少关键事件检测
        all_anomalies.extend(self.detect_missing_key_events(events))

        return all_anomalies


def annotate_events_with_anomalies(
    events: List[PatientVisitEvent],
    anomalies: List[AnomalyAnnotation]
) -> List[Dict]:
    """将异常标注附加到事件列表

    Args:
        events: 患者事件列表
        anomalies: 异常标注列表

    Returns:
        List[Dict]: 带异常标注的事件字典列表
    """
    # 按patient_id和event_index建立异常索引
    anomaly_index: Dict[str, List[AnomalyAnnotation]] = {}
    for anomaly in anomalies:
        key = f"{anomaly.patient_id}_{anomaly.event_index}"
        if key not in anomaly_index:
            anomaly_index[key] = []
        anomaly_index[key].append(anomaly)

    # 附加到事件
    result = []
    for i, event in enumerate(events):
        event_dict = event.asdict()
        key = f"{event.patient_id}_{i}"
        if key in anomaly_index:
            event_dict["anomalies"] = [a.asdict() for a in anomaly_index[key]]
        else:
            event_dict["anomalies"] = []
        result.append(event_dict)

    return result
