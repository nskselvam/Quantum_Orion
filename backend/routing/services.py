from .models import RouteCandidate, RouteRequest


def build_route_summary(route_request: RouteRequest) -> dict:
    candidates = route_request.candidates.all()
    best = candidates.first()

    return {
        'request_id': route_request.id,
        'candidate_count': candidates.count(),
        'best_candidate': {
            'provider': best.provider,
            'profile': best.profile,
            'distance_meters': best.distance_meters,
            'duration_seconds': best.duration_seconds,
            'congestion_score': best.congestion_score,
            'carbon_emissions_kg': best.carbon_emissions_kg,
        } if best else None,
    }
