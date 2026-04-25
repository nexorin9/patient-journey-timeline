"""患者就诊轨迹CLI入口"""
import argparse
import sys
import logging
from pathlib import Path
from typing import Optional

from patient_journey.data.simulator import generate_sample_events
from patient_journey.data.reader import read_json_events, read_csv_events
from patient_journey.engine.exporter import export_timeline_json, export_single_patient_json

# 配置日志
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S"
)
logger = logging.getLogger(__name__)


def setup_logging(verbose: bool = False) -> None:
    """配置日志级别"""
    if verbose:
        logging.getLogger().setLevel(logging.DEBUG)
        logger.debug("调试模式已开启")


def cmd_generate(args: argparse.Namespace) -> int:
    """生成模拟数据命令"""
    output_path = args.output or "data/sample/generated_events.json"
    num_patients = args.patients or 10
    events_per_patient = args.events or 8

    logger.info(f"开始生成 {num_patients} 个患者的模拟就诊事件...")

    try:
        events = generate_sample_events(
            num_patients=num_patients,
            events_per_patient=events_per_patient,
            seed=args.seed
        )

        # 确保输出目录存在
        output_file = Path(output_path)
        output_file.parent.mkdir(parents=True, exist_ok=True)

        # 直接保存为JSON格式的原始事件列表
        import json
        events_data = [e.asdict() for e in events]
        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(events_data, f, ensure_ascii=False, indent=2)

        logger.info(f"模拟数据已生成并保存到: {output_path}")
        logger.info(f"共生成 {len(events)} 个事件")
        return 0
    except Exception as e:
        logger.error(f"生成模拟数据失败: {e}")
        if args.verbose:
            import traceback
            traceback.print_exc()
        return 1


def cmd_analyze(args: argparse.Namespace) -> int:
    """分析就诊轨迹命令"""
    if not args.input:
        logger.error("缺少必需参数: --input")
        return 1

    input_path = args.input
    output_dir = args.output or "output/"
    config_path = args.config

    logger.info(f"开始分析就诊轨迹: {input_path}")

    try:
        # 根据输入格式读取数据
        if input_path.endswith('.csv'):
            events = read_csv_events(input_path)
        else:
            events = read_json_events(input_path)

        logger.info(f"已读取 {len(events)} 个事件")

        # 导出分析结果
        output_path = Path(output_dir) / "analysis_result.json"
        result = export_timeline_json(events, str(output_path), config_path)

        logger.info(f"分析完成，结果已保存到: {output_path}")
        logger.info(f"患者数: {result['export_info']['total_patients']}")
        logger.info(f"异常事件数: {result['export_info']['total_anomalies']}")

        return 0
    except Exception as e:
        logger.error(f"分析失败: {e}")
        if args.verbose:
            import traceback
            traceback.print_exc()
        return 1


def cmd_visualize(args: argparse.Namespace) -> int:
    """生成可视化HTML命令"""
    if not args.input:
        logger.error("缺少必需参数: --input")
        return 1

    input_path = args.input
    output_html = args.output or "output/timeline.html"
    threshold = args.threshold

    logger.info(f"开始生成可视化时间线: {input_path}")

    try:
        # 读取事件数据
        if input_path.endswith('.csv'):
            events = read_csv_events(input_path)
        else:
            events = read_json_events(input_path)

        logger.info(f"已读取 {len(events)} 个事件")

        # 导出JSON供后续可视化使用
        config_path = None
        if threshold:
            # 创建临时配置文件
            import tempfile
            import yaml
            temp_config = tempfile.NamedTemporaryFile(mode='w', suffix='.yaml', delete=False)
            yaml.dump({"wait_long_threshold": threshold}, temp_config)
            temp_config.close()
            config_path = temp_config.name

        output_json = output_html.replace('.html', '.json')
        result = export_timeline_json(events, output_json, config_path)

        logger.info(f"数据已导出到: {output_json}")
        logger.info(f"请使用 TypeScript CLI 的 visualize 命令生成 HTML")

        return 0
    except Exception as e:
        logger.error(f"可视化数据准备失败: {e}")
        if args.verbose:
            import traceback
            traceback.print_exc()
        return 1


def main(argv: Optional[list] = None) -> int:
    """CLI主入口"""
    parser = argparse.ArgumentParser(
        prog="patient-journey",
        description="患者就诊轨迹时空图可视化工具 - Python引擎",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
示例用法:
  patient-journey generate --patients 20 --output data/events.json
  patient-journey analyze --input data/events.json --output output/
  patient-journey visualize --input data/events.json --output timeline.html --threshold 60
        """
    )

    # 全局选项
    parser.add_argument("--verbose", "-v", action="store_true", help="启用详细输出")
    parser.add_argument("--version", action="version", version="%(prog)s 0.1.0")

    # 子命令
    subparsers = parser.add_subparsers(dest="command", help="可用命令")

    # generate命令
    gen_parser = subparsers.add_parser("generate", help="生成模拟就诊事件数据")
    gen_parser.add_argument("--patients", "-p", type=int, default=10, help="患者数量 (默认: 10)")
    gen_parser.add_argument("--events", "-e", type=int, default=8, help="每患者事件数 (默认: 8)")
    gen_parser.add_argument("--output", "-o", help="输出文件路径")
    gen_parser.add_argument("--seed", "-s", type=int, help="随机种子 (用于复现)")
    gen_parser.set_defaults(func=cmd_generate)

    # analyze命令
    analyze_parser = subparsers.add_parser("analyze", help="分析就诊轨迹数据")
    analyze_parser.add_argument("--input", "-i", required=True, help="输入事件文件路径 (JSON/CSV)")
    analyze_parser.add_argument("--output", "-o", default="output/", help="输出目录")
    analyze_parser.add_argument("--config", "-c", help="异常检测阈值配置文件 (YAML)")
    analyze_parser.add_argument("--format", "-f", choices=["json", "csv"], default="json", help="输入文件格式")
    analyze_parser.set_defaults(func=cmd_analyze)

    # visualize命令
    vis_parser = subparsers.add_parser("visualize", help="准备可视化数据")
    vis_parser.add_argument("--input", "-i", required=True, help="输入事件文件路径")
    vis_parser.add_argument("--output", "-o", help="输出HTML文件路径")
    vis_parser.add_argument("--threshold", "-t", type=int, help="候诊超时阈值 (分钟)")
    vis_parser.set_defaults(func=cmd_visualize)

    args = parser.parse_args(argv)

    # 设置日志级别
    setup_logging(args.verbose)

    # 如果没有子命令，显示帮助
    if not args.command:
        parser.print_help()
        return 0

    # 执行子命令
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
