# 患者就诊轨迹时空图

将患者在院内的扫码事件（挂号/检查/输液/取药/腕带感应等）串联为 HTML 时间线可视化，患者可在手机端或自助机查看自己的完整就诊路径，标注异常等待节点，辅助流程改进。

## 核心功能

- **事件采集与模拟**：采集患者院内各环节扫码事件，支持模拟数据生成
- **时间线对齐引擎**：按患者 ID 分组、按时间戳排序，计算相邻事件间隔
- **异常检测**：候诊超时（默认 >60min）、间隔异常、缺失关键节点检测
- **HTML 可视化**：自包含 HTML 文件（可离线打开），移动端友好
- **批量处理**：支持多患者批量生成时间线
- **全局统计**：全院层面各科室平均候诊时间、异常占比等统计

## 技术架构

```
patient-journey-timeline/
├── src/
│   ├── python/              # Python 数据适配层
│   │   ├── patient_journey/
│   │   │   ├── data/        # 数据模型、模拟器、读取器
│   │   │   ├── engine/      # 对齐引擎、异常检测、导出器
│   │   │   └── cli.py        # Python CLI 入口
│   │   ├── pyproject.toml
│   │   └── requirements.txt
│   ├── types/               # TypeScript 类型定义
│   ├── cli/                 # TypeScript CLI 命令
│   ├── python/              # Python 子进程调用封装
│   ├── renderer/            # HTML 渲染器 + i18n
│   └── templates/           # HTML 模板
├── data/sample/             # 示例数据
├── docs/                    # 文档
└── tests/                   # 单元测试
```

## 示例数据

项目自带 `data/sample/sample_events.json`，包含 10 名患者的模拟就诊事件（约 54 条记录），覆盖正常流程和异常等待节点。可直接用于测试：

```bash
# 直接使用示例数据测试
python -m patient_journey analyze --input data/sample/sample_events.json --output output/
npm run cli -- visualize --input output/timeline_data.json --output output/timeline.html
```

如需替换为真实 HIS 数据，只需按相同 JSON 格式提供事件列表即可。

## 快速开始

### 前置依赖

- Python 3.9+
- Node.js 18+

### 安装

```bash
# Python 依赖
cd src/python
pip install -e .

# Node.js 依赖
cd ../..
npm install
```

### 使用

```bash
# 生成模拟数据
python -m patient_journey generate --output data/sample/

# 分析患者轨迹
python -m patient_journey analyze --input data/sample/sample_patients_10.json --output output/

# 生成 HTML 时间线
npm run cli -- visualize --input output/timeline_data.json --output output/timeline.html

# 批量处理
npm run cli -- batch --input data/sample/sample_patients_10.json --output output/
```

## 异常检测规则

| 异常类型 | 说明 | 默认阈值 |
|---------|------|---------|
| WAIT_LONG | 候诊间隔超时 | 60 分钟 |
| GAP_UNNORMAL | 相邻事件间隔异常 | 3 倍标准差 |
| MISSING_KEY_EVENT | 缺少关键节点 | 取药/检验报告 |

## 项目类型

- **技术栈**：Python + TypeScript/Node.js
- **核心模块**：数据适配层（Python）、时间线对齐引擎（Python）、异常检测规则引擎（Python）、TypeScript CLI + HTML 可视化

## 与类似项目的差异

- **患者视角 vs 医生视角**：聚焦患者就诊路径，而非诊疗详情
- **扫码事件 vs LIS/PACS**：基于扫码感知事件，而非检查设备数据
- **实时感知 vs 回溯分析**：支持患者实时查看当前就诊节点

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
