import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { TrafficDashboardData } from '../../types/simulation';

type Props = {
  traffic: TrafficDashboardData;
};

export default function SimulationStatusPill({ traffic }: Props) {
  return (
    <View style={styles.pill}>
      <Text style={styles.label}>Traffic</Text>
      <Text style={styles.value}>{traffic.systemStatus.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  label: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  value: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});
