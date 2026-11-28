from pydantic import BaseModel, Field


class CustomerDemandSchema(BaseModel):
    property_type: str | None = None
    min_budget: float | None = None
    max_budget: float | None = None
    city: str | None = None
    district: str | None = None
    room_count: str | None = None
    extra_notes: str | None = None


class CustomerCreateRequest(BaseModel):
    agency_id: int = Field(..., description="Bağlı Emlak İşletmesi ID")
    first_name: str = Field(..., description="Müşteri Adı")
    last_name: str = Field(..., description="Müşteri Soyadı")
    mobile_phone: str = Field(..., description="Cep Telefonu (Zorunlu)")
    home_phone: str | None = Field(default=None, description="Ev Telefonu (Opsiyonel)")
    email: str | None = Field(default=None, description="E-posta Adresi")
    tc_identity_no: str | None = Field(default=None, description="11 Haneli T.C. Kimlik No")
    customer_type: str = Field(
        default="ALICI",
        description="Ana Müşteri Tipi: ALICI | SATICI | KIRALAYAN | KIRACI",
    )
    customer_types: list[str] | None = Field(
        default=None,
        description="BR-2.2 Çoklu Müşteri Tipleri listesi",
    )
    demand: CustomerDemandSchema | None = Field(
        default=None,
        description="Alıcı/Kiracı talep kriterleri (Modül 2 AI Eşleştirme)",
    )
    notes: str | None = Field(default=None, description="Müşteri Notu / Açıklama")


class CustomerUpdateRequest(BaseModel):
    first_name: str = Field(..., description="Müşteri Adı")
    last_name: str = Field(..., description="Müşteri Soyadı")
    mobile_phone: str = Field(..., description="Cep Telefonu (Zorunlu)")
    home_phone: str | None = Field(default=None, description="Ev Telefonu (Opsiyonel)")
    email: str | None = Field(default=None, description="E-posta Adresi")
    tc_identity_no: str | None = Field(default=None, description="11 Haneli T.C. Kimlik No")
    customer_type: str = Field(
        default="ALICI",
        description="Ana Müşteri Tipi: ALICI | SATICI | KIRALAYAN | KIRACI",
    )
    customer_types: list[str] | None = Field(
        default=None,
        description="BR-2.2 Çoklu Müşteri Tipleri listesi",
    )
    demand: CustomerDemandSchema | None = Field(
        default=None,
        description="Alıcı/Kiracı talep kriterleri (Modül 2 AI Eşleştirme)",
    )
    notes: str | None = Field(default=None, description="Müşteri Notu / Açıklama")
