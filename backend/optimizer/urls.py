from django.urls import path

from .views import LatestOptimizationView, SolveRouteView

urlpatterns = [
    path('solve/', SolveRouteView.as_view(), name='optimizer-solve'),
    path('latest/', LatestOptimizationView.as_view(), name='optimizer-latest'),
]
