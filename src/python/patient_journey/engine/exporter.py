"""患者就诊轨迹可视化数据导出器"""
import json
from typing import List, Dict, Any
from pathlib import Path

from patient_journey.data.models import PatientVisitEvent, EventType
from patient_journey.engine.aligner import build_patient_timeline, calculate_intervals, calculate_beat_score
from patient_journey.engine.anomaly import AnomalyDetector, annotate_events_with_anomalies


def export_timeline_json(
    events: List[PatientVisitEvent],
    output_path: str,
    config_path: str = None
) -> Dict[str, Any]:
    """将处理后的就诊轨迹导出为JSON（供TypeScript使用）

    Args:
        events: 患者就诊事件列表
        output_path: 输出文件路径
        config_path: 异常检测阈值配置文件路径（可选）

    Returns:
        Dict[str, Any]: 导出的数据结构
    """
    # 构建时间线
    timeline = build_patient_timeline(events)

    # 加载异常检测器
    detector = AnomalyDetector()
    if config_path:
        from patient_journey.engine.anomaly import load_thresholds_from_yaml
        detector = AnomalyDetector(load_thresholds_from_yaml(config_path))

    # 处理每个患者的时间线
    patient_timelines = []
    all_anomalies = []

    for patient_id, patient_events in timeline.items():
        # 计算间隔
        intervals = calculate_intervals(patient_events)

        # 计算节拍分数
        beat_score = calculate_beat_score(patient_events)

        # 异常检测
        anomalies = detector.detect(patient_events)
        all_anomalies.extend(anomalies)

        # 附加异常标注到事件
        annotated_events = annotate_events_with_anomalies(patient_events, anomalies)

        # 计算统计信息
        total_duration = 0
        for iv in intervals:
            total_duration += iv["interval_minutes"]

        event_type_counts: Dict[str, int] = {}
        for e in patient_events:
            event_type_value = e.event_type.value
            event_type_counts[event_type_value] = event_type_counts.get(event_type_value, 0) + 1

        patient_timeline_data = {
            "patient_id": patient_id,
            "events": annotated_events,
            "statistics": {
                "total_duration_minutes": total_duration,
                "event_count": len(patient_events),
                "anomaly_count": len(anomalies),
                "beat_score": round(beat_score, 2),
                "event_type_counts": event_type_counts,
                "first_event_time": patient_events[0].timestamp if patient_events else None,
                "last_event_time": patient_events[-1].timestamp if patient_events else None,
            },
            "anomalies": [a.asdict() for a in anomalies],
        }
        patient_timelines.append(patient_timeline_data)

    # 全局统计
    global_anomaly_counts: Dict[str, int] = {}
    for a in all_anomalies:
        key = a.anomaly_type.value
        global_anomaly_counts[key] = global_anomaly_counts.get(key, 0) + 1

    total_patients = len(patient_timelines)
    total_events = sum(p["statistics"]["event_count"] for p in patient_timelines)
    total_anomalies = sum(p["statistics"]["anomaly_count"] for p in patient_timelines)

    # 构建导出数据结构
    export_data = {
        "export_info": {
            "total_patients": total_patients,
            "total_events": total_events,
            "total_anomalies": total_anomalies,
            "export_timestamp": str(Path(output_path).stat().st_mtime) if Path(output_path).exists() else None,
        },
        "patients": patient_timelines,
        "global_statistics": {
            "total_patients": total_patients,
            "total_events": total_events,
            "total_anomalies": total_anomalies,
            "anomaly_type_counts": global_anomaly_counts,
            "avg_events_per_patient": round(total_events / total_patients, 2) if total_patients > 0 else 0,
            "avg_anomalies_per_patient": round(total_anomalies / total_patients, 2) if total_patients > 0 else 0,
        }
    }

    # 写入JSON文件
    output_dir = Path(output_path).parent
    output_dir.mkdir(parents=True, exist_ok=True)

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(export_data, f, ensure_ascii=False, indent=2)

    return export_data


def export_single_patient_json(
    events: List[PatientVisitEvent],
    output_path: str,
    config_path: str = None
) -> Dict[str, Any]:
    """导出单个患者的就诊轨迹JSON

    Args:
        events: 单个患者的事件列表（必须属于同一患者）
        output_path: 输出文件路径
        config_path: 异常检测阈值配置文件路径（可选）

    Returns:
        Dict[str, Any]: 导出的数据结构
    """
    if not events:
        raise ValueError("事件列表为空")

    patient_id = events[0].patient_id

    # 异常检测器
    detector = AnomalyDetector()
    if config_path:
        from patient_journey.engine.anomaly import load_thresholds_from_yaml
        detector = AnomalyDetector(load_thresholds_from_yaml(config_path))

    # 计算间隔和节拍分数
    intervals = calculate_intervals(events)
    beat_score = calculate_beat_score(events)

    # 异常检测
    anomalies = detector.detect(events)

    # 附加异常标注
    annotated_events = annotate_events_with_anomalies(events, anomalies)

    # 统计
    total_duration = sum(iv["interval_minutes"] for iv in intervals)
    event_type_counts: Dict[str, int] = {}
    for e in events:
        event_type_value = e.event_type.value
        event_type_counts[event_type_value] = event_type_counts.get(event_type_value, 0) + 1

    export_data = {
        "patient_id": patient_id,
        "events": annotated_events,
        "statistics": {
            "total_duration_minutes": total_duration,
            "event_count": len(events),
            "anomaly_count": len(anomalies),
            "beat_score": round(beat_score, 2),
            "event_type_counts": event_type_counts,
            "first_event_time": events[0].timestamp,
            "last_event_time": events[-1].timestamp,
        },
        "anomalies": [a.asdict() for a in anomalies],
    }

    # 写入文件
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(export_data, f, ensure_ascii=False, indent=2)

    return export_data


# CLI直接调用入口
if __name__ == "__main__":
    import argparse
    import sys

    parser = argparse.ArgumentParser(description="患者就诊轨迹数据导出器")
    parser.add_argument("--input", "-i", required=True, help="输入JSON事件文件路径")
    parser.add_argument("--output", "-o", required=True, help="输出JSON文件路径")
    parser.add_argument("--config", "-c", help="异常检测阈值配置文件路径（YAML）")

    args = parser.parse_args()

    # 读取输入数据
    from patient_journey.data.reader import read_json_events

    try:
        events = read_json_events(args.input)
        print(f"已读取 {len(events)} 个事件")

        result = export_timeline_json(events, args.output, args.config)
        print(f"已导出到 {args.output}")
        print(f"患者数: {result['export_info']['total_patients']}")
        print(f"异常数: {result['export_info']['total_anomalies']}")
    except Exception as e:
        print(f"导出失败: {e}", file=sys.stderr)
        sys.exit(1)