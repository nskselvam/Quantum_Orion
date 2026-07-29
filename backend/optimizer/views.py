from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import status

from .models import OptimizationJob
from .serializers import OptimizationJobSerializer
from .services import solve_classical_route_allocation


class SolveRouteView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        mode = request.data.get('mode', 'classical')
        source_label = request.data.get('source_label', 'Source')
        destination_label = request.data.get('destination_label', 'Destination')

        job = OptimizationJob.objects.create(
            status='running',
            mode=mode,
            source_label=source_label,
            destination_label=destination_label,
            input_payload=request.data,
            result_payload={},
        )

        try:
            result = solve_classical_route_allocation(request.data)
            job.status = 'completed' if result.get('status') == 'ok' else 'failed'
            job.result_payload = result
            job.save(update_fields=['status', 'result_payload', 'updated_at'])
        except Exception as exc:
            job.status = 'failed'
            job.result_payload = {
                'status': 'error',
                'message': str(exc),
            }
            job.save(update_fields=['status', 'result_payload', 'updated_at'])
            return Response(
                {
                    'service': 'optimizer',
                    'status': 'error',
                    'job': OptimizationJobSerializer(job).data,
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response({
            'service': 'optimizer',
            'status': job.status,
            'job': OptimizationJobSerializer(job).data,
        })


class LatestOptimizationView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, _request):
        job = OptimizationJob.objects.order_by('-created_at').first()
        if not job:
            return Response({'service': 'optimizer', 'status': 'empty'})

        return Response({
            'service': 'optimizer',
            'job': OptimizationJobSerializer(job).data,
        })
