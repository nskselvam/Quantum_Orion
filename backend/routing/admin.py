from django.contrib import admin

from .models import RouteCandidate, RouteRequest, RoadSnapshot, VehicleSnapshot

admin.site.register(RouteRequest)
admin.site.register(RouteCandidate)
admin.site.register(RoadSnapshot)
admin.site.register(VehicleSnapshot)
