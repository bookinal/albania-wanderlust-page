import React from "react";
import { useTranslation } from "react-i18next";
import {
  Banknote,
  CreditCard,
  Fuel,
  Gauge,
  Globe,
  IdCard,
  LifeBuoy,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";
import type { Car, CarPaymentMethod } from "@/types/car.types";
import { getCarRentalTerms } from "@/lib/carRentalTerms";
import { getBookingThemeTokens } from "./bookingTheme";

const PAYMENT_ICONS: Record<CarPaymentMethod, React.ElementType> = {
  cash: Banknote,
  debit_card: Wallet,
  credit_card: CreditCard,
};

interface CarRentalConditionsProps {
  car: Car;
  tk: ReturnType<typeof getBookingThemeTokens>;
  /** Smaller variant for the booking form */
  compact?: boolean;
  /** Set to false when the page shows the payment methods in their own section */
  showPaymentMethods?: boolean;
  /** Set to false to hide the cross border extra deposit */
  showCrossBorderDeposit?: boolean;
}

/** Read-only view of the provider's rental conditions for a car. */
export const CarRentalConditions: React.FC<CarRentalConditionsProps> = ({
  car,
  tk,
  compact = false,
  showPaymentMethods = true,
  showCrossBorderDeposit = true,
}) => {
  const { t } = useTranslation();
  const terms = getCarRentalTerms(car);

  const items = [
    {
      icon: ShieldCheck,
      label: t("cars.rentalTerms.depositLabel"),
      value:
        terms.depositAmount > 0
          ? `€${terms.depositAmount}`
          : t("cars.rentalTerms.noDeposit"),
    },
    {
      icon: Gauge,
      label: t("cars.rentalTerms.dailyKmLimit"),
      value:
        terms.dailyKmLimit !== null
          ? t("cars.rentalTerms.kmPerDay", { count: terms.dailyKmLimit })
          : t("cars.rentalTerms.unlimited"),
    },
    {
      icon: UserCheck,
      label: t("cars.rentalTerms.minimumAge"),
      value: t("cars.rentalTerms.years", { count: terms.minimumAge }),
    },
    {
      icon: IdCard,
      label: t("cars.rentalTerms.drivingLicenseLabel"),
      value: t("cars.rentalTerms.years", { count: terms.drivingLicenseYears }),
    },
    {
      icon: Fuel,
      label: t("cars.rentalTerms.fuelPolicy"),
      value: t(`cars.rentalTerms.fuelPolicies.${terms.fuelPolicy}`),
    },
    ...(showCrossBorderDeposit
      ? [
          {
            icon: Globe,
            label: t("cars.rentalTerms.crossBorderDepositLabel"),
            value:
              terms.crossBorderDeposit > 0
                ? `€${terms.crossBorderDeposit}`
                : t("cars.rentalTerms.noDeposit"),
          },
        ]
      : []),
    {
      icon: LifeBuoy,
      label: t("cars.rentalTerms.crossBorderAssistance"),
      value: terms.crossBorderAssistance
        ? t("cars.rentalTerms.included")
        : t("cars.rentalTerms.notIncluded"),
    },
  ];

  return (
    <div>
      {/* 2 columns from phones up. Phones swap the icon circle for a small
          icon next to the label, to leave the text room. */}
      <div
        className={`grid grid-cols-2 gap-2 sm:gap-3 ${compact ? "" : "lg:grid-cols-3"}`}
      >
        {items.map(({ icon: Icon, label, value }) => (
          <div
            key={label}
            style={{ background: tk.statBg, border: `1px solid ${tk.statBorder}` }}
            className={`flex items-center gap-3 rounded-xl p-2.5 sm:p-3 ${compact ? "" : "sm:p-4"}`}
          >
            <div
              className="hidden w-9 h-9 rounded-full items-center justify-center flex-shrink-0 sm:flex"
              style={{ background: tk.brandSoftStrong }}
            >
              <Icon size={18} style={{ color: tk.brand }} />
            </div>
            <div className="min-w-0">
              <p style={{ color: tk.mutedText }} className="flex items-start gap-1 text-xs font-medium">
                <Icon size={13} className="mt-px shrink-0 sm:hidden" style={{ color: tk.brand }} />
                {label}
              </p>
              <p style={{ color: tk.pageText }} className="text-sm font-semibold sm:text-base">
                {value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {showPaymentMethods && (
        <div className={compact ? "mt-4" : "mt-5"}>
          <p style={{ color: tk.mutedText }} className="text-sm font-medium mb-2">
            {t("cars.rentalTerms.acceptedPaymentMethods")}
          </p>
          <CarPaymentMethods car={car} tk={tk} />
        </div>
      )}
    </div>
  );
};

interface CarPaymentMethodsProps {
  car: Car;
  tk: ReturnType<typeof getBookingThemeTokens>;
  /** Bigger chips, for a standalone section */
  large?: boolean;
}

/** Payment methods the provider accepts at pick-up, as chips. */
export const CarPaymentMethods: React.FC<CarPaymentMethodsProps> = ({
  car,
  tk,
  large = false,
}) => {
  const { t } = useTranslation();
  const { acceptedPaymentMethods } = getCarRentalTerms(car);

  return (
    <>
      <div className={`flex flex-wrap ${large ? "gap-3" : "gap-2"}`}>
        {acceptedPaymentMethods.map((method) => {
          const Icon = PAYMENT_ICONS[method];
          return (
            <span
              key={method}
              style={{
                background: tk.brandSoft,
                border: `1px solid ${tk.brandBorder}`,
                color: tk.pageText,
              }}
              className={`inline-flex items-center rounded-full ${
                large
                  ? "gap-3 px-5 py-3 text-base font-semibold"
                  : "gap-2 px-3 py-1.5 text-sm font-medium"
              }`}
            >
              <Icon size={large ? 22 : 16} style={{ color: tk.brand }} />
              {t(`cars.rentalTerms.paymentMethods.${method}`)}
            </span>
          );
        })}
      </div>
      <p style={{ color: tk.mutedText }} className={large ? "text-sm mt-3" : "text-xs mt-2"}>
        {t("cars.rentalTerms.paidAtPickUp")}
      </p>
    </>
  );
};
