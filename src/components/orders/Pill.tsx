
import React from 'react';
import { OrderStatus, ORDER_STATUS_STYLES } from '../../constants/orderConstants';

interface PillProps {
  id: OrderStatus;
}

export const Pill: React.FC<PillProps> = ({ id }) => {
  const statusStyle = ORDER_STATUS_STYLES[id] || ORDER_STATUS_STYLES.pending;

  return (
    <span style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 6,
      padding: "5px 13px",
      borderRadius: 999,
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: "0.02em",
      background: statusStyle.bg,
      color: statusStyle.color,
      border: `1.5px solid ${statusStyle.border}`,
      whiteSpace: "nowrap"
    }}>
      <span style={{
        width: 7,
        height: 7,
        borderRadius: "50%",
        background: statusStyle.color,
        flexShrink: 0
      }} />
      {statusStyle.name}
    </span>
  );
};
