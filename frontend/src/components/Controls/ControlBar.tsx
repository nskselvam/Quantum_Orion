import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { OptimizationMode } from '../../types/simulation';

type ControlBarProps = {
  mode: OptimizationMode;
  onModeChange: (mode: OptimizationMode) => void;
  onStartSimulation: () => void;
  onStopSimulation: () => void;
  onCompare: () => void;
  onLocate: () => void;
  onCenterCurrentRoute: () => void;
};

function ModeButton({ active, title, onPress }: { active: boolean; title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.modeButton, active && styles.modeButtonActive]}>
      <Text style={styles.modeText}>{title}</Text>
    </Pressable>
  );
}

export default function ControlBar({ mode, onModeChange, onStartSimulation, onStopSimulation, onCompare, onLocate, onCenterCurrentRoute }: ControlBarProps) {
  return (
    <View style={styles.container} pointerEvents="box-none">
      <View style={styles.toolbar}>
        <Pressable style={styles.primaryAction} onPress={onStartSimulation}>
          <Text style={styles.primaryText}>Start Simulation</Text>
        </Pressable>
        <Pressable style={styles.secondaryAction} onPress={onStopSimulation}>
          <Text style={styles.secondaryText}>Stop</Text>
        </Pressable>
        <Pressable style={styles.secondaryAction} onPress={onCompare}>
          <Text style={styles.secondaryText}>Compare</Text>
        </Pressable>
        <Pressable style={styles.secondaryAction} onPress={onLocate}>
          <Text style={styles.secondaryText}>Locate</Text>
        </Pressable>
        <Pressable style={styles.secondaryAction} onPress={onCenterCurrentRoute}>
          <Text style={styles.secondaryText}>Center</Text>
        </Pressable>
      </View>

      <View style={styles.selector}>
        <ModeButton active={mode === 'classical'} title="Classical" onPress={() => onModeChange('classical')} />
        <ModeButton active={mode === 'hybrid'} title="Hybrid" onPress={() => onModeChange('hybrid')} />
        <ModeButton active={mode === 'quantum'} title="Quantum" onPress={() => onModeChange('quantum')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  toolbar: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  primaryAction: {
    backgroundColor: '#0F62FE',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryAction: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  secondaryText: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '700',
  },
  selector: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderRadius: 22,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modeButton: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  modeButtonActive: {
    backgroundColor: '#1D4ED8',
  },
  modeText: {
    color: '#F9FAFB',
    fontSize: 12,
    fontWeight: '800',
  },
});
