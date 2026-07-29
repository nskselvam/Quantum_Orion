from rest_framework import serializers

from .models import OptimizationJob


class OptimizationJobSerializer(serializers.ModelSerializer):
    class Meta:
        model = OptimizationJob
        fields = '__all__'
