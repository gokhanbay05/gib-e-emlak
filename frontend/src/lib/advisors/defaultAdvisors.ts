export interface AgencyAdvisor {
  id: number;
  agency_id: number;
  full_name: string;
  title: string;
  phone: string;
  avatar_url: string;
  experience_years: number;
  specialty: string;
  is_founder?: boolean;
  can_manage_office: boolean;
}

export interface AgencyLike {
  id?: number;
  authorized_person?: string | null;
  phone?: string | null;
  mobile_phone?: string | null;
  logo_url?: string | null;
  ttbs_status?: 'APPROVED' | 'PENDING_APPROVAL' | null;
  is_ttbs_verified?: boolean;
  advisors?: AgencyAdvisor[];
}

export const DEFAULT_ADVISORS: AgencyAdvisor[] = [
  // Agency 1: Başkent Vizyon Gayrimenkul A.Ş.
  {
    id: 101,
    agency_id: 1,
    full_name: 'Selim Karahan',
    title: 'Şirket Yetkilisi & Sorumlu Emlak Danışmanı',
    phone: '0 (532) 411 22 33',
    avatar_url:
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=240&q=80',
    experience_years: 14,
    specialty: 'Lüks Konut & Ticari Portföy',
    is_founder: true,
    can_manage_office: true,
  },
  {
    id: 102,
    agency_id: 1,
    full_name: 'Aysun Malbora',
    title: 'Kıdemli Gayrimenkul Danışmanı',
    phone: '0 (533) 618 44 19',
    avatar_url:
      'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=240&q=80',
    experience_years: 8,
    specialty: 'Çankaya & İncek Konut Uzmanı',
    can_manage_office: false,
  },
  {
    id: 103,
    agency_id: 1,
    full_name: 'Bektaş Aras',
    title: 'Gayrimenkul Danışmanı',
    phone: '0 (542) 309 71 82',
    avatar_url:
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=240&q=80',
    experience_years: 6,
    specialty: 'Rezidans & Yatırımlık Daire',
    can_manage_office: false,
  },
  {
    id: 104,
    agency_id: 1,
    full_name: 'Elif Sarıoğlu',
    title: 'Gayrimenkul Danışmanı',
    phone: '0 (530) 842 15 60',
    avatar_url:
      'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=240&q=80',
    experience_years: 5,
    specialty: 'Kiralık Konut & Villa',
    can_manage_office: false,
  },
  // Agency 2: Boğaziçi Prestij Emlak Danışmanlık
  {
    id: 201,
    agency_id: 2,
    full_name: 'Ayşe Demirci',
    title: 'Şirket Yetkilisi & Sorumlu Emlak Danışmanı',
    phone: '0 (544) 355 40 50',
    avatar_url:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
    experience_years: 16,
    specialty: 'Boğaz Hattı & Lüks Villa',
    is_founder: true,
    can_manage_office: true,
  },
  {
    id: 202,
    agency_id: 2,
    full_name: 'Murat Soylu',
    title: 'Kıdemli Gayrimenkul Danışmanı',
    phone: '0 (532) 780 90 12',
    avatar_url:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80',
    experience_years: 9,
    specialty: 'Kadıköy & Ataşehir Rezidans',
    can_manage_office: false,
  },
  {
    id: 203,
    agency_id: 2,
    full_name: 'Bülent Karaaslan',
    title: 'Gayrimenkul Danışmanı',
    phone: '0 (544) 215 63 40',
    avatar_url:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=80',
    experience_years: 7,
    specialty: 'Ticari Ofis & Plaza',
    can_manage_office: false,
  },
  // Agency 3: EgeKıyı Gayrimenkul Yatırım
  {
    id: 301,
    agency_id: 3,
    full_name: 'Kerem Aksoy',
    title: 'Şirket Yetkilisi & Sorumlu Emlak Danışmanı',
    phone: '0 (532) 640 35 10',
    avatar_url:
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=240&q=80',
    experience_years: 11,
    specialty: 'Karşıyaka & Çeşme Konut',
    is_founder: true,
    can_manage_office: true,
  },
  {
    id: 302,
    agency_id: 3,
    full_name: 'Deniz Yılmazer',
    title: 'Gayrimenkul Danışmanı',
    phone: '0 (535) 412 35 88',
    avatar_url:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
    experience_years: 6,
    specialty: 'Bornova & Antalya Yatırım',
    can_manage_office: false,
  },
];
