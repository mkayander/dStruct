"use client";

import { useId } from "react";
import React from "react";

import styles from "./CircularPercentage.module.scss";

const SIZE = 44;
const VIEW_BOX = `${SIZE / 2} ${SIZE / 2} ${SIZE} ${SIZE}`;

interface CircularPercentageProps extends React.PropsWithChildren {
  value?: number;
  size?: number;
  radius?: number;
  thickness?: number;

  bgColor?: string;
}

export const CircularPercentage: React.FC<CircularPercentageProps> = ({
  size = 128,
  thickness = 4.6,
  value = 0,
  bgColor,
  children,
}) => {
  const gradient = useId();

  const radius = (SIZE - thickness) / 2;

  const circumference = 2 * Math.PI * radius;
  const strokeDasharray = circumference.toFixed(3);
  const strokeDashoffset = `${(((100 - value) / 100) * circumference).toFixed(
    3,
  )}px`;

  const sizePx = `${size}px`;

  return (
    <div
      className={styles.root}
      role="meter"
      aria-label="Total Questions Solved"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      style={{
        height: sizePx,
        width: sizePx,
      }}
    >
      <svg viewBox={VIEW_BOX}>
        <defs>
          <linearGradient id={gradient} x1="100%" y1="-30%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="var(--ds-depth-near)" />
            <stop offset="100%" stopColor="var(--ds-action)" />
          </linearGradient>
        </defs>
        <circle
          className={styles.bgCircle}
          cx={SIZE}
          cy={SIZE}
          r={radius}
          stroke={bgColor || "var(--ds-outline)"}
          strokeWidth={thickness}
          fill="none"
          style={{
            opacity: 0.4,
          }}
        />
        <circle
          className={styles.mainCircle}
          cx={SIZE}
          cy={SIZE}
          r={radius}
          stroke={`url(#${gradient})`}
          strokeWidth={thickness}
          fill="none"
          style={{
            strokeDasharray,
            strokeDashoffset,
          }}
        />
      </svg>
      <div className={styles.content}>
        {children ? children : `${value?.toFixed(2)}%`}
      </div>
    </div>
  );
};
