"""FastAPI OpenAPI şema sözleşmesi, router kayıtları ve seed modülü doğrulama testleri."""

from __future__ import annotations

from fastapi.testclient import TestClient

import app.main as main_module
from app.main import app
from app.seed import init_db_and_seed

EXPECTED_API_ENDPOINTS: set[tuple[str, str]] = {
    # Sistem & Sağlık
    ("GET", "/api/health"),
    ("POST", "/api/system/seed"),
    ("GET", "/api/system/overview"),
    # Doğrulama & Kimlik
    ("POST", "/api/verify/ttbs"),
    ("POST", "/api/verify/tc"),
    ("POST", "/api/auth/register"),
    ("POST", "/api/auth/verify-email"),
    ("POST", "/api/auth/resend-verification"),
    ("POST", "/api/auth/login"),
    ("POST", "/api/auth/forgot-password"),
    ("POST", "/api/auth/reset-password"),
    ("GET", "/api/auth/users"),
    ("PUT", "/api/auth/profile/{user_id}"),
    # Emlak Ofisleri & Danışmanlar & Satış Başvuruları & Ofis Yorumları
    ("GET", "/api/agencies"),
    ("GET", "/api/agencies/{agency_id}"),
    ("PUT", "/api/agencies/{agency_id}"),
    ("GET", "/api/agencies/{agency_id}/sell-requests"),
    ("POST", "/api/agencies/{agency_id}/sell-requests"),
    ("POST", "/api/agencies/{agency_id}/sell-requests/{customer_id}/approve"),
    ("POST", "/api/agencies/{agency_id}/sell-requests/{customer_id}/reject"),
    ("POST", "/api/agencies/{agency_id}/advisors"),
    ("GET", "/api/agencies/{agency_id}/advisors"),
    ("DELETE", "/api/agencies/{agency_id}/advisors/{advisor_user_id}"),
    ("PUT", "/api/agencies/{agency_id}/working-hours"),
    ("GET", "/api/agencies/{agency_id}/reviews"),
    # Müşteriler & Talep Eşleştirme
    ("GET", "/api/customers"),
    ("POST", "/api/customers"),
    ("GET", "/api/customers/{customer_id}"),
    ("PUT", "/api/customers/{customer_id}"),
    ("DELETE", "/api/customers/{customer_id}"),
    ("GET", "/api/customers/{customer_id}/matches"),
    # İlanlar, Yazıcı Çıktısı & Yapay Zeka Öneri
    ("GET", "/api/properties"),
    ("POST", "/api/properties"),
    ("GET", "/api/properties/bulk-print-sheet"),
    ("GET", "/api/properties/{property_id}/info-sheet"),
    ("GET", "/api/properties/{property_id}/print-sheet"),
    ("GET", "/api/properties/{property_id}"),
    ("PUT", "/api/properties/{property_id}"),
    ("PATCH", "/api/properties/{property_id}/status"),
    ("POST", "/api/properties/ai-recommend"),
    # Favoriler
    ("GET", "/api/favorites"),
    ("POST", "/api/favorites"),
    ("DELETE", "/api/favorites/{property_id}"),
    # Randevular & Kapalı Saatler
    ("GET", "/api/appointments/calendar"),
    ("GET", "/api/appointments/blocked-slots"),
    ("POST", "/api/appointments/blocked-slots"),
    ("DELETE", "/api/appointments/blocked-slots/{slot_id}"),
    ("POST", "/api/appointments"),
    ("POST", "/api/appointments/{appointment_id}/approve"),
    ("POST", "/api/appointments/{appointment_id}/cancel"),
    ("GET", "/api/appointments/cancelled-pending"),
    ("POST", "/api/appointments/{appointment_id}/dismiss-cancel-notice"),
    ("GET", "/api/appointments/property-access"),
    ("PATCH", "/api/appointments/{appointment_id}"),
    # Değerlendirmeler
    ("GET", "/api/reviews/pending"),
    ("POST", "/api/reviews"),
    ("POST", "/api/reviews/dismiss"),
    # Uygulama İçi Mesajlaşma
    ("GET", "/api/chat/threads"),
    ("POST", "/api/chat/threads"),
    ("GET", "/api/chat/threads/{thread_id}/messages"),
    ("POST", "/api/chat/threads/{thread_id}/messages"),
    # Konum Servisi
    ("GET", "/api/locations/provinces"),
    ("GET", "/api/locations/districts"),
    ("GET", "/api/locations/neighborhoods"),
    # Dosya Yükleme
    ("POST", "/api/uploads/register-logo"),
    ("POST", "/api/uploads/logo"),
    ("POST", "/api/uploads/property-image"),
    ("POST", "/api/uploads/register-avatar"),
    ("POST", "/api/uploads/avatar"),
}

HTTP_METHODS = {"get", "post", "put", "patch", "delete", "options", "head"}


def _collect_openapi_endpoints() -> set[tuple[str, str]]:
    schema = app.openapi()
    endpoints: set[tuple[str, str]] = set()
    for path, path_item in schema.get("paths", {}).items():
        for method in path_item.keys():
            if method.lower() in HTTP_METHODS:
                endpoints.add((method.upper(), path))
    return endpoints


class TestApiContracts:
    """Tüm 69 REST uç noktasının OpenAPI sözleşmesi ve çekirdek dışa aktarım testleri."""

    def test_expected_endpoint_catalog_has_exact_69_operations(self) -> None:
        assert len(EXPECTED_API_ENDPOINTS) == 69

    def test_openapi_schema_exposes_all_69_endpoints(self) -> None:
        actual = _collect_openapi_endpoints()
        missing = EXPECTED_API_ENDPOINTS - actual
        extra = actual - EXPECTED_API_ENDPOINTS
        assert not missing, f"Eksik API uç noktaları: {sorted(missing)}"
        assert not extra, f"Beklenmeyen API uç noktaları: {sorted(extra)}"
        assert len(actual) == 69

    def test_route_group_prefixes_present(self) -> None:
        actual_paths = {path for _, path in _collect_openapi_endpoints()}
        required_prefixes = (
            "/api/auth/",
            "/api/verify/",
            "/api/agencies",
            "/api/customers",
            "/api/properties",
            "/api/favorites",
            "/api/appointments",
            "/api/reviews",
            "/api/chat/",
            "/api/locations/",
            "/api/uploads/",
            "/api/system/",
        )
        for prefix in required_prefixes:
            assert any(p.startswith(prefix) for p in actual_paths), (
                f"'{prefix}' ön eki için uç nokta bulunamadı."
            )
        assert "/api/health" in actual_paths

    def test_app_metadata_and_uploads_mount(self) -> None:
        assert app.title
        assert app.version
        mount_paths = {getattr(r, "path", None) for r in app.routes}
        assert "/uploads" in mount_paths

    def test_seed_entrypoint_importable(self) -> None:
        assert callable(init_db_and_seed)

    def test_offline_health_and_tc_verify_endpoints(self, monkeypatch) -> None:
        monkeypatch.setattr(
            main_module,
            "check_database_connection",
            lambda: (False, "offline test"),
        )
        client = TestClient(app)

        health_resp = client.get("/api/health")
        assert health_resp.status_code == 200
        health_data = health_resp.json()
        assert health_data["status"] == "ok"
        assert health_data["project"] == "gib-e-emlak"
        assert "database" in health_data

        ok_tc = client.post("/api/verify/tc", json={"tc_identity_no": "14567890112"})
        assert ok_tc.status_code == 200
        assert ok_tc.json()["is_valid"] is True
        assert "145******12" in ok_tc.json()["message"]

        bad_tc = client.post("/api/verify/tc", json={"tc_identity_no": "01234567891"})
        assert bad_tc.status_code == 200
        assert bad_tc.json()["is_valid"] is False
