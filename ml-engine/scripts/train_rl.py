"""Train a tabular Q-Learning traffic signal policy in SUMO and save it as JSON.

Example (from the project root)::

    python ml-engine/scripts/train_rl.py --scenario rush_hour --episodes 10 --seeds 1 2 3 --seed 42
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

from traffic_ml.config import (
    DEFAULT_END_TIME_S,
    DEFAULT_SEED,
    EVAL_SCENARIO_FILES,
    EVAL_SEEDS,
    RESULTS_DIR,
    RL_DECISION_INTERVAL_S,
    RL_DISCOUNT_FACTOR,
    RL_EPSILON_DECAY,
    RL_EPSILON_MIN,
    RL_EPSILON_START,
    RL_LEARNING_RATE,
    RL_POLICIES_DIR,
    RL_TRAINING_END_TIME_S,
    SCENARIO_CONFIGS,
    TRAIN_SEEDS,
)
from traffic_ml.reinforcement_learning.evaluation import (
    evaluate_policy,
    summarize_rl_evaluation,
)
from traffic_ml.reinforcement_learning.q_learning_agent import QLearningConfig
from traffic_ml.reinforcement_learning.training import EpisodeRecord, train_q_learning
from traffic_ml.utils.file_utils import ensure_parent_dir, write_json
from traffic_ml.utils.logging_config import configure_logging

SUPPORTED_SCENARIOS = tuple(list(SCENARIO_CONFIGS) + list(EVAL_SCENARIO_FILES))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--scenario", required=True, choices=SUPPORTED_SCENARIOS)
    parser.add_argument("--episodes", type=int, default=20, help="training episodes (default: 20)")
    parser.add_argument("--seeds", nargs="+", type=int, default=list(TRAIN_SEEDS))
    parser.add_argument("--end", type=float, default=RL_TRAINING_END_TIME_S)
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED, help="agent RNG seed")
    parser.add_argument("--alpha", type=float, default=RL_LEARNING_RATE)
    parser.add_argument("--gamma", type=float, default=RL_DISCOUNT_FACTOR)
    parser.add_argument("--epsilon", type=float, default=RL_EPSILON_START)
    parser.add_argument("--epsilon-decay", type=float, default=RL_EPSILON_DECAY)
    parser.add_argument("--min-epsilon", type=float, default=RL_EPSILON_MIN)
    parser.add_argument("--decision-interval", type=int, default=RL_DECISION_INTERVAL_S)
    parser.add_argument("--policy-out", type=Path, default=None)
    parser.add_argument(
        "--history-out",
        type=Path,
        default=None,
        help="optional path to export structured JSON training history",
    )
    parser.add_argument("--overwrite", action="store_true")
    parser.add_argument("--resume", type=Path, default=None, help="resume from a saved policy JSON")
    parser.add_argument(
        "--evaluate",
        action="store_true",
        help="run frozen-policy evaluation on unseen seeds after training",
    )
    parser.add_argument("--eval-seeds", nargs="+", type=int, default=list(EVAL_SEEDS))
    parser.add_argument("--eval-end", type=float, default=DEFAULT_END_TIME_S)
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    configure_logging(level=logging.WARNING)

    policy_out = args.policy_out or RL_POLICIES_DIR / f"rl_{args.scenario}.json"
    if policy_out.exists() and not args.overwrite:
        print(
            f"Refusing to overwrite {policy_out} (pass --overwrite or --policy-out).",
            file=sys.stderr,
        )
        return 2

    def progress(rec: EpisodeRecord) -> None:
        print(
            f"ep {rec.episode:3d}/{args.episodes}  seed={rec.seed:<3}  eps={rec.epsilon:.3f}  "
            f"reward={rec.total_reward:10.1f}  wait={rec.avg_waiting_time:6.2f}s  "
            f"queue={rec.avg_queue_length:5.2f}  states={rec.num_states:3d}  "
            f"({rec.wall_time_s:.1f}s)"
        )

    try:
        agent_cfg = QLearningConfig(
            alpha=args.alpha,
            gamma=args.gamma,
            epsilon=args.epsilon,
            epsilon_decay=args.epsilon_decay,
            min_epsilon=args.min_epsilon,
            seed=args.seed,
        )
        result = train_q_learning(
            scenario_name=args.scenario,
            episodes=args.episodes,
            seeds=tuple(args.seeds),
            end_time=args.end,
            agent_config=agent_cfg,
            decision_interval_s=args.decision_interval,
            resume_from=args.resume,
            policy_out=policy_out,
            overwrite=args.overwrite,
            progress=progress,
        )
    except (FileNotFoundError, FileExistsError, ValueError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    history_path = ensure_parent_dir(
        RESULTS_DIR / f"rl_training_history_{args.scenario}.csv"
    )
    with history_path.open("w", encoding="utf-8") as fh:
        fh.write(
            "episode,seed,epsilon,total_reward,avg_waiting_time,"
            "avg_queue_length,throughput,num_states,wall_time_s\n"
        )
        for r in result.history:
            fh.write(
                f"{r.episode},{r.seed},{r.epsilon:.6f},{r.total_reward:.4f},"
                f"{r.avg_waiting_time:.4f},{r.avg_queue_length:.4f},"
                f"{r.throughput},{r.num_states},{r.wall_time_s:.2f}\n"
            )

    print(
        f"\nBest episode: {result.best_episode} (reward={result.best_reward:.1f}, "
        f"states={len(result.best_q_table)})"
    )
    print(f"Saved policy to {policy_out}")
    print(f"Saved training history to {history_path}")

    if args.history_out is not None:
        history_payload = {
            "scenario": result.scenario_name,
            "episodes": result.episodes,
            "training_seeds": list(result.seeds),
            "end_time": result.end_time,
            "agent_seed": args.seed,
            "best_episode": result.best_episode,
            "best_reward": result.best_reward,
            "policy_path": str(policy_out),
            "history_csv_path": str(history_path),
            "history": [
                {
                    "episode": r.episode,
                    "seed": r.seed,
                    "epsilon": round(r.epsilon, 6),
                    "total_reward": round(r.total_reward, 6),
                    "avg_waiting_time": round(r.avg_waiting_time, 6),
                    "avg_queue_length": round(r.avg_queue_length, 6),
                    "throughput": r.throughput,
                    "num_states": r.num_states,
                    "wall_time_s": round(r.wall_time_s, 3),
                }
                for r in result.history
            ],
        }
        hist_json = write_json(args.history_out, history_payload, overwrite=True)
        print(f"Saved JSON history to {hist_json}")

    if args.evaluate:
        print(f"\nEvaluating frozen policy on '{args.scenario}' seeds={args.eval_seeds}...")
        outcomes = evaluate_policy(
            policy_out,
            scenarios=[args.scenario],
            seeds=args.eval_seeds,
            end_time=args.eval_end,
            decision_interval_s=args.decision_interval,
        )
        summary = summarize_rl_evaluation(outcomes)
        metrics = summary[args.scenario]["metrics"]
        print(
            f"Eval summary (n={summary[args.scenario]['n']}): "
            f"avgWait={metrics['avg_waiting_time'][0]:.2f}+-{metrics['avg_waiting_time'][1]:.2f}s  "
            f"avgQ={metrics['avg_queue_length'][0]:.2f}+-{metrics['avg_queue_length'][1]:.2f}  "
            f"reward={metrics['total_reward'][0]:.1f}"
        )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
