import React from "react";
import { useTranslation } from "react-i18next";
import { Baby, Edit, Eye, Fuel, MapPin, Settings, Trash2, UserPlus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AdminRatingControl } from "@/components/dashboard/AdminRatingControl";
import { Car } from "@/types/car.types";
import { fleet } from "./fleetStyles";

const STATUS_COLORS: Record<string, string> = {
  available: "bg-emerald-500",
  rented: "bg-blue-500",
  maintenance: "bg-amber-500",
};

const Spec = ({ icon: Icon, children, wide }: { icon: LucideIcon; children: React.ReactNode; wide?: boolean }) => (
  <div className={`flex min-w-0 items-center gap-2 ${wide ? "col-span-2" : ""}`}>
    <Icon size={16} className={`shrink-0 ${fleet.muted}`} />
    <span className={`truncate text-[0.8rem] ${fleet.body}`}>{children}</span>
  </div>
);

interface FleetCarCardProps {
  car: Car;
  isAdmin: boolean;
  adminRating?: number;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * One car of the fleet. Phones: a compact row (thumbnail + key facts).
 * md and up: the full card with image, specs and features.
 * Tapping the card opens the car; the action buttons stop that click.
 */
export const FleetCarCard = ({ car, isAdmin, adminRating, onView, onEdit, onDelete }: FleetCarCardProps) => {
  const { t } = useTranslation();
  const notOffered = t("cars.carDetails.fields.notOffered", "Not offered");

  const action = (handler: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    handler();
  };

  return (
    <article
      onClick={onView}
      className={`flex cursor-pointer overflow-hidden rounded-xl shadow-sm transition md:block md:hover:-translate-y-0.5 md:hover:shadow-lg ${fleet.surface}`}
    >
      {/* Image */}
      <div
        className="relative w-28 shrink-0 bg-cover bg-center sm:w-36 md:h-52 md:w-full"
        style={{
          backgroundImage: `linear-gradient(rgba(0,0,0,0.2), rgba(0,0,0,0.4)), url(${car.imageUrls?.[0] ?? ""})`,
        }}
      >
        <span
          className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize text-white md:left-auto md:right-3 md:top-3 md:px-3 md:py-1 md:text-xs ${
            STATUS_COLORS[car.status] ?? "bg-gray-500"
          }`}
        >
          {car.status}
        </span>
        <span className="absolute bottom-3 left-3 hidden rounded-md bg-black/70 px-3 py-1 text-xs font-semibold text-white md:block">
          {car.plateNumber}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-3 md:p-5">
        {/* Name, brand and type */}
        <div className="mb-1 flex items-start justify-between gap-2 md:mb-3">
          <div className="min-w-0">
            <h3 className={`truncate font-['Crimson_Pro',serif] text-base font-semibold md:text-lg ${fleet.heading}`}>
              {car.name}
            </h3>
            <p className={`truncate text-xs md:text-sm ${fleet.sub}`}>
              {car.brand} • {car.year}
              <span className="md:hidden"> • {car.plateNumber}</span>
            </p>
          </div>
          <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold md:px-2.5 md:py-1 md:text-xs ${fleet.chip}`}>
            {car.type}
          </span>
        </div>

        {/* Phones: one line of key specs */}
        <div className={`mb-2 flex min-w-0 items-center gap-3 text-xs md:hidden ${fleet.body}`}>
          <span className="flex min-w-0 items-center gap-1">
            <Settings size={13} className={`shrink-0 ${fleet.muted}`} />
            <span className="truncate">{car.transmission}</span>
          </span>
          <span className="flex min-w-0 items-center gap-1">
            <Fuel size={13} className={`shrink-0 ${fleet.muted}`} />
            <span className="truncate">{car.fuelType}</span>
          </span>
        </div>

        {/* md and up: full specs */}
        <div className="mb-4 hidden grid-cols-2 gap-3 md:grid">
          <Spec icon={Settings}>{car.transmission}</Spec>
          <Spec icon={Fuel}>{car.fuelType}</Spec>
          <Spec icon={Baby}>
            {car.childSeatPrice > 0
              ? `${t("cars.allCars.card.childSeat", "Child seat")}: ${t("common.pricePerDay", { price: car.childSeatPrice })}`
              : notOffered}
          </Spec>
          <Spec icon={UserPlus}>
            {car.additionalDriverPrice > 0
              ? `${t("cars.allCars.card.additionalDriver", "Extra driver")}: €${car.additionalDriverPrice}`
              : notOffered}
          </Spec>
          <Spec icon={MapPin} wide>
            {car.pickUpLocation}
          </Spec>
        </div>

        {car.features?.length > 0 && (
          <div className="mb-4 hidden flex-wrap gap-1.5 md:flex">
            {car.features.slice(0, 3).map((feature) => (
              <span key={feature} className="rounded bg-[#E8192C]/[0.08] px-2 py-0.5 text-[0.7rem] font-medium text-[#E8192C] dark:bg-[#E8192C]/[0.12]">
                {feature}
              </span>
            ))}
            {car.features.length > 3 && (
              <span className={`rounded px-2 py-0.5 text-[0.7rem] font-medium ${fleet.chip}`}>
                +{car.features.length - 3}
              </span>
            )}
          </div>
        )}

        {isAdmin && (
          <AdminRatingControl
            propertyType="car"
            propertyId={car.id}
            value={adminRating}
            className="mb-2 px-2 py-1 md:mb-4 md:px-3 md:py-2"
          />
        )}

        {/* Price and actions */}
        <div className={`mt-auto flex items-center justify-between gap-2 md:border-t md:pt-4 ${fleet.divider}`}>
          <div>
            <div className={`hidden text-[0.7rem] md:block ${fleet.muted}`}>{t("cars.allCars.card.basePrice")}</div>
            <div className={`text-base font-bold md:text-[1.4rem] ${fleet.heading}`}>
              <span className="md:hidden">{t("common.pricePerDay", { price: car.pricePerDay })}</span>
              <span className="hidden md:inline">€{car.pricePerDay}</span>
            </div>
          </div>
          <div className="flex gap-1.5 md:gap-2">
            <button
              type="button"
              onClick={action(onView)}
              aria-label={t("cars.allCars.card.view")}
              className={`flex items-center gap-1.5 rounded-lg p-2 text-sm font-medium transition-colors md:px-3 ${fleet.accentSoft}`}
            >
              <Eye size={16} />
              <span className="hidden md:inline">{t("cars.allCars.card.view")}</span>
            </button>
            <button
              type="button"
              onClick={action(onEdit)}
              aria-label={t("common.edit", "Edit")}
              className="rounded-lg bg-[#f5f4f1] p-2 text-[#3a3530] transition-opacity hover:opacity-70 dark:bg-[#1e1e24] dark:text-[#c8c4c0]"
            >
              <Edit size={16} />
            </button>
            <button
              type="button"
              onClick={action(onDelete)}
              aria-label={t("common.delete", "Delete")}
              className="rounded-lg bg-red-500/[0.08] p-2 text-red-500 transition-opacity hover:opacity-70 dark:bg-red-500/10"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
