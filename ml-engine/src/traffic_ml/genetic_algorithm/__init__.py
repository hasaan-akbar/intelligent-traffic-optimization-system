"""Genetic Algorithm traffic signal timing optimization package."""

from __future__ import annotations

from traffic_ml.genetic_algorithm.chromosome import Chromosome, random_chromosome
from traffic_ml.genetic_algorithm.constraints import clamp_gene, is_valid, repair
from traffic_ml.genetic_algorithm.crossover import DEFAULT_CROSSOVER_RATE, crossover
from traffic_ml.genetic_algorithm.evaluation import (
    EvaluationResult,
    cache_size,
    clear_cache,
    evaluate_chromosome,
)
from traffic_ml.genetic_algorithm.fitness_function import fitness
from traffic_ml.genetic_algorithm.mutation import (
    DEFAULT_MUTATION_RATE,
    DEFAULT_MUTATION_SIGMA,
    mutate,
)
from traffic_ml.genetic_algorithm.optimizer import GAResult, run_ga
from traffic_ml.genetic_algorithm.population import DEFAULT_ELITISM_COUNT, Population
from traffic_ml.genetic_algorithm.selection import DEFAULT_TOURNAMENT_K, tournament_select

__all__ = [
    "Chromosome",
    "DEFAULT_CROSSOVER_RATE",
    "DEFAULT_ELITISM_COUNT",
    "DEFAULT_MUTATION_RATE",
    "DEFAULT_MUTATION_SIGMA",
    "DEFAULT_TOURNAMENT_K",
    "EvaluationResult",
    "GAResult",
    "Population",
    "cache_size",
    "clamp_gene",
    "clear_cache",
    "crossover",
    "evaluate_chromosome",
    "fitness",
    "is_valid",
    "mutate",
    "random_chromosome",
    "repair",
    "run_ga",
    "tournament_select",
]
