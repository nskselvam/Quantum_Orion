from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path

from api.services import get_dependency_status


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
    # path('optimizer/', include('optimizer.urls')),  # Disabled
]
