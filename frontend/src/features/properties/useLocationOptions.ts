import { useEffect, useState } from 'react';
import {
  fetchDistricts,
  fetchNeighborhoods,
  fetchProvinces,
} from '../../api/locations';
import type { LocationOption } from '../../types';

export function useLocationOptions(city: string, district: string) {
  const [provinces, setProvinces] = useState<LocationOption[]>([]);
  const [districts, setDistricts] = useState<LocationOption[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<LocationOption[]>([]);

  useEffect(() => {
    void fetchProvinces()
      .then((res) => setProvinces(res.provinces))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const found = provinces.find((p) => p.name === city);
    if (!found) {
      setDistricts([]);
      return;
    }
    void fetchDistricts(found.id)
      .then((res) => setDistricts(res.districts))
      .catch(() => {});
  }, [city, provinces]);

  useEffect(() => {
    const found = districts.find((d) => d.name === district);
    if (!found) {
      setNeighborhoods([]);
      return;
    }
    void fetchNeighborhoods(found.id)
      .then((res) => setNeighborhoods(res.neighborhoods))
      .catch(() => {});
  }, [district, districts]);

  return {
    provinces,
    districts,
    neighborhoods,
    setNeighborhoods,
  };
}
