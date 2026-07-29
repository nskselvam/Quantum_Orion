from rest_framework.response import Response
from rest_framework.views import APIView

from .models import RouteCandidate, RouteRequest
from .serializers import RouteCandidateSerializer, RouteRequestSerializer
from .services import build_route_summary


class SearchLocationView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        return Response({
            'service': 'routing',
            'action': 'search',
            'provider': 'nominatim',
            'status': 'ready',
        })


class CandidateRoutesView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        latest_request = RouteRequest.objects.order_by('-created_at').first()
        if not latest_request:
            return Response({
                'service': 'routing',
                'status': 'empty',
                'candidates': [],
            })

        candidates = latest_request.candidates.all()
        return Response({
            'service': 'routing',
            'request': RouteRequestSerializer(latest_request).data,
            'candidates': RouteCandidateSerializer(candidates, many=True).data,
            'summary': build_route_summary(latest_request),
        })


class SimulateTrafficView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        return Response({
            'service': 'routing',
            'status': 'accepted',
            'payload': request.data,
            'message': 'Traffic simulation will be processed by the engine layer.',
        })
