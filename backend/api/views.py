from django.conf import settings
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SystemSnapshot
from .serializers import SystemSnapshotSerializer
from .services import (
    build_backend_routes_payload,
    build_backend_simulation_snapshot,
    build_comparison_payload,
    get_backend_statistics_payload,
    get_dependency_status,
    get_latest_road_snapshots,
    get_latest_route_request_payload,
    get_latest_traffic_snapshot,
    get_latest_vehicle_snapshots,
    run_quantum_route_payload,
)


class ApiRootView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        return Response({
            'service': 'api',
            'status': 'ok',
            'endpoints': [
                '/api/health/',
                '/api/system/',
                '/api/quantum-route/',
                '/api/comparison/',
                '/routing/search/',
                '/routing/candidates/',
                '/routing/simulate/',
            ],
        })


class HealthView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        dependencies = get_dependency_status()
        dependency_ready = all(item['available'] for item in dependencies.values())

        return Response(
            {
                'service': 'api',
                'status': 'ok' if dependency_ready else 'degraded',
                'runtime': {
                    'debug': settings.DEBUG,
                    'allowed_hosts': settings.ALLOWED_HOSTS,
                    'cors_allow_all_origins': settings.CORS_ALLOW_ALL_ORIGINS,
                    'database_engine': settings.DATABASES['default']['ENGINE'],
                },
                'dependencies': dependencies,
            }
        )


class SystemSnapshotView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        snapshot = SystemSnapshot.objects.order_by('-created_at').first()
        if not snapshot:
            return Response({
                'service': 'api',
                'snapshot': None,
                'message': 'No snapshot available yet.',
            })

        return Response({
            'service': 'api',
            'snapshot': SystemSnapshotSerializer(snapshot).data,
        })


class QuantumRouteView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        try:
            payload = run_quantum_route_payload(request.data)
        except ValueError as exc:
            return Response({'service': 'api', 'status': 'error', 'message': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except FileNotFoundError as exc:
            return Response(
                {
                    'service': 'api',
                    'status': 'degraded',
                    'message': str(exc),
                    'dependencies': get_dependency_status(),
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(payload, status=status.HTTP_201_CREATED)


class ComparisonView(APIView):
    """Run classical vs hybrid vs quantum comparison for 20 vehicles."""
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        try:
            payload = build_comparison_payload(request.data)
        except ValueError as exc:
            return Response({'service': 'api', 'status': 'error', 'message': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(payload, status=status.HTTP_200_OK)


class SearchLocationView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        query = str(request.data.get('query', '')).strip()
        return Response({'service': 'routing', 'action': 'search', 'provider': 'nominatim', 'status': 'ready', 'query': query, 'results': []})


class BackendRoutesView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        return Response(build_backend_routes_payload(request.data), status=status.HTTP_200_OK)


class BackendSimulationStartView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        return Response(build_backend_simulation_snapshot(request.data), status=status.HTTP_200_OK)


class BackendSimulationStopView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, _request):
        return Response({'service': 'routing', 'status': 'stopped'})


class BackendVehiclesView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        return Response(get_latest_vehicle_snapshots())


class BackendRoadsView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        return Response(get_latest_road_snapshots())


class BackendTrafficView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        snapshot = get_latest_traffic_snapshot()
        return Response(snapshot or {'status': 'empty'})


class BackendStatisticsView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        return Response(get_backend_statistics_payload())


class ClassicalRouteView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, request):
        return Response(build_comparison_payload(request.query_params or request.data))


class QuantumRouteAliasView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        return Response(get_latest_route_request_payload())
