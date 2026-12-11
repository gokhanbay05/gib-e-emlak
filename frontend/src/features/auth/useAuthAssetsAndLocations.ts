import React, { useEffect, useRef, useState } from 'react';
import { uploadAgencyLogo } from '../../api/agencies';
import { uploadRegisterAvatar } from '../../api/auth';
import {
  fetchDistricts,
  fetchNeighborhoods,
  fetchProvinces,
} from '../../api/locations';
import type { LocationOption } from '../../types';

export function useAuthAssetsAndLocations() {
  const [regAvatarUrl, setRegAvatarUrl] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  const [city, setCity] = useState('Ankara');
  const [district, setDistrict] = useState('Çankaya');
  const [neighborhood, setNeighborhood] = useState('Kızılırmak Mah.');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const logoFileRef = useRef<HTMLInputElement | null>(null);

  const [provinces, setProvinces] = useState<LocationOption[]>([]);
  const [districts, setDistricts] = useState<LocationOption[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<LocationOption[]>([]);

  useEffect(() => {
    void fetchProvinces().then((res) => setProvinces(res.provinces)).catch(() => {});
  }, []);

  useEffect(() => {
    const found = provinces.find((p) => p.name === city);
    if (!found) {
      setDistricts([]);
      return;
    }
    void fetchDistricts(found.id).then((res) => setDistricts(res.districts)).catch(() => {});
  }, [city, provinces]);

  useEffect(() => {
    const found = districts.find((d) => d.name === district);
    if (!found) {
      setNeighborhoods([]);
      return;
    }
    void fetchNeighborhoods(found.id).then((res) => setNeighborhoods(res.neighborhoods)).catch(() => {});
  }, [district, districts]);

  const handleRegisterAvatarChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError(null);
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      setAvatarError('Yalnızca PNG, JPG veya WEBP yüklenebilir.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('Profil fotoğrafı en fazla 2 MB olabilir.');
      return;
    }
    setAvatarUploading(true);
    try {
      const uploaded = await uploadRegisterAvatar(file);
      setRegAvatarUrl(uploaded.url);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Fotoğraf yüklenemedi.');
    } finally {
      setAvatarUploading(false);
      e.target.value = '';
    }
  };

  const handleRegisterLogoChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);

    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      setLogoError('Ofis logosu yalnızca PNG veya JPG formatında olabilir.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      setLogoError(`Logo boyutu en fazla 2 MB olabilir (Seçilen: ${mb} MB).`);
      return;
    }

    setLogoUploading(true);
    try {
      const res = await uploadAgencyLogo(file, true);
      setLogoUrl(res.url);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Logo yüklenemedi.');
    } finally {
      setLogoUploading(false);
    }
  };

  return {
    regAvatarUrl,
    setRegAvatarUrl,
    avatarUploading,
    avatarError,
    avatarFileRef,
    city,
    setCity,
    district,
    setDistrict,
    neighborhood,
    setNeighborhood,
    logoUrl,
    setLogoUrl,
    logoUploading,
    logoError,
    setLogoError,
    logoFileRef,
    provinces,
    districts,
    setDistricts,
    neighborhoods,
    setNeighborhoods,
    handleRegisterAvatarChange,
    handleRegisterLogoChange,
  };
}
