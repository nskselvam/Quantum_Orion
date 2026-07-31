import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { TrafficDashboardData } from '../types/simulation';

type TrafficDashboardProps = {
  data: TrafficDashboardData;
};

export default function TrafficDashboard({ data }: TrafficDashboardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Real-Time Dashboard</Text>
      <View style={styles.grid}>
        <Stat label="Active Vehicles" value={String(data.activeVehicles)} />
        <Stat label="Avg Speed" value={`${data.averageSpeedKph.toFixed(1)} km/h`} />
        <Stat label="Avg Travel" value={`${data.averageTravelTimeMinutes.toFixed(0)} min`} />
        <Stat label="Congestion" value={data.totalCongestion.toFixed(2)} />
        <Stat label="Utilization" value={`${data.roadUtilizationPercent.toFixed(0)}%`} />
        <Stat label="Carbon" value={`${data.carbonEmissionsKg.toFixed(1)} kg`} />
        <Stat label="Mode" value={data.optimizationMode.toUpperCase()} />
        <Stat label="System" value={data.systemStatus.toUpperCase()} />
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  stat: {
    width: '47%',
    backgroundColor: '#111A33',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#243052',
  },
  statLabel: {
    color: '#AFC1EA',
    fontSize: 11,
    marginBottom: 4,
  },
  statValue: {
    color: '#EAF1FF',
    fontSize: 14,
    fontWeight: '700',
  },
});
