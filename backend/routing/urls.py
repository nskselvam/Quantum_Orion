from django.urls import path

from .views import CandidateRoutesView, SearchLocationView, SimulateTrafficView

urlpatterns = [
    path('search/', SearchLocationView.as_view(), name='routing-search'),
    path('candidates/', CandidateRoutesView.as_view(), name='routing-candidates'),
    path('simulate/', SimulateTrafficView.as_view(), name='routing-simulate'),
]
