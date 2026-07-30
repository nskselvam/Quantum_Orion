from django.conf import settings
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SystemSnapshot
from .serializers import SystemSnapshotSerializer
from .services import build_comparison_payload, get_dependency_status, run_quantum_route_payload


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
