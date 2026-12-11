import { useEffect, useState } from 'react';
import {
  fetchDistricts,
  fetchNeighborhoods,
  fetchProvinces,
} from '../../api/locations';
import type { LocationOption } from '../../types';

function buildLocationOptions(items: LocationOption[], current: string) {
  const opts = items.map((item) => ({ value: item.name, label: item.name }));
  if (current && !opts.some((o) => o.value === current)) {
    opts.unshift({ value: current, label: current });
  }
  return opts;
}

export function useLocationCascade() {
  const [city, setCity] = useState('Ankara');
  const [district, setDistrict] = useState('Çankaya');
  const [neighborhood, setNeighborhood] = useState('Kızılırmak Mah.');
  const [provinces, setProvinces] = useState<LocationOption[]>([]);
  const [districts, setDistricts] = useState<LocationOption[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<LocationOption[]>([]);

  useEffect(() => {
    void fetchProvinces()
      .then((res) => setProvinces(res.provinces))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!city || provinces.length === 0) {
      setDistricts([]);
      return;
    }
    const matched = provinces.find(
      (p) =>
        p.name.toLocaleLowerCase('tr-TR') === city.toLocaleLowerCase('tr-TR'),
    );
    if (!matched) {
      setDistricts([]);
      return;
    }
    let active = true;
    void fetchDistricts(matched.id)
      .then((res) => {
        if (active) setDistricts(res.districts);
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    return () => {
      active = false;
    };
  }, [provinces, city]);

  useEffect(() => {
    if (!district || districts.length === 0) {
      setNeighborhoods([]);
      return;
    }
    const matched = districts.find(
      (d) =>
        d.name.toLocaleLowerCase('tr-TR') ===
        district.toLocaleLowerCase('tr-TR'),
    );
    if (!matched) {
      setNeighborhoods([]);
      return;
    }
    let active = true;
    void fetchNeighborhoods(matched.id)
      .then((res) => {
        if (active) setNeighborhoods(res.neighborhoods);
      })
      .catch(() => {
        if (active) setNeighborhoods([]);
      });
    return () => {
      active = false;
    };
  }, [districts, district]);

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    setDistrict('');
    setNeighborhood('');
    setDistricts([]);
    setNeighborhoods([]);
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    setNeighborhood('');
    setNeighborhoods([]);
  };

  return {
    city,
    setCity,
    district,
    setDistrict,
    neighborhood,
    setNeighborhood,
    provinceOptions: buildLocationOptions(provinces, city),
    districtOptions: buildLocationOptions(districts, district),
    neighborhoodOptions: buildLocationOptions(neighborhoods, neighborhood),
    handleCityChange,
    handleDistrictChange,
  };
}
