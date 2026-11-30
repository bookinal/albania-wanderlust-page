import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Search, SlidersHorizontal } from "lucide-react";
import { fleet } from "./fleetStyles";
import type { CarFilterValues } from "./carFilters";

const SELECTS: {
  name: keyof CarFilterValues;
  allLabelKey: string;
  options: { value: string; label: string }[];
}[] = [
  {
    name: "status",
    allLabelKey: "cars.allCars.filters.allStatus",
    options: [
      { value: "available", label: "Available" },
      { value: "rented", label: "Rented" },
      { value: "maintenance", label: "Maintenance" },
    ],
  },
  {
    name: "type",
    allLabelKey: "cars.allCars.filters.allTypes",
    options: [
      { value: "Sedan", label: "Sedan" },
      { value: "SUV", label: "SUV" },
      { value: "Sports", label: "Sports" },
    ],
  },
  {
    name: "transmission",
    allLabelKey: "cars.allCars.filters.allTransmission",
    options: [
      { value: "Automatic", label: "Automatic" },
      { value: "Manual", label: "Manual" },
    ],
  },
];

interface CarFiltersBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  filters: CarFilterValues;
  onFilterChange: (name: keyof CarFilterValues, value: string) => void;
}

/**
 * Search plus status/type/transmission selects. On phones the selects sit
 * behind a "Filters" button (with the number of active filters) to save space.
 */
export const CarFiltersBar = ({
  search,
  onSearchChange,
  filters,
  onFilterChange,
}: CarFiltersBarProps) => {
  const { t } = useTranslation();
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const activeCount = Object.values(filters).filter((value) => value !== "all").length;

  return (
    <div className={`mb-4 rounded-xl p-3 sm:mb-6 sm:p-5 ${fleet.surface}`}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search
            size={18}
            className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${fleet.muted}`}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("cars.allCars.filters.search")}
            className={`${fleet.input} py-2.5 pl-10 pr-3`}
          />
        </div>
        <button
          type="button"
          onClick={() => setShowMobileFilters((open) => !open)}
          aria-expanded={showMobileFilters}
          aria-label={t("cars.allCars.filters.toggle")}
          className={`relative flex shrink-0 items-center rounded-lg border px-3 sm:hidden ${
            showMobileFilters || activeCount > 0
              ? "border-[#E8192C] text-[#E8192C]"
              : `border-[#d5d2ce] dark:border-[#2a2a30] ${fleet.body}`
          }`}
        >
          <SlidersHorizontal size={18} />
          {activeCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E8192C] px-1 text-[11px] font-semibold text-white">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      <div
        className={`${showMobileFilters ? "grid" : "hidden"} mt-3 grid-cols-1 gap-2 sm:mt-4 sm:grid sm:grid-cols-3 sm:gap-3`}
      >
        {SELECTS.map(({ name, allLabelKey, options }) => (
          <select
            key={name}
            value={filters[name]}
            onChange={(e) => onFilterChange(name, e.target.value)}
            className={`${fleet.input} px-3 py-2.5`}
          >
            <option value="all">{t(allLabelKey)}</option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ))}
      </div>
    </div>
  );
};
