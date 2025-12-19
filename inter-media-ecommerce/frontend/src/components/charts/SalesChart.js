import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  BarElement,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

const SalesChart = ({ data, type = 'line', title = 'Sales Analytics' }) => {
  const formatLabel = (item) => {
    if (item.year && item.month && item.day) {
      return `${item.year}-${String(item.month).padStart(2, '0')}-${String(item.day).padStart(2, '0')}`;
    }
    if (item.year && item.month) {
      return `${item.year}-${String(item.month).padStart(2, '0')}`;
    }
    if (item.year && item.week) {
      return `${item.year}-W${item.week}`;
    }
    return item.year?.toString() || 'Unknown';
  };

  const chartData = {
    labels: data.map(item => formatLabel(item._id)),
    datasets: [
      {
        label: 'Revenue',
        data: data.map(item => item.totalRevenue),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.1,
      },
      {
        label: 'Orders',
        data: data.map(item => item.totalOrders),
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        tension: 0.1,
        yAxisID: 'y1',
      },
    ],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: title,
      },
    },
    scales: {
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        title: {
          display: true,
          text: 'Revenue ($)',
        },
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        title: {
          display: true,
          text: 'Orders',
        },
        grid: {
          drawOnChartArea: false,
        },
      },
    },
  };

  const ChartComponent = type === 'bar' ? Bar : Line;

  return (
    <div className="card">
      <ChartComponent data={chartData} options={options} />
    </div>
  );
};

export default SalesChart;
