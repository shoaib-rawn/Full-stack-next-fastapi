"use client";

import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend } from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

export function MonthlyTrendChart({ currency, months }: { currency: string; months: { month: string; invoiced: string }[] }) {
  return <div className="mt-3 h-56" aria-label={`Monthly invoicing trend in ${currency}`}><Line options={{ responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }} data={{ labels: months.map((item) => item.month), datasets: [{ label: `Invoiced (${currency})`, data: months.map((item) => Number(item.invoiced)), borderColor: "#1267c9", backgroundColor: "#1267c9", tension: 0.2 }] }} /></div>;
}
