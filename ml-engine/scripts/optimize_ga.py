"""Run the GA optimizer for one scenario and save the best plan + fitness history.

Example (from the project root)::

    python ml-engine/scripts/optimize_ga.py --scenario rush_hour --seed 42
"""

from __future__ import annotations

import argparse
import logging
from pathlib import Path

from traffic_ml.config import (
    ARTIFACTS_DIR,
    DEFAULT_SEED,
    EVAL_SCENARIO_FILES,
    GA_GENERATIONS,
    GA_POPULATION_SIZE,
    GA_TRAINING_END_TIME_S,
    RESULTS_DIR,
    SCENARIO_CONFIGS,
    TRAIN_SEEDS,
)
from traffic_ml.genetic_algorithm.crossover import DEFAULT_CROSSOVER_RATE
from traffic_ml.genetic_algorithm.mutation import (
    DEFAULT_MUTATION_RATE,
    DEFAULT_MUTATION_SIGMA,
)
from traffic_ml.genetic_algorithm.optimizer import run_ga
from traffic_ml.genetic_algorithm.population import DEFAULT_ELITISM_COUNT
from traffic_ml.genetic_algorithm.selection import DEFAULT_TOURNAMENT_K
from traffic_ml.utils.file_utils import ensure_parent_dir, write_json
from traffic_ml.utils.logging_config import configure_logging

GA_PLANS_DIR = ARTIFACTS_DIR / "ga_best_plans"
SUPPORTED_SCENARIOS = tuple(list(SCENARIO_CONFIGS) + list(EVAL_SCENARIO_FILES))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--scenario", required=True, choices=SUPPORTED_SCENARIOS)
    parser.add_argument("--population", type=int, default=GA_POPULATION_SIZE)
    parser.add_argument("--generations", type=int, default=GA_GENERATIONS)
    parser.add_argument("--end", type=float, default=GA_TRAINING_END_TIME_S)
    parser.add_argument("--seeds", nargs="+", type=int, default=list(TRAIN_SEEDS))
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED,
                        help="random seed for GA initialization and operators")
    parser.add_argument("--crossover-rate", type=float, default=DEFAULT_CROSSOVER_RATE)
    parser.add_argument("--mutation-rate", type=float, default=DEFAULT_MUTATION_RATE)
    parser.add_argument("--mutation-sigma", type=float, default=DEFAULT_MUTATION_SIGMA)
    parser.add_argument("--elitism", type=int, default=DEFAULT_ELITISM_COUNT)
    parser.add_argument("--tournament-k", type=int, default=DEFAULT_TOURNAMENT_K)
    parser.add_argument("--out", type=Path, default=None)
    parser.add_argument(
        "--history-out",
        type=Path,
        default=None,
        help="optional path to export structured JSON optimization history",
    )
    args = parser.parse_args(argv)
    configure_logging(level=logging.WARNING)

    def progress(generation: int, best: float, mean: float) -> None:
        print(f"gen {generation:3d}  best={best:9.2f}  mean={mean:9.2f}")

    result = run_ga(
        scenario_name=args.scenario,
        population_size=args.population,
        generations=args.generations,
        seeds=tuple(args.seeds),
        end_time=args.end,
        progress=progress,
        seed=args.seed,
        crossover_rate=args.crossover_rate,
        mutation_rate=args.mutation_rate,
        mutation_sigma=args.mutation_sigma,
        elitism_count=args.elitism,
        tournament_k=args.tournament_k,
    )

    out = args.out or GA_PLANS_DIR / f"ga_{args.scenario}.json"
    plan = {
        "scenario": result.scenario_name,
        "g_ns": result.best_chromosome.g_ns,
        "g_ew": result.best_chromosome.g_ew,
        "fitness": result.best_fitness,
        "population_size": result.population_size,
        "generations": result.generations,
        "seeds": list(result.seeds),
        "end_time": result.end_time,
        "seed": result.seed,
        "crossover_rate": result.crossover_rate,
        "mutation_rate": result.mutation_rate,
        "mutation_sigma": result.mutation_sigma,
        "elitism_count": result.elitism_count,
        "tournament_k": result.tournament_k,
    }
    write_json(out, plan, overwrite=True)

    history_path = ensure_parent_dir(RESULTS_DIR / f"ga_fitness_history_{args.scenario}.csv")
    with history_path.open("w", encoding="utf-8") as fh:
        fh.write("generation,best_fitness,mean_fitness\n")
        for gen, best, mean in result.fitness_history:
            fh.write(f"{gen},{best:.4f},{mean:.4f}\n")

    print(f"\nBest plan: g_ns={plan['g_ns']} g_ew={plan['g_ew']} fitness={plan['fitness']:.2f}")
    print(f"Saved plan to {out}")
    print(f"Saved fitness history to {history_path}")

    if args.history_out is not None:
        history_payload = {
            "scenario": result.scenario_name,
            "seed": result.seed,
            "population_size": result.population_size,
            "generations": result.generations,
            "seeds": list(result.seeds),
            "end_time": result.end_time,
            "best_plan": {
                "g_ns": result.best_chromosome.g_ns,
                "g_ew": result.best_chromosome.g_ew,
                "fitness": result.best_fitness,
            },
            "plan_path": str(out),
            "history_csv_path": str(history_path),
            "history": [
                {
                    "generation": gen,
                    "best_fitness": round(best, 6),
                    "mean_fitness": round(mean, 6),
                }
                for gen, best, mean in result.fitness_history
            ],
        }
        hist_json = write_json(args.history_out, history_payload, overwrite=True)
        print(f"Saved JSON history to {hist_json}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())