import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { OptimizationMetrics } from '../types/simulation';
import { formatDistanceKm, formatMinutes } from '../utils/traffic';

type OptimizationCompareCardProps = {
  classicalMetrics: OptimizationMetrics;
  quantumMetrics: OptimizationMetrics;
};

function MetricRow({ label, classical, quantum, formatter }: { label: string; classical: number; quantum: number; formatter: (value: number) => string; }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{formatter(classical)}</Text>
      <Text style={styles.valueQuantum}>{formatter(quantum)}</Text>
    </View>
  );
}

export default function OptimizationCompareCard({ classicalMetrics, quantumMetrics }: OptimizationCompareCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Classical vs Quantum</Text>
      <View style={styles.headerRow}>
        <Text style={styles.header}>Metric</Text>
        <Text style={styles.header}>Classical</Text>
        <Text style={styles.header}>Quantum</Text>
      </View>
      <MetricRow label="Travel Time" classical={classicalMetrics.travelTimeMinutes} quantum={quantumMetrics.travelTimeMinutes} formatter={formatMinutes} />
      <MetricRow label="Distance" classical={classicalMetrics.totalDistanceKm} quantum={quantumMetrics.totalDistanceKm} formatter={formatDistanceKm} />
      <MetricRow label="Congestion" classical={classicalMetrics.congestionScore} quantum={quantumMetrics.congestionScore} formatter={(value) => value.toFixed(2)} />
      <MetricRow label="Carbon" classical={classicalMetrics.carbonEmissionsKg} quantum={quantumMetrics.carbonEmissionsKg} formatter={(value) => `${value.toFixed(2)} kg`} />
      <MetricRow label="Utilization" classical={classicalMetrics.roadUtilizationPercent} quantum={quantumMetrics.roadUtilizationPercent} formatter={(value) => `${value.toFixed(0)}%`} />
      <MetricRow label="Violations" classical={classicalMetrics.capacityViolations} quantum={quantumMetrics.capacityViolations} formatter={(value) => `${value}`} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(10, 16, 35, 0.92)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1f2b51',
  },
  title: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  header: {
    flex: 1,
    color: '#AFC1EA',
    fontSize: 11,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#202A4A',
  },
  label: {
    flex: 1,
    color: '#EAF1FF',
    fontSize: 12,
  },
  value: {
    flex: 1,
    color: '#D5E5FF',
    fontSize: 12,
    textAlign: 'center',
  },
  valueQuantum: {
    flex: 1,
    color: '#9EEBCF',
    fontSize: 12,
    textAlign: 'right',
  },
});
