import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import type { Vehicle } from '../types/simulation';

type VehicleLayerProps = {
  vehicles: Vehicle[];
};

export default function VehicleLayer({ vehicles }: VehicleLayerProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Live Vehicles</Text>
      <Text style={styles.subtitle}>{vehicles.length} moving agents in simulation</Text>
      <FlatList
        data={vehicles.slice(0, 8)}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.id}>{item.id}</Text>
            <Text style={styles.meta}>{item.speedKph.toFixed(0)} km/h</Text>
            <Text style={styles.meta}>{item.status.toUpperCase()}</Text>
          </View>
        )}
      />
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
    maxHeight: 240,
  },
  title: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
  subtitle: {
    color: '#AFC1EA',
    fontSize: 11,
    marginTop: 4,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#202A4A',
  },
  id: {
    flex: 1,
    color: '#EAF1FF',
    fontSize: 11,
  },
  meta: {
    flex: 1,
    color: '#D5E5FF',
    fontSize: 11,
    textAlign: 'right',
  },
});
