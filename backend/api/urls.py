from django.urls import path

from .views import ApiRootView, HealthView, QuantumRouteView, SystemSnapshotView, ComparisonView

urlpatterns = [
    path('', ApiRootView.as_view(), name='api-root'),
    path('health/', HealthView.as_view(), name='api-health'),
    path('system/', SystemSnapshotView.as_view(), name='api-system'),
    path('quantum-route/', QuantumRouteView.as_view(), name='api-quantum-route'),
    path('comparison/', ComparisonView.as_view(), name='api-comparison'),
]
