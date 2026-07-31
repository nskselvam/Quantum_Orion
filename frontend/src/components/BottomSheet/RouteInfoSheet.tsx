import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { RouteResponse } from '../../types/navigation';
import { formatDistanceKm, formatMinutes } from '../../utils/traffic';

type Props = {
  routes: RouteResponse[];
  selectedIndex: number;
};

export default function RouteInfoSheet({ routes, selectedIndex }: Props) {
  const selectedRoute = routes[selectedIndex];

  return (
    <View style={styles.sheet}>
      <Text style={styles.title}>Live Routing</Text>
      <View style={styles.row}>
        <Text style={styles.label}>Primary</Text>
        <Text style={styles.value}>{routes[0] ? `${formatDistanceKm(routes[0].summary.distanceMeters / 1000)} • ${formatMinutes(routes[0].summary.durationSeconds / 60)}` : 'Waiting'}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Selected</Text>
        <Text style={styles.value}>{selectedRoute ? selectedRoute.label ?? `Route ${selectedIndex + 1}` : 'Waiting'}</Text>
      </View>
      <Text style={styles.footer}>OSRM candidate routes and backend optimized routes are both ready to swap in.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  value: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    color: '#CBD5E1',
    fontSize: 10,
    lineHeight: 14,
    marginTop: 8,
  },
});
