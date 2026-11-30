import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { getAdminRatings } from "@/services/api/adminRatingService";
import {
  deleteCar,
  getDashboardCars,
  getCarDashboardStats,
} from "@/services/api/carService";
import { userService } from "@/services/api/userService";
import { Car } from "@/types/car.types";
import { User } from "@/types/user.types";
import { AddCarDialog } from "./AddCarDialog";
import { CarStatsGrid, FleetStats } from "./components/CarStatsGrid";
import { CarFiltersBar } from "./components/CarFiltersBar";
import { CarFilterValues, DEFAULT_CAR_FILTERS } from "./components/carFilters";
import { FleetCarCard } from "./components/FleetCarCard";
import { CarsPagination } from "./components/CarsPagination";
import { fleet } from "./components/fleetStyles";

const ITEMS_PER_PAGE = 6;
const SEARCH_DEBOUNCE_MS = 500;

const AllCars = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<CarFilterValues>(DEFAULT_CAR_FILTERS);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [carsData, setCarsData] = useState<Car[]>([]);
  const [totalCars, setTotalCars] = useState(0);
  const [stats, setStats] = useState<FleetStats>({ available: 0, rented: 0, maintenance: 0, avgPrice: 0 });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    userService
      .getCurrentUser()
      .then((user) => setCurrentUser(user ?? null))
      .catch(() => setCurrentUser(null));
  }, []);

  const fetchCars = async (user: User) => {
    try {
      setLoading(true);
      setError(null);
      // Providers only see their own fleet
      const providerId = user.role === "admin" ? undefined : user.id;

      const [carsResponse, statsResponse] = await Promise.all([
        getDashboardCars(currentPage, ITEMS_PER_PAGE, {
          searchTerm: debouncedSearch,
          ...filters,
          providerId,
        }),
        getCarDashboardStats(providerId),
      ]);

      setCarsData(carsResponse.data);
      setTotalCars(carsResponse.total);
      setStats(statsResponse);
    } catch (err) {
      console.error("Error fetching cars:", err);
      setError(t("cars.allCars.error"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser) return;
    fetchCars(currentUser);
  }, [currentUser, currentPage, debouncedSearch, filters]);

  // Private admin ratings of the cars on this page
  const isAdmin = currentUser?.role === "admin";
  const carIds = carsData.map((car) => car.id);
  const { data: adminRatings } = useQuery({
    queryKey: ["admin-ratings", "car", carIds],
    queryFn: () => getAdminRatings("car", carIds),
    enabled: isAdmin && carIds.length > 0,
  });

  // Pagination is based on the server total
  const totalPages = Math.max(1, Math.ceil(totalCars / ITEMS_PER_PAGE));

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [totalPages, currentPage]);

  const handleFilterChange = (name: keyof CarFilterValues, value: string) => {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setCurrentPage(1);
  };

  const handleDeleteCar = (id: number) => {
    Swal.fire({
      title: t("cars.allCars.delete.confirmTitle"),
      text: t("cars.allCars.delete.confirmMessage"),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: t("cars.allCars.delete.confirmButton"),
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      try {
        await deleteCar(id);
        setCarsData((prev) => prev.filter((car) => car.id !== id));
        Swal.fire({
          title: t("cars.allCars.delete.successTitle"),
          text: t("cars.allCars.delete.successMessage"),
          icon: "success",
        });
      } catch (err) {
        Swal.fire({
          title: t("common.error", "Error"),
          text:
            (err instanceof Error && err.message) ||
            t("cars.allCars.delete.errorMessage", "Failed to delete car. Please try again."),
          icon: "error",
          confirmButtonText: "OK",
        });
      }
    });
  };

  const handleCarAdded = (car: Car) => {
    setCarsData((prev) => [...prev, car]);
  };

  const renderResults = () => {
    // First load: nothing to show yet
    if (loading && carsData.length === 0) {
      return (
        <p className={`py-12 text-center text-lg font-semibold ${fleet.sub}`}>
          {t("cars.allCars.loading")}
        </p>
      );
    }

    if (error) {
      return (
        <div className="py-12 text-center">
          <p className="text-lg font-semibold text-red-500">{error}</p>
          <button
            type="button"
            onClick={() => currentUser && fetchCars(currentUser)}
            className="mt-4 rounded-lg bg-[#E8192C] px-5 py-2 font-semibold text-white"
          >
            {t("cars.allCars.retry")}
          </button>
        </div>
      );
    }

    if (carsData.length === 0) {
      return (
        <div className="py-12 text-center">
          <p className={`mb-2 text-lg font-semibold ${fleet.sub}`}>{t("cars.allCars.empty.title")}</p>
          <p className={`text-sm ${fleet.muted}`}>{t("cars.allCars.empty.message")}</p>
        </div>
      );
    }

    return (
      <>
        <p className={`mb-3 text-sm ${fleet.sub}`}>{t("cars.allCars.results", { count: totalCars })}</p>
        <div
          className={`grid grid-cols-1 gap-3 transition-opacity sm:gap-6 md:grid-cols-2 xl:grid-cols-3 ${
            loading ? "opacity-60" : ""
          }`}
        >
          {carsData.map((car) => (
            <FleetCarCard
              key={car.id}
              car={car}
              isAdmin={isAdmin}
              adminRating={adminRatings?.[car.id]}
              onView={() => navigate(`/dashboard/carInfo/${car.id}`)}
              onEdit={() => navigate(`/dashboard/carInfo/${car.id}?edit=true`)}
              onDelete={() => handleDeleteCar(car.id)}
            />
          ))}
        </div>
        <CarsPagination page={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
      </>
    );
  };

  return (
    <div className="font-['Inter',sans-serif]">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between gap-3 sm:mb-8 sm:items-end">
        <div className="min-w-0">
          <h1 className={`text-2xl font-bold sm:mb-2 sm:text-[1.75rem] ${fleet.heading}`}>
            {t("cars.allCars.title")}
          </h1>
          <p className={`hidden sm:block ${fleet.sub}`}>{t("cars.allCars.subtitle")}</p>
        </div>
        <AddCarDialog onCarAdded={handleCarAdded} />
      </div>

      <CarStatsGrid stats={stats} />

      <CarFiltersBar
        search={searchTerm}
        onSearchChange={setSearchTerm}
        filters={filters}
        onFilterChange={handleFilterChange}
      />

      {renderResults()}
    </div>
  );
};

export default AllCars;
