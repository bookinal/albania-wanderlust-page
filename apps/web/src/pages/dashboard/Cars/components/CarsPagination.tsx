import React from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface CarsPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

const navButton =
  "flex items-center gap-2 rounded-lg px-3 py-2 font-medium transition-opacity sm:px-4 " +
  "bg-[#E8192C] text-white disabled:cursor-not-allowed disabled:bg-[#f0ece8] disabled:text-[#b0ada8] " +
  "dark:disabled:bg-[#1e1e24] dark:disabled:text-[#4a4a50]";

/** Previous/next with page numbers; phones show "2 / 5" instead of every number. */
export const CarsPagination = ({ page, totalPages, onPageChange }: CarsPaginationProps) => {
  const { t } = useTranslation();
  if (totalPages <= 1) return null;

  return (
    <nav className="mt-6 flex items-center justify-center gap-2 sm:mt-8">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page === 1}
        aria-label={t("cars.allCars.pagination.previous")}
        className={navButton}
      >
        <ChevronLeft size={18} />
        <span className="hidden sm:inline">{t("cars.allCars.pagination.previous")}</span>
      </button>

      <span className="min-w-16 text-center text-sm font-medium text-[#3a3530] dark:text-[#c8c4c0] sm:hidden">
        {page} / {totalPages}
      </span>

      <div className="hidden gap-2 sm:flex">
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => (
          <button
            key={number}
            type="button"
            onClick={() => onPageChange(number)}
            aria-current={number === page ? "page" : undefined}
            className={`h-10 w-10 rounded-lg font-medium transition-colors ${
              number === page
                ? "bg-[#E8192C] text-white"
                : "border border-[#e5e2de] bg-white text-[#3a3530] dark:border-[#2a2a30] dark:bg-[#1a1a1f] dark:text-[#c8c4c0]"
            }`}
          >
            {number}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page === totalPages}
        aria-label={t("cars.allCars.pagination.next")}
        className={navButton}
      >
        <span className="hidden sm:inline">{t("cars.allCars.pagination.next")}</span>
        <ChevronRight size={18} />
      </button>
    </nav>
  );
};
