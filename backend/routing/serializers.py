from rest_framework import serializers

from .models import RouteCandidate, RouteRequest, RoadSnapshot, VehicleSnapshot


class RouteCandidateSerializer(serializers.ModelSerializer):
    class Meta:
        model = RouteCandidate
        fields = '__all__'


class RouteRequestSerializer(serializers.ModelSerializer):
    candidates = RouteCandidateSerializer(many=True, read_only=True)

    class Meta:
        model = RouteRequest
        fields = '__all__'


class RoadSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoadSnapshot
        fields = '__all__'


class VehicleSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleSnapshot
        fields = '__all__'
