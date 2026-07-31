import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { OptimizationMode } from '../../types/simulation';

type Props = {
  mode: OptimizationMode;
  backendLabel: string;
};

export default function QuantumModeBanner({ mode, backendLabel }: Props) {
  return (
    <View style={styles.banner}>
      <Text style={styles.title}>Quantum Orion</Text>
      <Text style={styles.subtitle}>{mode.toUpperCase()} / {backendLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: 'rgba(8, 15, 34, 0.8)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
  },
  subtitle: {
    color: '#C7D2FE',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
});
