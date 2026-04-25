# CLI 使用指南

患者就诊轨迹时空图命令行工具。

## 命令列表

### 1. generate - 生成模拟数据

```bash
python -m patient_journey generate --output data/sample/ --patients 10
```

**选项**：
- `--output`, `-o`：输出目录（默认 data/sample/）
- `--patients`, `-n`：生成的患者数量（默认 10）

### 2. analyze - 分析患者轨迹

```bash
python -m patient_journey analyze --input data/sample/sample_events.json --output output/
```

**选项**：
- `--input`, `-i`：输入文件路径（JSON 或 CSV）
- `--output`, `-o`：输出目录
- `--threshold`, `-t`：候诊超时阈值（分钟，默认 60）
- `--verbose`, `-v`：显示详细日志

### 3. visualize - 生成 HTML 时间线

```bash
npm run cli -- visualize --input output/timeline_data.json --output output/timeline.html
```

**选项**：
- `--input`, `-i`：输入 JSON 文件路径
- `--output`, `-o`：输出 HTML 文件路径
- `--lang`：语言（zh/en，默认 zh）

### 4. batch - 批量生成时间线

```bash
npm run cli -- batch --input data/sample/sample_events.json --output output/
```

**选项**：
- `--input`, `-i`：输入文件路径
- `--output`, `-o`：输出目录
- `--lang`：语言（zh/en，默认 zh）

### 5. stats - 全院统计

```bash
npm run cli -- stats --input output/timeline_data.json --output stats.json
```

**选项**：
- `--input`, `-i`：输入 JSON 文件路径
- `--output`, `-o`：输出 JSON 文件路径

### 6. query - 单患者查询

```bash
npm run cli -- query --id P0001 --input output/
```

**选项**：
- `--id`：患者 ID
- `--input`, `-i`：批量结果目录

## 典型使用场景

### 场景一：单患者分析

```bash
# 1. 生成模拟数据
python -m patient_journey generate --output data/sample/

# 2. 分析患者轨迹
python -m patient_journey analyze --input data/sample/sample_events.json --output output/

# 3. 生成单个 HTML 时间线
npm run cli -- visualize --input output/timeline_data.json --output output/timeline.html
```

### 场景二：批量生成多患者时间线

```bash
# 批量处理
npm run cli -- batch --input data/sample/sample_events.json --output output/

# 查看所有患者时间线（位于 output/patient_P0001/timeline.html 等）
```

### 场景三：全院统计

```bash
# 生成统计报告
npm run cli -- stats --input output/timeline_data.json --output stats.json

# 分析 Top3 异常患者
```

## Python 引擎故障排除

### 问题：Python 模块未找到

```bash
cd src/python
pip install -e .
```

### 问题：数据格式错误

确保输入 JSON 包含以下字段：
- `patient_id`：患者 ID
- `event_type`：事件类型（register/wait/exam/lab/image/injection/dispensary/inpatient/discharge/other）
- `timestamp`：时间戳（YYYY-MM-DD HH:MM:SS 格式）

### 问题：Node.js 调用 Python 失败

检查 Python 是否在系统 PATH 中：
```bash
python --version
```

## 数据格式说明

### 输入 JSON 格式

```json
[
  {
    "patient_id": "P0001",
    "event_type": "register",
    "event_name": "挂号",
    "dept": "内科",
    "location": "1号楼1层挂号处",
    "timestamp": "2026-04-25 08:00:00",
    "duration": 10,
    "notes": null
  }
]
```

### 输出 JSON 格式（timeline_data.json）

```json
{
  "patient_id": "P0001",
  "events": [
    {
      "event_type": "register",
      "event_name": "挂号",
      "timestamp": "2026-04-25 08:00:00",
      "interval_minutes": 0,
      "anomaly": null
    }
  ],
  "statistics": {
    "total_minutes": 95,
    "event_count": 5,
    "anomaly_count": 1,
    "beat_score": 0.85
  }
}
```
