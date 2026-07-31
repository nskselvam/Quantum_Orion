import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { RoadStat } from '../types/simulation';
import { getRoadColor } from '../utils/traffic';

type HeatmapOverlayProps = {
  roads: RoadStat[];
};

export default function HeatmapOverlay({ roads }: HeatmapOverlayProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Traffic Heatmap</Text>
      <View style={styles.legendRow}>
        <Legend color="#22C55E" label="Free" />
        <Legend color="#EAB308" label="Moderate" />
        <Legend color="#F97316" label="Heavy" />
        <Legend color="#EF4444" label="Congested" />
      </View>
      <Text style={styles.subtitle}>{roads.length} roads updating live</Text>
      <View style={styles.roadPreviewRow}>
        {roads.slice(0, 6).map((road) => (
          <View key={road.roadId} style={[styles.roadPreview, { backgroundColor: getRoadColor(road.congestionLevel) }]} />
        ))}
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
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
  subtitle: {
    color: '#AFC1EA',
    fontSize: 11,
    marginTop: 8,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  legendLabel: {
    color: '#EAF1FF',
    fontSize: 11,
  },
  roadPreviewRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 6,
  },
  roadPreview: {
    flex: 1,
    height: 8,
    borderRadius: 999,
  },
});
