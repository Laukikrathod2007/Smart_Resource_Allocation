import math


def calculate_priority(severity: int, people_affected: int, people_known: bool = True, existing_help: int = 0) -> float:
    """Priority on a 1-100 scale.

    priority = severity_part (0-60) + scale_part (0-40), divided by (1 + existing_help).
    - severity_part: severity 1-10 mapped linearly to 6-60.
    - scale_part: log10 of people affected, so 10 people = 10, 100 = 20, 1000 = 30, 10000+ = 40.
      If the count is unknown we use a neutral 10 rather than guessing.
    - existing_help: number of volunteers already working on it.
    The weights are a design choice, not learned. See DECISIONS.md.
    """
    sev = max(1, min(10, int(severity)))
    severity_part = sev * 6.0
    if people_known:
        scale_part = min(40.0, 10.0 * math.log10(max(1, int(people_affected))))
    else:
        scale_part = 10.0
    score = (severity_part + scale_part) / (1 + max(0, int(existing_help)))
    return round(max(1.0, min(100.0, score)), 2)
