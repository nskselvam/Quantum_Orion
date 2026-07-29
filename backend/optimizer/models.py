from django.db import models


class OptimizationJob(models.Model):
    MODE_CHOICES = [
        ('classical', 'Classical'),
        ('quantum', 'Quantum'),
        ('hybrid', 'Hybrid'),
    ]

    status = models.CharField(max_length=32, default='queued')
    mode = models.CharField(max_length=16, choices=MODE_CHOICES, default='hybrid')
    source_label = models.CharField(max_length=255)
    destination_label = models.CharField(max_length=255)
    input_payload = models.JSONField(default=dict)
    result_payload = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'{self.mode}:{self.status}'
