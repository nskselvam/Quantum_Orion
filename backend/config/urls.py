from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request):
    return JsonResponse({'status': 'ok', 'service': 'Quantum Orion backend'})


urlpatterns = [
    path('admin/', admin.site.urls),
    path('health/', health_check),
    path('api/', include('api.urls')),
    path('routing/', include('routing.urls')),
    # path('optimizer/', include('optimizer.urls')),  # Disabled
]
