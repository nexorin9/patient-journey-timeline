"""患者就诊轨迹CLI入口 - 支持 python -m patient_journey 直接运行"""
from patient_journey.cli import main

if __name__ == "__main__":
    import sys
    sys.exit(main())
