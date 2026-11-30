import React from "react";
import { useTranslation } from "react-i18next";

export interface FleetStats {
  available: number;
  rented: number;
  maintenance: number;
  avgPrice: number;
}

/** Four fleet counters: 2 per row on phones (compact), 4 per row on large screens. */
export const CarStatsGrid = ({ stats }: { stats: FleetStats }) => {
  const { t } = useTranslation();

  const cards = [
    {
      key: "available",
      value: stats.available,
      gradient: "from-emerald-500 to-emerald-600 shadow-emerald-500/30",
    },
    {
      key: "rented",
      value: stats.rented,
      gradient: "from-blue-500 to-blue-600 shadow-blue-500/30",
    },
    {
      key: "maintenance",
      value: stats.maintenance,
      gradient: "from-amber-500 to-amber-600 shadow-amber-500/30",
    },
    {
      key: "avgRate",
      value: `€${stats.avgPrice.toFixed(0)}`,
      gradient: "from-violet-500 to-violet-600 shadow-violet-500/30",
    },
  ];

  return (
    <div className="mb-5 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-5 lg:grid-cols-4">
      {cards.map(({ key, value, gradient }) => (
        <div
          key={key}
          className={`rounded-xl bg-gradient-to-br p-3 text-white shadow-md sm:p-5 ${gradient}`}
        >
          <div className="truncate text-xs opacity-90 sm:mb-2 sm:text-sm">
            {t(`cars.allCars.stats.${key}`)}
          </div>
          <div className="text-2xl font-bold leading-tight sm:text-[28px]">{value}</div>
          <div className="mt-1 hidden text-xs opacity-80 sm:block">
            {t(`cars.allCars.stats.${key}Desc`)}
          </div>
        </div>
      ))}
    </div>
  );
};
