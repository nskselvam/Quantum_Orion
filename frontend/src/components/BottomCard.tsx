import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PlaceResult, RouteProfile, RouteSummary } from '../types/navigation';

type BottomCardProps = {
  origin: PlaceResult | null;
  destination: PlaceResult | null;
  summary: RouteSummary | null;
  routeCount?: number;
  selectedRouteIndex?: number;
  selectedProfile?: RouteProfile;
};

function formatDistance(meters: number) {
  return `${(meters / 1000).toFixed(2)} km`;
}

function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return `${hours}h ${rem}m`;
}

export default function BottomCard({
  origin,
  destination,
  summary,
  routeCount,
  selectedRouteIndex,
  selectedProfile,
}: BottomCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Quantum Orion Navigator</Text>
      <Text style={styles.subtitle}>
        {origin?.displayName ? `From: ${origin.displayName}` : 'From: Pick a start point'}
      </Text>
      <Text style={styles.subtitle}>
        {destination?.displayName
          ? `To: ${destination.displayName}`
          : 'To: Pick a destination'}
      </Text>

      <View style={styles.row}>
        {routeCount && routeCount > 1 ? (
          <Text style={styles.pill}>
            Route {selectedRouteIndex ? selectedRouteIndex + 1 : 1} of {routeCount}
          </Text>
        ) : null}
        {selectedProfile ? <Text style={styles.pill}>{selectedProfile.toUpperCase()}</Text> : null}
        {summary ? (
          <>
            <Text style={styles.pill}>{formatDistance(summary.distanceMeters)}</Text>
            <Text style={styles.pill}>{formatDuration(summary.durationSeconds)}</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 16,
    backgroundColor: 'rgba(10, 16, 35, 0.92)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1f2b51',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  subtitle: {
    color: '#C7D5FA',
    fontSize: 12,
    marginBottom: 2,
  },
  row: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    backgroundColor: '#172852',
    color: '#D5E5FF',
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
