from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path

from api.services import get_dependency_status
from api.views import (
    BackendRoadsView,
    BackendRoutesView,
    BackendSimulationStartView,
    BackendSimulationStopView,
    BackendStatisticsView,
    BackendTrafficView,
    BackendVehiclesView,
    ClassicalRouteView,
    QuantumRouteAliasView,
    SearchLocationView,
)


def health_check(_request):
    dependencies = get_dependency_status()
    dependency_ready = all(item['available'] for item in dependencies.values())

    return JsonResponse(
        {
            'status': 'ok' if dependency_ready else 'degraded',
            'service': 'Quantum Orion backend',
            'dependencies': dependencies,
        }
    )


urlpatterns = [
    path('admin/', admin.site.urls),
    path('health/', health_check),
    path('api/', include('api.urls')),
    path('routing/', include('routing.urls')),
    path('search/', SearchLocationView.as_view()),
    path('routes/', BackendRoutesView.as_view()),
    path('simulation/start/', BackendSimulationStartView.as_view()),
    path('simulation/stop/', BackendSimulationStopView.as_view()),
    path('vehicles/', BackendVehiclesView.as_view()),
    path('roads/', BackendRoadsView.as_view()),
    path('traffic/', BackendTrafficView.as_view()),
    path('statistics/', BackendStatisticsView.as_view()),
    path('classical/', ClassicalRouteView.as_view()),
    path('quantum/', QuantumRouteAliasView.as_view()),
    # path('optimizer/', include('optimizer.urls')),  # Disabled
]
