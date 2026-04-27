def calculate_priority(severity: int, people_affected: int, existing_help: int = 1, vulnerability_weight: float = 1.0) -> float:
    """
    Priority Formula:
    Priority = (Severity × People Affected × Time Factor × Vulnerability Weight) ÷ Existing Help
    
    For MVP, Time Factor is simplified.
    """
    # Prevent division by zero if no help is listed
    effective_help = max(1, existing_help)
    
    # Simple priority calculation
    # We can add a time factor based on how long the incident has been open later
    base = (severity * people_affected * vulnerability_weight) / effective_help

    # Normalize into a stable operational band so extreme/garbage AI values
    # don't break sorting or UI readability.
    normalized = min(100.0, max(1.0, base))
    return round(normalized, 2)
