from rest_framework import serializers

from .models import SystemSnapshot


class SystemSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemSnapshot
        fields = '__all__'
