import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Edit,
  Save,
  X,
  MapPin,
  Star,
  Euro,
  Car as CarIcon,
  Loader2,
  Fuel,
  Gauge,
  Settings,
  Calendar,
  Image as ImageIcon,
  ShieldCheck,
  Baby,
  UserPlus,
} from "lucide-react";
import { Car, UpdateCarDto } from "@/types/car.types";
import { MonthlyPriceInput, MONTHS, MONTH_NAMES } from "@/types/price.type";
import { MapPicker } from "@/components/dashboard/mapPicker";
import { CAR_PICKUP_LOCATIONS, getPickupLocationCoords } from "@/lib/albanianCities";
import { ImageUpload } from "@/components/dashboard/ImageUpload";
import { AvailabilityCalendar } from "@/components/dashboard/AvailabilityCalendar";
import { MonthlyPricingEditor } from "@/components/dashboard/MonthlyPricingEditor";
import { CarRentalTermsFields } from "@/components/dashboard/CarRentalTermsFields";
import { InsurancePlansPicker } from "@/components/dashboard/InsurancePlansPicker";
import { InsurancePlansTable } from "@/pages/home/booking/InsurancePlansTable";
import { getCarRentalTerms, validateCarRentalTerms } from "@/lib/carRentalTerms";
import { CarRentalConditions } from "@/pages/home/booking/CarRentalConditions";
import { getBookingThemeTokens } from "@/pages/home/booking/bookingTheme";
import Swal from "sweetalert2";
import { getCarById, updateCar } from "@/services/api/carService";
import { useTheme } from "@/context/ThemeContext";

const CAR_BRANDS = ["Acura","Alfa Romeo","Aston Martin","Audi","Bentley","BMW","Buick","Cadillac","Chevrolet","Chrysler","Citroën","Dodge","Ferrari","Fiat","Ford","Genesis","GMC","Honda","Hyundai","Infiniti","Jaguar","Jeep","Kia","Lamborghini","Land Rover","Lexus","Lincoln","Lotus","Maserati","Mazda","McLaren","Mercedes-Benz","Mini","Mitsubishi","Nissan","Peugeot","Porsche","Ram","Renault","Rolls-Royce","Saab","Seat","Skoda","Smart","Subaru","Suzuki","Tesla","Toyota","Volkswagen","Volvo","Other"];

interface SectionProps {
  title?: string;
  icon?: React.ReactNode;
  /** No inner padding (the gallery fills the card) */
  flush?: boolean;
  children: React.ReactNode;
}

/** One card of the page: tighter padding on phones. */
const Section = ({ title, icon, flush, children }: SectionProps) => (
  <section
    className={`min-w-0 rounded-xl border border-[#ede9e5] bg-white dark:border-white/[0.07] dark:bg-white/[0.025] ${
      flush ? "overflow-hidden" : "p-4 sm:p-6"
    }`}
  >
    {title && (
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-[#111115] dark:text-white sm:mb-5 sm:text-xl">
        {icon}
        {title}
      </h2>
    )}
    {children}
  </section>
);

/** Label (with icon) above a value or an input. */
const Field = ({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) => (
  <div className="min-w-0">
    <p className="mb-1.5 flex items-center gap-1.5 text-[13px] text-[#6b6663] dark:text-white/55">
      {icon} {label}
    </p>
    {children}
  </div>
);

const CarDetails = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editMode = searchParams.get("edit") === "true";
  const { isDark } = useTheme();

  const tk = {
    pageBg: isDark ? '#0d0d0d' : '#f5f4f1',
    pageText: isDark ? '#ffffff' : '#111115',
    cardBg: isDark ? 'rgba(255,255,255,0.025)' : '#ffffff',
    cardBorder: isDark ? 'rgba(255,255,255,0.07)' : '#ede9e5',
    inputBg: isDark ? 'rgba(255,255,255,0.04)' : '#faf8f5',
    inputBorder: isDark ? 'rgba(255,255,255,0.10)' : '#ddd9d5',
    inputText: isDark ? '#ffffff' : '#111115',
    mutedText: isDark ? 'rgba(255,255,255,0.40)' : '#6b6663',
    dimText: isDark ? 'rgba(255,255,255,0.70)' : '#44403c',
    labelText: isDark ? 'rgba(255,255,255,0.55)' : '#6b6663',
    optionBg: isDark ? '#1a1a1a' : '#ffffff',
    seasonCellBg: isDark ? 'rgba(232,25,44,0.10)' : '#eff6ff',
    seasonCellBorder: isDark ? 'rgba(232,25,44,0.30)' : '#bfdbfe',
    seasonCellText: isDark ? '#E8192C' : '#1d4ed8',
    baseCellBg: isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb',
    baseCellBorder: isDark ? 'rgba(255,255,255,0.08)' : '#e5e7eb',
    baseCellText: isDark ? 'rgba(255,255,255,0.70)' : '#374151',
    featureChipBg: isDark ? 'rgba(232,25,44,0.12)' : '#eff6ff',
    featureChipText: isDark ? '#E8192C' : '#1d4ed8',
    addBtnBg: isDark ? '#E8192C' : '#1d4ed8',
    addBtnText: '#ffffff',
    ghostBtnText: isDark ? 'rgba(255,255,255,0.70)' : '#44403c',
    ghostBtnBorder: isDark ? 'rgba(255,255,255,0.10)' : '#ddd9d5',
    primaryBtnBg: '#E8192C',
    primaryBtnText: '#ffffff',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 12px',
    borderRadius: 6,
    border: `1px solid ${tk.inputBorder}`,
    background: tk.inputBg,
    color: tk.inputText,
    fontSize: 14,
    outline: 'none',
  };

  const selectStyle: React.CSSProperties = {
    width: '100%',
    height: 40,
    padding: '0 12px',
    borderRadius: 6,
    border: `1px solid ${tk.inputBorder}`,
    background: tk.inputBg,
    color: tk.inputText,
    fontSize: 14,
    outline: 'none',
  };

  const [car, setCar] = useState<Car | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(editMode);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<UpdateCarDto>({});
  const [monthlyPrices, setMonthlyPrices] = useState<MonthlyPriceInput[]>([]);
  const [insurancePlanIds, setInsurancePlanIds] = useState<number[]>([]);
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const featureInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchCar = async () => {
      if (!id) return;
      setLoading(true);
      try {
        const data = await getCarById(parseInt(id));
        setCar(data);
        setFormData(data || {});
        if (data?.monthlyPrices) setMonthlyPrices(data.monthlyPrices);
        setInsurancePlanIds((data?.insurancePlans || []).map((p) => p.id));
      } catch (error) {
        console.error("Error fetching car:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCar();
  }, [id]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    if (name === "pickUpLocation") {
      // Map pin follows the chosen pick-up location
      setFormData((prev) => ({ ...prev, pickUpLocation: value, ...getPickupLocationCoords(value) }));
      return;
    }
    if (name === "horsePower") {
      // Optional field: an empty input stores null
      setFormData((prev) => ({ ...prev, horsePower: value === "" ? null : parseInt(value, 10) || null }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      [name]:
        name === "year" || name === "pricePerDay" || name === "childSeatPrice" || name === "additionalDriverPrice" || name === "lat" || name === "lng"
          ? parseFloat(value) || 0
          : value,
    }));
  };

  const handleEdit = () => setIsEditing(true);

  const handleCancel = () => {
    setIsEditing(false);
    if (car) {
      setFormData(car);
      setMonthlyPrices(car.monthlyPrices || []);
      setInsurancePlanIds((car.insurancePlans || []).map((p) => p.id));
    }
    setNewImageFiles([]);
  };

  const handleSave = async () => {
    if (!id) return;
    if (insurancePlanIds.length === 0) {
      Swal.fire({ icon: "warning", title: t("insurance.title"), text: t("insurance.validation.selectOne") });
      return;
    }
    if (formData.horsePower != null && (formData.horsePower < 1 || formData.horsePower > 2000)) {
      Swal.fire({ icon: "warning", title: t("cars.carDetails.fields.horsePower"), text: t("cars.addCarDialog.validation.horsePowerRange") });
      return;
    }
    const rentalTermsError = validateCarRentalTerms(getCarRentalTerms(formData));
    if (rentalTermsError) {
      Swal.fire({ icon: "warning", title: t("cars.rentalTerms.title"), text: t(rentalTermsError) });
      return;
    }
    setSaving(true);
    try {
      const updatePayload: UpdateCarDto = {
        ...formData,
        monthlyPrices: monthlyPrices.length > 0 ? monthlyPrices : undefined,
        insurancePlanIds,
      };
      const updatedCar = await updateCar(parseInt(id), updatePayload, newImageFiles);
      setCar(updatedCar);
      setFormData(updatedCar);
      setMonthlyPrices(updatedCar.monthlyPrices || []);
      setInsurancePlanIds((updatedCar.insurancePlans || []).map((p) => p.id));
      setIsEditing(false);
      setNewImageFiles([]);
      Swal.fire({ icon: "success", title: t("cars.carDetails.success.title"), text: t("cars.carDetails.success.message") });
    } catch (error) {
      console.error("Error updating car:", error);
      Swal.fire({ icon: "error", title: t("cars.carDetails.error.title"), text: t("cars.carDetails.error.message") });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: tk.pageBg, color: tk.pageText }}>
          <Loader2 className="animate-spin" size={48} style={{ color: '#E8192C' }} />
          <span style={{ marginLeft: 8, fontSize: 18 }}>{t("cars.carDetails.loading")}</span>
        </div>
    );
  }

  if (!car) {
    return (
      <div style={{ background: tk.pageBg, minHeight: '100vh', color: tk.pageText }}>
          <div style={{ maxWidth: 1200, margin: '0 auto', textAlign: 'center', paddingTop: 80 }}>
            <h3 style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>{t("cars.carDetails.notFound.title")}</h3>
            <p style={{ color: tk.mutedText, marginBottom: 32 }}>{t("cars.carDetails.notFound.message")}</p>
            <button
              onClick={() => navigate("/dashboard/carsList")}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px', borderRadius: 8, background: '#E8192C', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600 }}
            >
              <ArrowLeft size={16} /> {t("cars.carDetails.notFound.backButton")}
            </button>
          </div>
        </div>
    );
  }

  const ghostButton =
    "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#ddd9d5] px-4 py-2.5 font-medium text-[#44403c] disabled:opacity-60 dark:border-white/10 dark:text-white/70";
  const primaryButton =
    "inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E8192C] px-4 py-2.5 font-semibold text-white disabled:opacity-70";

  const cancelButton = (
    <button type="button" onClick={handleCancel} disabled={saving} className={ghostButton}>
      <X size={16} /> {t("cars.carDetails.buttons.cancel")}
    </button>
  );
  const saveButton = (
    <button type="button" onClick={handleSave} disabled={saving} className={primaryButton}>
      {saving ? (
        <><Loader2 className="animate-spin" size={16} /> {t("cars.carDetails.buttons.saving")}</>
      ) : (
        <><Save size={16} /> {t("cars.carDetails.buttons.saveChanges")}</>
      )}
    </button>
  );

  // Viewing: 2 short values per row even on phones. Editing: inputs get the full width on phones.
  const fieldGrid = `grid gap-4 sm:gap-6 ${isEditing ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2"}`;
  const valueClass = "text-[#44403c] dark:text-white/70";
  const strongValueClass = "text-lg font-bold text-[#111115] dark:text-white";
  const helpText = (text: string) => <p style={{ fontSize: 12, color: tk.mutedText, marginTop: 4 }}>{text}</p>;

  return (
    <div className="mx-auto max-w-[1200px]" style={{ color: tk.pageText }}>
      {/* Header */}
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-8">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => navigate("/dashboard/carsList")}
            className="mb-3 inline-flex items-center gap-1.5 text-sm sm:mb-4"
            style={{ color: tk.dimText }}
          >
            <ArrowLeft size={16} /> {t("cars.carDetails.notFound.backButton")}
          </button>
          <h1 className="text-2xl font-bold sm:text-[30px]">
            {isEditing ? t("cars.carDetails.headers.edit") : t("cars.carDetails.headers.details")}
          </h1>
          <p className="mt-1 hidden sm:block" style={{ color: tk.mutedText }}>
            {isEditing ? t("cars.carDetails.headers.editSubtitle") : t("cars.carDetails.headers.detailsSubtitle")}
          </p>
        </div>

        {isEditing ? (
          // Phones get the sticky bar at the bottom instead
          <div className="hidden shrink-0 gap-3 md:flex">
            {cancelButton}
            {saveButton}
          </div>
        ) : (
          <button type="button" onClick={handleEdit} className={`${primaryButton} shrink-0 self-end sm:self-start`}>
            <Edit size={16} /> {t("cars.carDetails.buttons.editCar")}
          </button>
        )}
      </div>

      {/* Main Content: one column on phones/tablets, 1/3 + 2/3 on large screens */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-8">
        {/* Left Column */}
        <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
          {/* Image / Gallery */}
          <Section flush>
            {isEditing ? (
              <div className="p-4">
                <ImageUpload
                  propertyType="Car"
                  disableUpload={true}
                  onImagesSelected={(files) => setNewImageFiles(files)}
                  selectedFiles={newImageFiles}
                  onRemoveFile={(index) => setNewImageFiles((prev) => prev.filter((_, i) => i !== index))}
                  existingImages={formData.imageUrls}
                  onRemoveExisting={(url) => setFormData((prev) => ({ ...prev, imageUrls: prev.imageUrls?.filter((img) => img !== url) }))}
                  maxImages={10}
                  isLoading={saving}
                />
              </div>
            ) : car.imageUrls && car.imageUrls.length > 0 ? (
              <div className="relative grid h-[220px] grid-cols-4 grid-rows-2 gap-1 sm:h-[300px]">
                <div
                  className="bg-cover bg-center"
                  style={{
                    backgroundImage: `url(${car.imageUrls[0]})`,
                    gridColumn: car.imageUrls.length === 1 ? "1 / span 4" : "1 / span 2",
                    gridRow: "1 / span 2",
                  }}
                />
                {car.imageUrls.slice(1, 5).map((url, idx) => (
                  <div key={idx} className="bg-cover bg-center" style={{ backgroundImage: `url(${url})` }} />
                ))}
                {car.imageUrls.length > 5 && (
                  <div className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1 text-[13px] font-medium text-[#111115] backdrop-blur-sm">
                    +{car.imageUrls.length - 5} photos
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-56 items-center justify-center text-center" style={{ color: tk.mutedText }}>
                <div>
                  <ImageIcon className="mx-auto mb-2 h-12 w-12 opacity-50" />
                  <p>No images available</p>
                </div>
              </div>
            )}
          </Section>

          {/* Status */}
          <Section>
            <p className="mb-2 text-[13px] font-medium" style={{ color: tk.labelText }}>
              {t("cars.carDetails.sections.status")}
            </p>
            {isEditing ? (
              <select name="status" value={formData.status || "available"} onChange={handleChange} style={selectStyle}>
                <option value="available" style={{ background: tk.optionBg }}>Available</option>
                <option value="rented" style={{ background: tk.optionBg }}>Rented</option>
                <option value="maintenance" style={{ background: tk.optionBg }}>Maintenance</option>
              </select>
            ) : (
              <span
                className="inline-block rounded-full px-4 py-1.5 text-[13px] font-bold uppercase tracking-wider text-white"
                style={{ background: car.status === "available" ? "#10b981" : car.status === "rented" ? "#3b82f6" : "#f59e0b" }}
              >
                {car.status}
              </span>
            )}
          </Section>

          {/* Availability Calendar */}
          <Section>
            <AvailabilityCalendar propertyId={parseInt(id!)} propertyType="car" />
          </Section>
        </div>

        {/* Right Column */}
        <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
          {/* Basic Information */}
          <Section title={t("cars.carDetails.sections.basicInfo")}>
            <div className={fieldGrid}>
              <Field icon={<CarIcon size={14} style={{ color: "#E8192C" }} />} label={t("cars.carDetails.fields.carName")}>
                {isEditing ? (
                  <input id="name" name="name" value={formData.name || ""} onChange={handleChange} style={{ ...inputStyle, fontSize: 16, fontWeight: 600 }} />
                ) : (
                  <p className="text-base font-semibold text-[#111115] dark:text-white">{car.name}</p>
                )}
              </Field>
              <Field icon={<Star size={14} style={{ color: "#f59e0b" }} />} label={t("cars.carDetails.fields.brand")}>
                {isEditing ? (
                  <select name="brand" value={formData.brand || ""} onChange={handleChange} style={selectStyle}>
                    <option value="" disabled style={{ background: tk.optionBg }}>{t("cars.carDetails.fields.selectBrand")}</option>
                    {CAR_BRANDS.map((b) => (
                      <option key={b} value={b} style={{ background: tk.optionBg }}>{b}</option>
                    ))}
                  </select>
                ) : (
                  <p className={valueClass}>{car.brand}</p>
                )}
              </Field>
              <Field icon={<Settings size={14} style={{ color: tk.mutedText }} />} label={t("cars.carDetails.fields.type")}>
                {isEditing ? (
                  <select name="type" value={formData.type || ""} onChange={handleChange} style={selectStyle}>
                    {["Sedan", "SUV", "Sports"].map((type) => <option key={type} value={type} style={{ background: tk.optionBg }}>{type}</option>)}
                  </select>
                ) : (
                  <p className={valueClass}>{car.type}</p>
                )}
              </Field>
              <Field icon={<Calendar size={14} style={{ color: tk.mutedText }} />} label={t("cars.carDetails.fields.year")}>
                {isEditing ? (
                  <input name="year" type="number" min="1900" max="2100" value={formData.year || 0} onChange={handleChange} style={inputStyle} />
                ) : (
                  <p className={valueClass}>{car.year}</p>
                )}
              </Field>
              <Field icon={<Settings size={14} style={{ color: tk.mutedText }} />} label={t("cars.carDetails.fields.transmission")}>
                {isEditing ? (
                  <select name="transmission" value={formData.transmission || ""} onChange={handleChange} style={selectStyle}>
                    <option value="Manual" style={{ background: tk.optionBg }}>Manual</option>
                    <option value="Automatic" style={{ background: tk.optionBg }}>Automatic</option>
                  </select>
                ) : (
                  <p className={valueClass}>{car.transmission}</p>
                )}
              </Field>
              <Field icon={<Fuel size={14} style={{ color: tk.mutedText }} />} label={t("cars.carDetails.fields.fuelType")}>
                {isEditing ? (
                  <select name="fuelType" value={formData.fuelType || ""} onChange={handleChange} style={selectStyle}>
                    {["Petrol", "Diesel", "Hybrid", "Electric"].map((f) => <option key={f} value={f} style={{ background: tk.optionBg }}>{f}</option>)}
                  </select>
                ) : (
                  <p className={valueClass}>{car.fuelType}</p>
                )}
              </Field>
              {/* Horse Power (optional) */}
              <Field icon={<Gauge size={14} style={{ color: tk.mutedText }} />} label={t("cars.carDetails.fields.horsePower")}>
                {isEditing ? (
                  <>
                    <input name="horsePower" type="number" min="1" max="2000" step="1" value={formData.horsePower ?? ""} onChange={handleChange} placeholder="110" style={inputStyle} />
                    {helpText(t("cars.addCarDialog.form.horsePowerHelp"))}
                  </>
                ) : (
                  <p className={valueClass}>
                    {car.horsePower ? t("searchResults.cars.horsePowerValue", { count: car.horsePower }) : t("searchResults.cars.notSpecified")}
                  </p>
                )}
              </Field>
              <Field icon={<Euro size={14} style={{ color: "#10b981" }} />} label={t("cars.carDetails.fields.basePrice")}>
                {isEditing ? (
                  <>
                    <input name="pricePerDay" type="number" min="0" value={formData.pricePerDay || 0} onChange={handleChange} style={inputStyle} />
                    {helpText(t("cars.carDetails.fields.priceHelp"))}
                  </>
                ) : (
                  <p className={strongValueClass}>€{car.pricePerDay}</p>
                )}
              </Field>
              {/* Child Seat Add-on */}
              <Field icon={<Baby size={14} style={{ color: "#3b82f6" }} />} label={t("cars.carDetails.fields.childSeatPrice", "Child seat (€ per day)")}>
                {isEditing ? (
                  <>
                    <input name="childSeatPrice" type="number" min="0" value={formData.childSeatPrice ?? 0} onChange={handleChange} style={inputStyle} />
                    {helpText(t("cars.carDetails.fields.childSeatPriceHelp", "Optional price per rental day for a child seat. 0 means not offered."))}
                  </>
                ) : (
                  <p className={strongValueClass}>
                    {car.childSeatPrice > 0 ? t("common.pricePerDay", { price: car.childSeatPrice }) : t("cars.carDetails.fields.notOffered", "Not offered")}
                  </p>
                )}
              </Field>
              {/* Additional Driver Add-on */}
              <Field icon={<UserPlus size={14} style={{ color: "#3b82f6" }} />} label={t("cars.carDetails.fields.additionalDriverPrice", "Add Additional Driver")}>
                {isEditing ? (
                  <>
                    <input name="additionalDriverPrice" type="number" min="0" value={formData.additionalDriverPrice ?? 0} onChange={handleChange} style={inputStyle} />
                    {helpText(t("cars.carDetails.fields.additionalDriverPriceHelp", "Optional price for an additional driver. 0 means not offered."))}
                  </>
                ) : (
                  <p className={strongValueClass}>
                    {car.additionalDriverPrice > 0 ? `€${car.additionalDriverPrice}` : t("cars.carDetails.fields.notOffered", "Not offered")}
                  </p>
                )}
              </Field>
            </div>
          </Section>

          {/* Insurance Plans */}
          <Section title={t("insurance.title")} icon={<ShieldCheck size={20} style={{ color: "#3b82f6" }} />}>
            {isEditing ? (
              <InsurancePlansPicker
                selectedIds={insurancePlanIds}
                onChange={setInsurancePlanIds}
                inputStyle={inputStyle}
                selectStyle={selectStyle}
                labelColor={tk.labelText}
                mutedColor={tk.mutedText}
                optionBg={tk.optionBg}
                borderColor={tk.inputBorder}
                rowBg={tk.inputBg}
                disabled={saving}
                showTitle={false}
              />
            ) : car.insurancePlans && car.insurancePlans.length > 0 ? (
              <InsurancePlansTable plans={car.insurancePlans} tk={getBookingThemeTokens({ isDark, isBlue: false })} />
            ) : (
              <p className="text-sm" style={{ color: tk.mutedText }}>{t("insurance.noPlansOnCar")}</p>
            )}
          </Section>

          {/* Rental Conditions */}
          <Section title={t("cars.rentalTerms.title")}>
            {isEditing ? (
              <CarRentalTermsFields
                value={getCarRentalTerms(formData)}
                onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
                inputStyle={inputStyle}
                selectStyle={selectStyle}
                labelColor={tk.labelText}
                mutedColor={tk.mutedText}
                optionBg={tk.optionBg}
                disabled={saving}
                showTitle={false}
              />
            ) : (
              <CarRentalConditions car={car} tk={getBookingThemeTokens({ isDark, isBlue: false })} compact />
            )}
          </Section>

          {/* Monthly Pricing */}
          <Section title={t("cars.carDetails.sections.monthlyPricing")}>
            {isEditing ? (
              <MonthlyPricingEditor prices={monthlyPrices} onChange={setMonthlyPrices} basePrice={formData.pricePerDay || 0} disabled={saving} />
            ) : monthlyPrices && monthlyPrices.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-6">
                {MONTHS.map((month) => {
                  const monthPrice = monthlyPrices.find((p) => p.month === month);
                  const price = monthPrice?.pricePerDay ?? car.pricePerDay;
                  const isDifferent = monthPrice && monthPrice.pricePerDay !== car.pricePerDay;
                  return (
                    <div
                      key={month}
                      className="rounded-lg p-2 text-center sm:p-3"
                      style={{
                        border: `1px solid ${isDifferent ? tk.seasonCellBorder : tk.baseCellBorder}`,
                        background: isDifferent ? tk.seasonCellBg : tk.baseCellBg,
                      }}
                    >
                      <div className="mb-1 text-[11px] font-medium" style={{ color: tk.mutedText }}>{MONTH_NAMES[month]}</div>
                      <div className="text-base font-bold sm:text-lg" style={{ color: isDifferent ? tk.seasonCellText : tk.baseCellText }}>€{price}</div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ color: tk.mutedText }}>{t("cars.carDetails.pricing.noSeasonal", { price: car.pricePerDay })}</p>
            )}
          </Section>

          {/* Vehicle Details */}
          <Section title={t("cars.carDetails.sections.vehicleDetails")}>
            <div className={fieldGrid}>
              <Field icon={<CarIcon size={14} style={{ color: "#E8192C" }} />} label={t("cars.carDetails.fields.plateNumber")}>
                {isEditing ? (
                  <input name="plateNumber" value={formData.plateNumber || ""} onChange={handleChange} style={inputStyle} />
                ) : (
                  <p className={valueClass}>{car.plateNumber}</p>
                )}
              </Field>
              <Field icon={<MapPin size={14} style={{ color: "#E8192C" }} />} label={t("cars.carDetails.fields.pickupLocation")}>
                {isEditing ? (
                  <select name="pickUpLocation" value={formData.pickUpLocation || ""} onChange={handleChange} style={selectStyle}>
                    {/* Keep a legacy free-text value selectable until it is changed */}
                    {formData.pickUpLocation && !(CAR_PICKUP_LOCATIONS as readonly string[]).includes(formData.pickUpLocation) && (
                      <option value={formData.pickUpLocation} style={{ background: tk.optionBg }}>{formData.pickUpLocation}</option>
                    )}
                    {CAR_PICKUP_LOCATIONS.map((location) => (
                      <option key={location} value={location} style={{ background: tk.optionBg }}>{location}</option>
                    ))}
                  </select>
                ) : (
                  <p className={valueClass}>{car.pickUpLocation}</p>
                )}
              </Field>
            </div>
          </Section>

          {/* Features */}
          <Section title={t("cars.carDetails.sections.features")}>
            {isEditing ? (
              <div>
                <div className="mb-3 flex flex-wrap gap-2">
                  {(formData.features || []).map((feature, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium"
                      style={{ background: tk.featureChipBg, color: tk.featureChipText }}
                    >
                      <span>{feature}</span>
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, features: prev.features.filter((_, i) => i !== index) }))}
                        className="flex p-0.5"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    ref={featureInputRef}
                    placeholder={t("cars.carDetails.fields.addFeature")}
                    style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && e.currentTarget.value.trim()) {
                        e.preventDefault();
                        const newFeature = e.currentTarget.value.trim();
                        setFormData((prev) => ({ ...prev, features: [...(prev.features || []), newFeature] }));
                        e.currentTarget.value = "";
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const inputValue = featureInputRef.current?.value.trim();
                      if (inputValue) {
                        setFormData((prev) => ({ ...prev, features: [...(prev.features || []), inputValue] }));
                        if (featureInputRef.current) featureInputRef.current.value = "";
                      }
                    }}
                    className="rounded-lg px-4 py-2 font-semibold"
                    style={{ background: tk.addBtnBg, color: tk.addBtnText }}
                  >
                    Add
                  </button>
                </div>
              </div>
            ) : car.features && car.features.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {car.features.map((feature, index) => (
                  <span
                    key={index}
                    className="rounded-full px-3 py-1 text-[13px] font-medium"
                    style={{ background: tk.featureChipBg, color: tk.featureChipText }}
                  >
                    {feature}
                  </span>
                ))}
              </div>
            ) : (
              <p style={{ color: tk.mutedText }}>{t("cars.carDetails.fields.noFeatures")}</p>
            )}
          </Section>

          {/* Map (read-only; the pin follows the pick-up location) */}
          {!isEditing && car.lat !== undefined && car.lng !== undefined && (
            <Section title={t("cars.carDetails.sections.location")}>
              <MapPicker lat={car.lat} lng={car.lng} onLocationSelect={() => {}} label="" defaultCenter={[car.lat, car.lng]} defaultZoom={15} showCoordinates={true} />
            </Section>
          )}
        </div>
      </div>

      {/* Phones: Cancel/Save stay reachable while scrolling the long form.
          -bottom-4 / -mx-4 / -mb-4 cover the main area's p-4 so the bar touches the screen edges. */}
      {isEditing && (
        <div
          className="sticky -bottom-4 z-20 -mx-4 -mb-4 mt-6 flex gap-3 border-t px-4 py-3 md:hidden [&>button]:flex-1"
          style={{ background: tk.pageBg, borderColor: tk.cardBorder }}
        >
          {cancelButton}
          {saveButton}
        </div>
      )}
    </div>
  );
};

export default CarDetails;
