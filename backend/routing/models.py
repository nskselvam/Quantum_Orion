from django.db import models


class RouteRequest(models.Model):
    source_label = models.CharField(max_length=255)
    destination_label = models.CharField(max_length=255)
    source_latitude = models.FloatField()
    source_longitude = models.FloatField()
    destination_latitude = models.FloatField()
    destination_longitude = models.FloatField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'{self.source_label} -> {self.destination_label}'


class RouteCandidate(models.Model):
    route_request = models.ForeignKey(RouteRequest, related_name='candidates', on_delete=models.CASCADE)
    provider = models.CharField(max_length=64, default='osrm')
    profile = models.CharField(max_length=32, default='driving')
    distance_meters = models.FloatField(default=0)
    duration_seconds = models.FloatField(default=0)
    congestion_score = models.FloatField(default=0)
    carbon_emissions_kg = models.FloatField(default=0)
    route_json = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['duration_seconds', 'distance_meters']

    def __str__(self) -> str:
        return f'{self.provider}:{self.profile} {self.distance_meters:.0f}m'


class RoadSnapshot(models.Model):
    road_id = models.CharField(max_length=128)
    vehicle_count = models.PositiveIntegerField(default=0)
    capacity = models.PositiveIntegerField(default=0)
    congestion_level = models.FloatField(default=0)
    average_speed_kph = models.FloatField(default=0)
    estimated_travel_time_minutes = models.FloatField(default=0)
    carbon_emission_kg = models.FloatField(default=0)
    condition = models.CharField(max_length=32, default='free-flow')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['road_id', '-created_at']


class VehicleSnapshot(models.Model):
    vehicle_id = models.CharField(max_length=128)
    latitude = models.FloatField()
    longitude = models.FloatField()
    speed_kph = models.FloatField(default=0)
    heading = models.FloatField(default=0)
    route_progress = models.FloatField(default=0)
    destination_label = models.CharField(max_length=255, default='')
    traffic_status = models.CharField(max_length=32, default='moving')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['vehicle_id', '-created_at']
