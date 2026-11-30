/** Select filters of the fleet list ("all" = not filtered). */
export interface CarFilterValues {
  status: string;
  type: string;
  transmission: string;
}

export const DEFAULT_CAR_FILTERS: CarFilterValues = {
  status: "all",
  type: "all",
  transmission: "all",
};
