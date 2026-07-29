from django.db import models


class SystemSnapshot(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    active_vehicles = models.PositiveIntegerField(default=0)
    average_speed_kph = models.FloatField(default=0)
    average_travel_time_minutes = models.FloatField(default=0)
    congestion_score = models.FloatField(default=0)
    road_utilization_percent = models.FloatField(default=0)
    carbon_emissions_kg = models.FloatField(default=0)
    optimization_mode = models.CharField(max_length=32, default='hybrid')
    system_status = models.CharField(max_length=32, default='running')

    class Meta:
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'Snapshot {self.created_at:%Y-%m-%d %H:%M:%S}'
