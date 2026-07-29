from django.core.management.base import BaseCommand

from api.models import SystemSnapshot
from optimizer.models import OptimizationJob
from routing.models import RouteCandidate, RouteRequest, RoadSnapshot, VehicleSnapshot


class Command(BaseCommand):
    help = 'Seed demo traffic, routing, and optimization data.'

    def handle(self, *args, **options):
        snapshot, _ = SystemSnapshot.objects.get_or_create(
            active_vehicles=100,
            average_speed_kph=33,
            average_travel_time_minutes=17,
            congestion_score=0.42,
            road_utilization_percent=68,
            carbon_emissions_kg=18.4,
            optimization_mode='hybrid',
            system_status='running',
        )

        route_request, _ = RouteRequest.objects.get_or_create(
            source_label='Source',
            destination_label='Destination',
            source_latitude=13.0827,
            source_longitude=80.2707,
            destination_latitude=13.0526,
            destination_longitude=80.0751,
        )

        RouteCandidate.objects.get_or_create(
            route_request=route_request,
            provider='osrm',
            profile='driving',
            distance_meters=14620,
            duration_seconds=1620,
            congestion_score=0.42,
            carbon_emissions_kg=1.8,
            route_json={'note': 'demo candidate'},
        )

        RoadSnapshot.objects.get_or_create(
            road_id='road-1',
            vehicle_count=8,
            capacity=18,
            congestion_level=0.32,
            average_speed_kph=28,
            estimated_travel_time_minutes=6,
            carbon_emission_kg=0.54,
            condition='moderate',
        )

        VehicleSnapshot.objects.get_or_create(
            vehicle_id='vehicle-1',
            latitude=13.0827,
            longitude=80.2707,
            speed_kph=31,
            heading=92,
            route_progress=0.18,
            destination_label='Destination',
            traffic_status='moving',
        )

        OptimizationJob.objects.get_or_create(
            status='completed',
            mode='hybrid',
            source_label='Source',
            destination_label='Destination',
            input_payload={'seeded': True},
            result_payload={'best_route': 'osrm-1'},
        )

        self.stdout.write(self.style.SUCCESS('Seed demo data created.'))
