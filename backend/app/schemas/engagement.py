from pydantic import BaseModel, Field


class ReviewCreateRequest(BaseModel):
    """Tamamlanan randevu için müşteri değerlendirme ve yorum isteği."""

    appointment_id: int | None = Field(default=None, description="Randevu ID")
    rating: int | None = Field(default=5, description="1 ile 5 arası puan")
    comment: str | None = Field(default="", description="Değerlendirme yorumu")


class ReviewDismissRequest(BaseModel):
    """Müşterinin değerlendirme hatırlatıcısını kapatma isteği."""

    appointment_id: int | None = Field(default=0, description="Randevu ID")


class ChatThreadEnsureRequest(BaseModel):
    """Danışman-müşteri sohbet odası açma veya mevcut odayı getirme isteği."""

    agency_id: int | None = Field(default=1, description="Emlak Ofisi ID")
    customer_id: int | None = Field(default=0, description="Müşteri ID")
    property_id: int | None = Field(default=None, description="İlan ID")
    advisor_name: str | None = Field(default="Selim Karahan", description="Danışman Adı")


class ChatMessageCreateRequest(BaseModel):
    """Sohbet odasına yeni mesaj gönderme isteği."""

    content: str | None = Field(default="", description="Mesaj içeriği")
    sender_avatar: str | None = Field(default=None, description="Gönderen avatar URL")
