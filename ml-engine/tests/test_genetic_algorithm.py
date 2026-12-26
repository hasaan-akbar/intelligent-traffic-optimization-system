"""Step 4 tests: GA chromosome, constraints, fitness, operators, population.

Unit tests need no SUMO. The two integration tests evaluate chromosomes
through real SUMO and are skipped automatically when SUMO/traci are
unavailable (same pattern as test_baseline.py / test_benchmark.py).
"""

from __future__ import annotations

import random

import pytest

from traffic_ml.config import MAX_GREEN_S, MIN_GREEN_S, resolve_sumo_binary
from traffic_ml.genetic_algorithm.chromosome import Chromosome, random_chromosome
from traffic_ml.genetic_algorithm.constraints import clamp_gene, is_valid, repair
from traffic_ml.genetic_algorithm.crossover import crossover
from traffic_ml.genetic_algorithm.evaluation import (
    cache_size,
    clear_cache,
    evaluate_chromosome,
)
from traffic_ml.genetic_algorithm.fitness_function import fitness
from traffic_ml.genetic_algorithm.mutation import mutate
from traffic_ml.genetic_algorithm.population import Population
from traffic_ml.genetic_algorithm.selection import tournament_select


def _sumo_available() -> bool:
    try:
        import traci  # noqa: F401

        resolve_sumo_binary()
        return True
    except Exception:
        return False


requires_sumo = pytest.mark.skipif(not _sumo_available(), reason="SUMO/traci not available")


# --------------------------------------------------------------------------- #
# Chromosome & constraints (no SUMO)
# --------------------------------------------------------------------------- #
def test_random_chromosome_within_bounds():
    rng = random.Random(0)
    for _ in range(200):
        c = random_chromosome(rng)
        assert MIN_GREEN_S <= c.g_ns <= MAX_GREEN_S
        assert MIN_GREEN_S <= c.g_ew <= MAX_GREEN_S
        assert c.fitness is None


def test_chromosome_copy_is_independent_and_drops_fitness():
    c = Chromosome(g_ns=20, g_ew=30, fitness=-12.3)
    copy = c.copy()
    assert copy.genes() == (20, 30)
    assert copy.fitness is None
    copy.g_ns = 99
    assert c.g_ns == 20


@pytest.mark.parametrize(
    "value, expected",
    [(MIN_GREEN_S - 5, MIN_GREEN_S), (MAX_GREEN_S + 5, MAX_GREEN_S), (30, 30)],
)
def test_clamp_gene(value, expected):
    assert clamp_gene(value) == expected


def test_repair_clamps_out_of_bounds_chromosome():
    c = Chromosome(g_ns=MIN_GREEN_S - 20, g_ew=MAX_GREEN_S + 20)
    repaired = repair(c)
    assert repaired is c
    assert is_valid(c)
    assert c.g_ns == MIN_GREEN_S
    assert c.g_ew == MAX_GREEN_S


def test_is_valid():
    assert is_valid(Chromosome(g_ns=MIN_GREEN_S, g_ew=MAX_GREEN_S))
    assert not is_valid(Chromosome(g_ns=MIN_GREEN_S - 1, g_ew=30))


# --------------------------------------------------------------------------- #
# Fitness formula (no SUMO)
# --------------------------------------------------------------------------- #
def test_fitness_prefers_lower_wait_and_queue():
    better = fitness(avg_wait=20.0, avg_queue=5.0)
    worse = fitness(avg_wait=40.0, avg_queue=10.0)
    assert better > worse  # less wait/queue -> higher (less negative) fitness


def test_fitness_is_deterministic_and_matches_formula():
    from traffic_ml.config import GA_ALPHA_WAIT, GA_BETA_QUEUE

    f = fitness(avg_wait=30.0, avg_queue=8.0)
    assert f == pytest.approx(-(GA_ALPHA_WAIT * 30.0 + GA_BETA_QUEUE * 8.0))


# --------------------------------------------------------------------------- #
# Crossover & mutation (no SUMO)
# --------------------------------------------------------------------------- #
def test_crossover_children_genes_come_from_parents():
    rng = random.Random(1)
    parent_a = Chromosome(g_ns=10, g_ew=60)
    parent_b = Chromosome(g_ns=60, g_ew=10)
    for _ in range(50):
        child_a, child_b = crossover(parent_a, parent_b, rng, crossover_rate=1.0)
        assert child_a.g_ns in (10, 60)
        assert child_a.g_ew in (10, 60)
        assert child_b.g_ns in (10, 60)
        assert child_b.g_ew in (10, 60)


def test_crossover_rate_zero_returns_unchanged_copies():
    rng = random.Random(2)
    parent_a = Chromosome(g_ns=15, g_ew=25)
    parent_b = Chromosome(g_ns=45, g_ew=55)
    child_a, child_b = crossover(parent_a, parent_b, rng, crossover_rate=0.0)
    assert child_a.genes() == parent_a.genes()
    assert child_b.genes() == parent_b.genes()


def test_mutation_keeps_genes_in_bounds_and_clears_fitness():
    rng = random.Random(3)
    for _ in range(100):
        c = Chromosome(g_ns=MIN_GREEN_S, g_ew=MAX_GREEN_S, fitness=-5.0)
        mutate(c, rng, mutation_rate=1.0, sigma=20.0)
        assert is_valid(c)
        assert c.fitness is None


def test_mutation_rate_zero_never_changes_genes():
    rng = random.Random(4)
    c = Chromosome(g_ns=30, g_ew=40)
    mutate(c, rng, mutation_rate=0.0)
    assert c.genes() == (30, 40)


# --------------------------------------------------------------------------- #
# Selection (no SUMO)
# --------------------------------------------------------------------------- #
def test_tournament_select_favours_fitter_chromosomes():
    rng = random.Random(5)
    population = [
        Chromosome(g_ns=10, g_ew=10, fitness=-100.0),
        Chromosome(g_ns=20, g_ew=20, fitness=-50.0),
        Chromosome(g_ns=30, g_ew=30, fitness=-10.0),  # fittest
    ]
    wins = sum(
        1 for _ in range(300) if tournament_select(population, rng, k=3).genes() == (30, 30)
    )
    # With k == population size every tournament includes the fittest chromosome.
    assert wins == 300


def test_tournament_select_rejects_empty_population():
    with pytest.raises(ValueError):
        tournament_select([], random.Random(0))


# --------------------------------------------------------------------------- #
# Integration: real SUMO fitness evaluation
# --------------------------------------------------------------------------- #
@requires_sumo
def test_evaluate_chromosome_returns_sensible_metrics_and_caches():
    clear_cache()
    chromosome = Chromosome(g_ns=42, g_ew=42)
    before = cache_size()
    result = evaluate_chromosome(chromosome, "low", seeds=(1,), end_time=300)
    assert cache_size() == before + 1
    assert result.avg_waiting_time >= 0
    assert result.avg_queue_length >= 0
    assert chromosome.fitness == pytest.approx(result.fitness)

    # Second call with identical genes/scenario must hit the cache (no new entry).
    chromosome2 = Chromosome(g_ns=42, g_ew=42)
    evaluate_chromosome(chromosome2, "low", seeds=(1,), end_time=300)
    assert cache_size() == before + 1


@requires_sumo
def test_population_next_generation_improves_or_holds_best_fitness():
    rng = random.Random(7)
    pop = Population.initialize(size=3, scenario_name="low", rng=rng, elitism_count=1)
    pop.evaluate_all(seeds=(1,), end_time=300)
    best_gen0 = pop.best().fitness
    next_pop = pop.next_generation(seeds=(1,), end_time=300)
    next_pop.evaluate_all(seeds=(1,), end_time=300)
    best_gen1 = next_pop.best().fitness
    assert best_gen1 >= best_gen0  # elitism guarantees the best never regresses


# --------------------------------------------------------------------------- #
# Step 5: GAController, make_factory("ga"), full optimizer loop
# --------------------------------------------------------------------------- #
def test_ga_controller_describe_includes_ga_metadata():
    from traffic_ml.config import SumoRunConfig
    from traffic_ml.controllers.base_controller import SumoSession
    from traffic_ml.controllers.ga_controller import GAController

    session = SumoSession(SumoRunConfig())
    controller = GAController(
        session, green_ns=30, green_ew=50, population_size=12, generations=10, fitness=-123.4
    )
    d = controller.describe()
    assert d["green_ns"] == 30 and d["green_ew"] == 50
    assert d["source"] == "ga_optimizer"
    assert d["population_size"] == 12
    assert d["generations"] == 10
    assert d["fitness"] == pytest.approx(-123.4)


def test_make_factory_builds_ga_controller():
    from traffic_ml.config import SumoRunConfig
    from traffic_ml.controllers.base_controller import SumoSession
    from traffic_ml.controllers.ga_controller import GAController
    from traffic_ml.evaluation.benchmark import make_factory

    factory = make_factory("ga", green_ns=25, green_ew=45)
    session = SumoSession(SumoRunConfig())
    controller = factory(session)
    assert isinstance(controller, GAController)
    assert controller.green_ns == 25 and controller.green_ew == 45


@requires_sumo
def test_run_ga_produces_nondecreasing_best_fitness_history():
    from traffic_ml.genetic_algorithm.optimizer import run_ga

    rng = random.Random(11)
    result = run_ga(
        scenario_name="low", population_size=4, generations=3, seeds=(1,), end_time=300, rng=rng
    )
    assert len(result.fitness_history) == 4  # generations 0..3
    bests = [b for _, b, _ in result.fitness_history]
    assert all(b2 >= b1 - 1e-9 for b1, b2 in zip(bests, bests[1:]))  # elitism: never regresses
    assert result.best_chromosome.fitness == pytest.approx(result.best_fitness)