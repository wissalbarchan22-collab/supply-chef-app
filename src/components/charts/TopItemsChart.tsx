import { useState, useEffect } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { subDays, format } from 'date-fns';
import { supabase } from '../../lib/supabase';
import { useBusiness } from '../../lib/context/BusinessContext';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

const COLORS = [
  '#3498db',
  '#2ecc71',
  '#e74c3c',
  '#9b59b6',
  '#f1c40f',
];

const TopItemsChart = () => {
  const { activeBusiness } = useBusiness();
  const [chartData, setChartData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAndProcessData = async () => {
      if (!activeBusiness) return;

      setLoading(true);
      setError(null);

      try {
        const thirtyDaysAgo = subDays(new Date(), 30).toISOString();
        
        // Corrected relational query joining orders -> order_items -> items
        const { data: orders, error: fetchError } = await supabase
          .from('orders')
          .select(`
            created_at,
            order_items (
              quantity,
              items ( name )
            )
          `)
          .eq('business_id', activeBusiness.id)
          .gte('created_at', thirtyDaysAgo);

        if (fetchError) throw fetchError;
        if (!orders || orders.length === 0) {
          setChartData(null);
          setLoading(false);
          return;
        }
        
        // --- Data Aggregation ---
        const itemTotals: { [key: string]: number } = {};
        const dailyData: { [key: string]: { [key: string]: number } } = {};

        orders.forEach(order => {
          if (!order.order_items) return;
          const date = format(new Date(order.created_at), 'yyyy-MM-dd');
          
          order.order_items.forEach((item: any) => {
            // Correctly access the nested item name
            const itemName = item.items?.name;
            if (!itemName || typeof item.quantity !== 'number') return;
            
            if (!dailyData[date]) {
              dailyData[date] = {};
            }
            
            itemTotals[itemName] = (itemTotals[itemName] || 0) + item.quantity;
            dailyData[date][itemName] = (dailyData[date][itemName] || 0) + item.quantity;
          });
        });

        const top5ItemNames = Object.entries(itemTotals)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 5)
          .map(([name]) => name);
        
        if (top5ItemNames.length === 0) {
            setChartData(null);
            setLoading(false);
            return;
        }

        // --- Chart Data Preparation ---
        const labels = Array.from({ length: 30 }).map((_, i) => {
          return format(subDays(new Date(), 29 - i), 'MMM d');
        });

        const dateMap = new Map(
          Array.from({ length: 30 }).map((_, i) => {
            const date = subDays(new Date(), 29 - i);
            return [format(date, 'yyyy-MM-dd'), i];
          })
        );
        
        const lineDatasets = top5ItemNames.map((name, index) => {
          const data = new Array(30).fill(0);
          Object.entries(dailyData).forEach(([date, items]) => {
            const chartIndex = dateMap.get(date);
            if (chartIndex !== undefined && items[name]) {
              data[chartIndex] = items[name];
            }
          });

          return {
            type: 'line' as const,
            label: `${name} (Trend)`,
            data,
            borderColor: COLORS[index],
            backgroundColor: COLORS[index] + '33',
            yAxisID: 'y1',
            tension: 0.3,
          };
        });

        const barData = new Array(30).fill(0);
        Object.entries(dailyData).forEach(([date, items]) => {
          const chartIndex = dateMap.get(date);
          if (chartIndex !== undefined) {
            let dailyTotal = 0;
            top5ItemNames.forEach(name => {
              if(items[name]) dailyTotal += items[name];
            });
            barData[chartIndex] = dailyTotal;
          }
        });

        const barDataset = {
          type: 'bar' as const,
          label: 'Total Top 5 Orders',
          data: barData,
          backgroundColor: '#A8A8A8' + 'B3',
          yAxisID: 'y',
        };

        setChartData({
          labels,
          datasets: [barDataset, ...lineDatasets],
        });

      } catch (err: any) {
        console.error('Error fetching order data:', err);
        setError(`Failed to load chart data. ${err.message}`);
      } finally {
        setLoading(false);
      }
    };

    fetchAndProcessData();
  }, [activeBusiness]);

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      title: {
        display: true,
        text: 'Top 5 Articles & Trends',
        font: { size: 18 },
      },
      tooltip: {
        mode: 'index' as const,
        intersect: false,
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: 'Date (Last 30 Days)',
        },
      },
      y: {
        type: 'linear' as const,
        display: true,
        position: 'left' as const,
        title: {
          display: true,
          text: 'Total Daily Quantity (Top 5)',
        },
      },
      y1: {
        type: 'linear' as const,
        display: true,
        position: 'right' as const,
        title: {
          display: true,
          text: 'Individual Item Quantity',
        },
        grid: {
          drawOnChartArea: false,
        },
      },
    },
  };
  
  if (loading) return (
    <div className="p-4 bg-white rounded-lg shadow-md h-96 flex justify-center items-center">
      <p>Loading Chart...</p>
    </div>
  );
  if (error) return (
    <div className="p-4 bg-white rounded-lg shadow-md h-96 flex justify-center items-center">
      <p className="text-red-500">{error}</p>
    </div>
  );
  if (!chartData) return (
     <div className="p-4 bg-white rounded-lg shadow-md h-96 flex justify-center items-center">
      <p>No order data available for the last 30 days.</p>
    </div>
  );

  return (
    <div className="p-4 bg-white rounded-lg shadow-md">
      <div className="h-96 relative">
        <Bar data={chartData} options={options as any} />
      </div>
    </div>
  );
};

export default TopItemsChart;
