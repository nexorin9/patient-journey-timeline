# Patient Journey Timeline Visualization

Transforms patient in-hospital scan events (registration, examinations, infusion, medication pickup, wristband sensing, etc.) into an HTML timeline visualization. Patients can view their complete visit path on mobile devices or self-service kiosks, with abnormal waiting nodes annotated to assist process improvement.

## Core Features

- **Event Collection & Simulation**: Collects patient scan events from various hospital touchpoints, supports simulated data generation
- **Timeline Alignment Engine**: Groups by patient ID, sorts by timestamp, calculates intervals between adjacent events
- **Anomaly Detection**: Waiting timeout (default >60min), abnormal intervals, missing key node detection
- **HTML Visualization**: Self-contained HTML file (works offline), mobile-friendly
- **Batch Processing**: Supports batch timeline generation for multiple patients
- **Global Statistics**: Hospital-wide statistics including average wait times by department, anomaly ratios, etc.

## Technical Architecture

```
patient-journey-timeline/
├── src/
│   ├── python/              # Python data adapter layer
│   │   ├── patient_journey/
│   │   │   ├── data/        # Data models, simulator, reader
│   │   │   ├── engine/      # Alignment engine, anomaly detection, exporter
│   │   │   └── cli.py        # Python CLI entry point
│   │   ├── pyproject.toml
│   │   └── requirements.txt
│   ├── types/               # TypeScript type definitions
│   ├── cli/                 # TypeScript CLI commands
│   ├── python/              # Python subprocess wrapper
│   ├── renderer/            # HTML renderer + i18n
│   └── templates/           # HTML templates
├── data/sample/             # Sample data
├── docs/                    # Documentation
└── tests/                   # Unit tests
```

## Sample Data

The project includes `data/sample/sample_events.json` with simulated visit events for 10 patients (approximately 54 records), covering normal flows and abnormal waiting nodes. Can be used directly for testing:

```bash
# Test directly with sample data
python -m patient_journey analyze --input data/sample/sample_events.json --output output/
npm run cli -- visualize --input output/timeline_data.json --output output/timeline.html
```

To replace with real HIS data, simply provide the event list in the same JSON format.

## Quick Start

### Prerequisites

- Python 3.9+
- Node.js 18+

### Installation

```bash
# Python dependencies
cd src/python
pip install -e .

# Node.js dependencies
cd ../..
npm install
```

### Usage

```bash
# Generate simulated data
python -m patient_journey generate --output data/sample/

# Analyze patient journey
python -m patient_journey analyze --input data/sample/sample_patients_10.json --output output/

# Generate HTML timeline
npm run cli -- visualize --input output/timeline_data.json --output output/timeline.html

# Batch processing
npm run cli -- batch --input data/sample/sample_patients_10.json --output output/
```

## Anomaly Detection Rules

| Anomaly Type | Description | Default Threshold |
|-------------|-------------|-------------------|
| WAIT_LONG | Waiting interval timeout | 60 minutes |
| GAP_UNNORMAL | Abnormal interval between adjacent events | 3x standard deviation |
| MISSING_KEY_EVENT | Missing key nodes | Medication pickup / Lab reports |

## Project Type

- **Tech Stack**: Python + TypeScript/Node.js
- **Core Modules**: Data adapter layer (Python), Timeline alignment engine (Python), Anomaly detection rule engine (Python), TypeScript CLI + HTML visualization

## Differences from Similar Projects

- **Patient Perspective vs Doctor Perspective**: Focuses on patient visit path rather than diagnosis details
- **Scan Events vs LIS/PACS**: Based on scan-perceived events rather than examination equipment data
- **Real-time Sensing vs Retrospective Analysis**: Supports patients viewing their current visit nodes in real-time

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
