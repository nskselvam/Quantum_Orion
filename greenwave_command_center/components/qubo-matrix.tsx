'use client';

import { motion } from 'framer-motion';

export function QuboMatrix({ size = 18, density = 0.62 }: { size?: number; density?: number }) {
  const cells = Array.from({ length: size * size }, (_, i) => {
    const row = Math.floor(i / size);
    const col = i % size;
    const intensity = Math.max(0.08, Math.min(1, Math.sin((row + 1) * 0.8 + col * 0.55) * 0.25 + density));
    return { id: `${row}-${col}`, intensity };
  });

  return (
    <div className="grid gap-1 rounded-xl bg-[#07162d] p-3" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
      {cells.map((cell, index) => (
        <motion.div
          key={cell.id}
          initial={{ opacity: 0.55 }}
          animate={{ opacity: 0.8 + cell.intensity * 0.2 }}
          transition={{ duration: 0.4, delay: (index % size) * 0.02 }}
          className="h-2 rounded-[2px]"
          style={{
            backgroundColor: `rgba(77, 163, 255, ${cell.intensity})`,
            boxShadow: `0 0 ${Math.round(cell.intensity * 8)}px rgba(77, 163, 255, ${cell.intensity * 0.7})`
          }}
        />
      ))}
    </div>
  );
}
