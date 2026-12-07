import React from 'react';
import { PieChart, Pie, Cell, Legend, Tooltip, Label } from 'recharts';

const PieChartLabel = ({ viewBox, label, value }) => {
  const { cx, cy } = viewBox;
  return (
    <>
      <text x={cx} y={cy - 5} className="recharts-text recharts-label" textAnchor="middle" dominantBaseline="central">
        <tspan alignmentBaseline="middle" fontSize="26" fill="#000">{label}</tspan>
      </text>
      <text x={cx} y={cy + 20} className="recharts-text recharts-label" textAnchor="middle" dominantBaseline="central">
        <tspan alignmentBaseline="middle" fontSize="16" fill="#999">{value}</tspan>
      </text>
    </>
  );
};

export default PieChartLabel;
