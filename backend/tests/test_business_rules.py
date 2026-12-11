"""İş kuralları testleri: Mülk doğrulama, Müşteri CRM/AI eşleştirme ve Randevu saat kuralları."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi import HTTPException

from app.constants.property_constants import DEFAULT_PROPERTY_FEATURES
from app.models import Agency, Appointment, Customer, Property, User
from app.schemas.customer import CustomerDemandSchema
from app.schemas.property import PropertyCreateRequest
from app.services.appointment_serializer import (
    ISTANBUL_TZ,
    ensure_utc,
    parse_iso_date,
    serialize_appointment,
)
from app.services.customer_matching_service import match_customer_to_properties
from app.services.customer_validator import (
    assert_customer_access,
    validate_customer_fields,
)
from app.services.property_ai_service import (
    _extract_search_criteria,
    recommend_properties,
)
from app.services.property_serializer import parse_property_features
from app.services.property_validator import (
    build_new_property_record,
    validate_and_resolve_property,
    validate_property_status_transition,
)


def _seed_agency_and_users(db_session) -> tuple[Agency, User, Customer, Customer]:
    agency = Agency(
        name="Başkent Gayrimenkul",
        authorized_person="Selim Karahan",
        city="Ankara",
        district="Çankaya",
        neighborhood="Ayrancı Mah.",
        address="Atatürk Bulvarı No:12 Çankaya / Ankara",
        phone="0 (312) 444 10 10",
        ttbs_document_no="0609412",
    )
    db_session.add(agency)
    db_session.flush()

    agent_user = User(
        full_name="Selim Karahan",
        email="selim@baskent.test",
        password_hash="x",
        phone="0 (532) 111 22 33",
        role="AGENT",
        agency_id=agency.id,
    )
    seller = Customer(
        agency_id=agency.id,
        first_name="Ahmet",
        last_name="Yılmaz",
        mobile_phone="0 (533) 222 33 44",
        tc_identity_no="14567890112",
        is_tc_verified=True,
        customer_type="SATICI",
        customer_types="SATICI",
    )
    buyer = Customer(
        agency_id=agency.id,
        first_name="Ayşe",
        last_name="Demir",
        mobile_phone="0 (534) 333 44 55",
        customer_type="ALICI",
        customer_types="ALICI",
    )
    db_session.add_all([agent_user, seller, buyer])
    db_session.commit()
    return agency, agent_user, seller, buyer


def _make_property_payload(
    agency_id: int, owner_id: int, **overrides
) -> PropertyCreateRequest:
    base = {
        "agency_id": agency_id,
        "owner_customer_id": owner_id,
        "owner_tc_identity_no": "14567890112",
        "title": "Çankaya Ayrancı Ferah 3+1 Satılık Daire",
        "listing_type": "SATILIK",
        "property_type": "DAIRE",
        "gross_sqm": 140,
        "net_sqm": 120,
        "room_count": "3+1",
        "floor_number": 3,
        "building_floors": 5,
        "heating_type": "DOGALGAZ_KOMBI",
        "price": 5_500_000,
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Ayrancı Mah.",
        "address_detail": "Hoşdere Caddesi No:45/6 Çankaya",
        "agent_description": (
            "Güneş gören, metro ve toplu ulaşıma yürüme mesafesinde, "
            "geniş balkonlu bakımlı satılık daire."
        ),
        "status": "AKTIF",
        "images": ["https://example.com/photo1.jpg"],
    }
    base.update(overrides)
    return PropertyCreateRequest(**base)


class TestPropertyValidationRules:
    """BR-03, BR-04 ve ilan alan/durum doğrulama kuralları."""

    def test_valid_active_property_passes(self, db_session) -> None:
        agency, agent, seller, _ = _seed_agency_and_users(db_session)
        payload = _make_property_payload(agency.id, seller.id)
        owner, cleaned_tc, tc_ok, images = validate_and_resolve_property(
            payload, agency.id, db_session
        )
        assert owner.id == seller.id
        assert cleaned_tc == "14567890112"
        assert tc_ok is True
        assert images == ["https://example.com/photo1.jpg"]

        prop = build_new_property_record(
            payload=payload,
            owner=owner,
            tc_verified=tc_ok,
            cleaned_images=images,
            current_user=agent,
            db=db_session,
        )
        assert prop.id is not None
        assert prop.status == "AKTIF"

    def test_net_sqm_cannot_exceed_gross_sqm(self, db_session) -> None:
        agency, _, seller, _ = _seed_agency_and_users(db_session)
        payload = _make_property_payload(
            agency.id, seller.id, gross_sqm=100, net_sqm=110
        )
        with pytest.raises(HTTPException) as exc_info:
            validate_and_resolve_property(payload, agency.id, db_session)
        assert exc_info.value.status_code == 400
        assert "net_sqm" in exc_info.value.detail["field_errors"]

    @pytest.mark.parametrize("floor_num", [-3, 0, 5])
    def test_valid_floor_bounds_for_apartment(
        self, db_session, floor_num: int
    ) -> None:
        agency, _, seller, _ = _seed_agency_and_users(db_session)
        payload = _make_property_payload(
            agency.id, seller.id, floor_number=floor_num, building_floors=5
        )
        owner, _, _, _ = validate_and_resolve_property(payload, agency.id, db_session)
        assert owner.id == seller.id

    @pytest.mark.parametrize(
        ("floor_num", "building_floors", "expected_field"),
        [
            (-4, 5, "floor_number"),
            (6, 5, "floor_number"),
            (1, 0, "building_floors"),
        ],
    )
    def test_invalid_floor_bounds_for_apartment(
        self, db_session, floor_num: int, building_floors: int, expected_field: str
    ) -> None:
        agency, _, seller, _ = _seed_agency_and_users(db_session)
        payload = _make_property_payload(
            agency.id,
            seller.id,
            floor_number=floor_num,
            building_floors=building_floors,
        )
        with pytest.raises(HTTPException) as exc_info:
            validate_and_resolve_property(payload, agency.id, db_session)
        assert exc_info.value.status_code == 400
        assert expected_field in exc_info.value.detail["field_errors"]

    def test_draft_vs_active_photo_title_description_and_tc_rules(
        self, db_session
    ) -> None:
        agency, _, _, _ = _seed_agency_and_users(db_session)
        unverified_seller = Customer(
            agency_id=agency.id,
            first_name="Veli",
            last_name="Kaya",
            mobile_phone="0 (535) 999 88 77",
            tc_identity_no=None,
            is_tc_verified=False,
            customer_type="SATICI",
            customer_types="SATICI",
        )
        db_session.add(unverified_seller)
        db_session.commit()

        # Taslak: 5 karakter başlık, 10 karakter açıklama, 0 fotoğraf ve TC olmadan geçer
        draft_payload = _make_property_payload(
            agency.id,
            unverified_seller.id,
            owner_tc_identity_no=None,
            status="TASLAK",
            title="Kısa5",
            agent_description="10karakter",
            images=[],
            image_url=None,
        )
        _, cleaned_tc, tc_ok, images = validate_and_resolve_property(
            draft_payload, agency.id, db_session
        )
        assert cleaned_tc is None
        assert tc_ok is False
        assert images == []

        # Aktif: aynı verilerle title, agent_description, images ve owner_tc_identity_no reddedilir
        active_payload = _make_property_payload(
            agency.id,
            unverified_seller.id,
            owner_tc_identity_no=None,
            status="AKTIF",
            title="Kısa5",
            agent_description="10karakter",
            images=[],
            image_url=None,
        )
        with pytest.raises(HTTPException) as exc_info:
            validate_and_resolve_property(active_payload, agency.id, db_session)
        errs = exc_info.value.detail["field_errors"]
        assert "owner_tc_identity_no" in errs
        assert "title" in errs
        assert "agent_description" in errs
        assert "images" in errs

    def test_max_20_images_limit(self, db_session) -> None:
        agency, _, seller, _ = _seed_agency_and_users(db_session)
        payload = _make_property_payload(
            agency.id,
            seller.id,
            images=[f"https://example.com/img_{i}.jpg" for i in range(21)],
        )
        with pytest.raises(HTTPException) as exc_info:
            validate_and_resolve_property(payload, agency.id, db_session)
        assert "images" in exc_info.value.detail["field_errors"]

    def test_arsa_allows_empty_room_zero_floor_and_uses_arsa_features(
        self, db_session
    ) -> None:
        agency, _, seller, _ = _seed_agency_and_users(db_session)
        arsa_payload = _make_property_payload(
            agency.id,
            seller.id,
            property_type="ARSA",
            room_count="",
            floor_number=0,
            building_floors=0,
            gross_sqm=500,
            net_sqm=500,
        )
        owner, _, _, _ = validate_and_resolve_property(
            arsa_payload, agency.id, db_session
        )
        assert owner.id == seller.id

        # Arsa negatif kat reddeder
        bad_arsa = _make_property_payload(
            agency.id,
            seller.id,
            property_type="ARSA",
            room_count="-",
            floor_number=-1,
            building_floors=0,
        )
        with pytest.raises(HTTPException) as exc_info:
            validate_and_resolve_property(bad_arsa, agency.id, db_session)
        assert "floor_number" in exc_info.value.detail["field_errors"]

        # parse_property_features ARSA için konut özelliklerini devre dışı bırakır
        arsa_model = Property(
            agency_id=agency.id,
            owner_customer_id=seller.id,
            title="İmarlı Arsa",
            listing_type="SATILIK",
            property_type="ARSA",
            gross_sqm=500,
            net_sqm=500,
            room_count="-",
            floor_number=0,
            building_floors=0,
            heating_type="SOBA",
            price=3_000_000,
            city="Ankara",
            district="Gölbaşı",
            neighborhood="İncek Mah.",
            address_detail="İncek Bulvarı",
            agent_description="Yatırımlık imarlı arsa.",
            features_json=None,
        )
        arsa_features = parse_property_features(arsa_model)
        assert arsa_features == [
            "Müstakil Tapulu",
            "İmarlı Parsel",
            "Yola Cepheli",
            "Altyapısı Hazır",
        ]
        assert arsa_features != DEFAULT_PROPERTY_FEATURES

    def test_buyer_cannot_be_property_owner(self, db_session) -> None:
        agency, _, _, buyer = _seed_agency_and_users(db_session)
        payload = _make_property_payload(agency.id, buyer.id)
        with pytest.raises(HTTPException) as exc_info:
            validate_and_resolve_property(payload, agency.id, db_session)
        assert "owner_customer_id" in exc_info.value.detail["field_errors"]

    def test_status_transitions_satilik_vs_kiralik(self, db_session) -> None:
        agency, _, seller, _ = _seed_agency_and_users(db_session)
        satilik_prop = Property(
            agency_id=agency.id,
            owner_customer_id=seller.id,
            title="Satılık Daire",
            listing_type="SATILIK",
            property_type="DAIRE",
            gross_sqm=120,
            net_sqm=100,
            room_count="3+1",
            floor_number=2,
            building_floors=4,
            heating_type="DOGALGAZ_KOMBI",
            price=4_000_000,
            city="Ankara",
            district="Çankaya",
            neighborhood="Ayrancı Mah.",
            address_detail="Ayrancı Cad.",
            agent_description="Açıklama " * 8,
            status="TASLAK",
            is_owner_id_verified=False,
            image_url=None,
            images_json=None,
        )
        validate_property_status_transition(satilik_prop, "SATILDI")
        with pytest.raises(HTTPException):
            validate_property_status_transition(satilik_prop, "KIRALANDI")
        # Doğrulanmamış kimlik ve fotoğrafsız taslak AKTIF olamaz
        with pytest.raises(HTTPException):
            validate_property_status_transition(satilik_prop, "AKTIF")

        satilik_prop.is_owner_id_verified = True
        with pytest.raises(HTTPException):
            validate_property_status_transition(satilik_prop, "AKTIF")

        satilik_prop.image_url = "https://example.com/a.jpg"
        validate_property_status_transition(satilik_prop, "AKTIF")

        kiralik_prop = Property(
            agency_id=agency.id,
            owner_customer_id=seller.id,
            title="Kiralık Daire",
            listing_type="KIRALIK",
            property_type="DAIRE",
            gross_sqm=95,
            net_sqm=80,
            room_count="2+1",
            floor_number=1,
            building_floors=4,
            heating_type="DOGALGAZ_KOMBI",
            price=25_000,
            city="Ankara",
            district="Çankaya",
            neighborhood="Ayrancı Mah.",
            address_detail="Ayrancı Cad.",
            agent_description="Açıklama " * 8,
            status="AKTIF",
            is_owner_id_verified=True,
            image_url="https://example.com/k.jpg",
        )
        validate_property_status_transition(kiralik_prop, "KIRALANDI")
        with pytest.raises(HTTPException):
            validate_property_status_transition(kiralik_prop, "SATILDI")


class TestPropertyAiRecommendations:
    """Doğal dil kriter çıkarımı ve çevrimdışı semantik öneri motoru testleri."""

    def test_extract_search_criteria_and_exclusions(self) -> None:
        criteria, detected = _extract_search_criteria(
            "ankara cankaya 3+1 satilik 6.5 milyon metro yakin", set()
        )
        assert detected["listing_type"] == "SATILIK"
        assert detected["city"] == "Ankara"
        assert detected["district"] == "Çankaya"
        assert detected["room"] == "3+1"
        assert detected["max_price"] == 6_500_000.0
        assert {c["key"] for c in criteria} == {
            "listing_type",
            "city",
            "district",
            "room_count",
            "max_price",
        }

        filtered, detected_excluded = _extract_search_criteria(
            "ankara cankaya 3+1 satilik", {"city", "room_count"}
        )
        assert detected_excluded["city"] is None
        assert detected_excluded["room"] is None
        assert {c["key"] for c in filtered} == {"listing_type", "district"}

    def test_recommend_properties_validation_and_offline_scoring(
        self, db_session
    ) -> None:
        agency, agent, seller, _ = _seed_agency_and_users(db_session)
        p1 = build_new_property_record(
            payload=_make_property_payload(agency.id, seller.id),
            owner=seller,
            tc_verified=True,
            cleaned_images=["https://example.com/1.jpg"],
            current_user=agent,
            db=db_session,
        )
        p2 = build_new_property_record(
            payload=_make_property_payload(
                agency.id,
                seller.id,
                listing_type="KIRALIK",
                room_count="1+1",
                price=20_000,
                city="İzmir",
                district="Bornova",
                neighborhood="Özkanlar Mah.",
                title="Bornova Özkanlar 1+1 Kiralık Daire",
            ),
            owner=seller,
            tc_verified=True,
            cleaned_images=["https://example.com/2.jpg"],
            current_user=agent,
            db=db_session,
        )
        db_session.commit()

        with pytest.raises(HTTPException) as short_exc:
            recommend_properties({"prompt": "kısa"}, db_session)
        assert short_exc.value.status_code == 400

        with pytest.raises(HTTPException) as long_exc:
            recommend_properties({"prompt": "a" * 301}, db_session)
        assert long_exc.value.status_code == 400

        exact_res = recommend_properties(
            {"prompt": "Ankara Çankaya 3+1 satılık 6 milyon metroya yakın"},
            db_session,
        )
        assert exact_res["is_exact_match"] is True
        assert exact_res["message"] is None
        assert exact_res["recommendations"][0]["property"]["id"] == p1.id

        vague_res = recommend_properties(
            {"prompt": "sessiz huzurlu güzel manzaralı bir yer arıyorum"},
            db_session,
        )
        assert vague_res["is_exact_match"] is False
        assert vague_res["message"] is not None
        assert len(vague_res["recommendations"]) == 2
        assert {r["property"]["id"] for r in vague_res["recommendations"]} == {
            p1.id,
            p2.id,
        }


class TestCustomerValidationAndMatching:
    """BR-2.x müşteri doğrulama, telefon tekilliği ve AI talep eşleştirme testleri."""

    def test_seller_requires_tc_while_buyer_does_not(self, db_session) -> None:
        agency, _, _, _ = _seed_agency_and_users(db_session)

        buyer_clean = validate_customer_fields(
            first_name="Mehmet",
            last_name="Can",
            mobile_phone="05351112233",
            home_phone=None,
            email="Mehmet@Example.com",
            tc_identity_no=None,
            customer_type="ALICI",
            customer_types=None,
            demand=CustomerDemandSchema(
                property_type="daire",
                min_budget=2_000_000,
                max_budget=4_000_000,
                city="Ankara",
            ),
            notes="Metro yakını tercih edilir",
            agency_id=agency.id,
            check_agency=True,
            db=db_session,
        )
        assert buyer_clean["is_tc_verified"] is False
        assert buyer_clean["email"] == "mehmet@example.com"
        assert buyer_clean["mobile_phone"] == "0 (535) 111 22 33"

        # Çoklu tipte SATICI varsa TC zorunludur
        with pytest.raises(HTTPException) as exc_info:
            validate_customer_fields(
                first_name="Fatma",
                last_name="Şahin",
                mobile_phone="05361112233",
                home_phone=None,
                email=None,
                tc_identity_no=None,
                customer_type="ALICI",
                customer_types=["ALICI", "SATICI"],
                demand=None,
                notes=None,
                agency_id=agency.id,
                check_agency=True,
                db=db_session,
            )
        assert exc_info.value.status_code == 400
        assert "tc_identity_no" in exc_info.value.detail["field_errors"]

    def test_customer_validation_errors_and_phone_uniqueness(
        self, db_session
    ) -> None:
        agency, _, seller, _ = _seed_agency_and_users(db_session)

        # Rakam içeren ad, geçersiz e-posta, min > max bütçe
        with pytest.raises(HTTPException) as exc_info:
            validate_customer_fields(
                first_name="Ali2",
                last_name="Veli",
                mobile_phone="05371112233",
                home_phone="0537",
                email="gecersiz-email",
                tc_identity_no=None,
                customer_type="ALICI",
                customer_types=None,
                demand=CustomerDemandSchema(min_budget=5_000_000, max_budget=3_000_000),
                notes=None,
                agency_id=agency.id,
                check_agency=True,
                db=db_session,
            )
        errs = exc_info.value.detail["field_errors"]
        assert "first_name" in errs
        assert "home_phone" in errs
        assert "email" in errs
        assert "demand_budget" in errs

        # Aynı ajans içinde mükerrer telefon -> 409 Conflict
        with pytest.raises(HTTPException) as dup_exc:
            validate_customer_fields(
                first_name="Yeni",
                last_name="Kişi",
                mobile_phone="05332223344",  # seller ile aynı
                home_phone=None,
                email=None,
                tc_identity_no=None,
                customer_type="ALICI",
                customer_types=None,
                demand=None,
                notes=None,
                agency_id=agency.id,
                check_agency=True,
                db=db_session,
            )
        assert dup_exc.value.status_code == 409

        # Kendi kaydını güncellerken exclude_customer_id ile izin verilir
        updated = validate_customer_fields(
            first_name="Ahmet",
            last_name="Yılmaz",
            mobile_phone="05332223344",
            home_phone=None,
            email=None,
            tc_identity_no="14567890112",
            customer_type="SATICI",
            customer_types=None,
            demand=None,
            notes=None,
            agency_id=agency.id,
            exclude_customer_id=seller.id,
            db=db_session,
        )
        assert updated["first_name"] == "Ahmet"

    def test_assert_customer_access_and_demand_matching(self, db_session) -> None:
        agency, agent, seller, buyer = _seed_agency_and_users(db_session)
        other_agent = User(
            full_name="Diğer Danışman",
            email="diger@ofis.test",
            password_hash="x",
            phone="0 (539) 000 11 22",
            role="AGENT",
            agency_id=999,
        )
        assert_customer_access(agent, seller, db_session, require_owner=True)
        with pytest.raises(HTTPException) as forbidden_exc:
            assert_customer_access(other_agent, seller, db_session, require_owner=True)
        assert forbidden_exc.value.status_code == 403

        # SATICI müşteri eşleştirmeye uygun değil
        with pytest.raises(HTTPException) as seller_exc:
            match_customer_to_properties(seller, agent, db_session)
        assert seller_exc.value.status_code == 400

        # ALICI müşteri talebi ile aktif satılık ilan eşleşmesi
        buyer.demand_json = (
            '{"property_type": "DAIRE", "min_budget": 4000000, '
            '"max_budget": 6000000, "city": "Ankara", "district": "Çankaya", '
            '"room_count": "3+1", "extra_notes": "metro balkon"}'
        )
        matched_prop = build_new_property_record(
            payload=_make_property_payload(agency.id, seller.id),
            owner=seller,
            tc_verified=True,
            cleaned_images=["https://example.com/m1.jpg"],
            current_user=agent,
            db=db_session,
        )
        # TASLAK ilan eşleşmeye girmemeli
        build_new_property_record(
            payload=_make_property_payload(
                agency.id, seller.id, status="TASLAK", title="Taslak İlan"
            ),
            owner=seller,
            tc_verified=True,
            cleaned_images=[],
            current_user=agent,
            db=db_session,
        )
        db_session.commit()

        result = match_customer_to_properties(buyer, agent, db_session)
        assert result["customer_id"] == buyer.id
        assert result["has_demand"] is True
        assert len(result["matches"]) == 1
        assert result["matches"][0]["property"]["id"] == matched_prop.id
        assert result["matches"][0]["score"] >= 80


class TestAppointmentTimezoneHelpers:
    """Randevu zaman dilimi, ISO tarih ayrıştırma ve BR-07 iptal uygunluğu testleri."""

    def test_ensure_utc_handles_naive_and_istanbul_datetimes(self) -> None:
        naive = datetime(2026, 6, 15, 14, 30)
        normalized_naive = ensure_utc(naive)
        assert normalized_naive.tzinfo == timezone.utc
        assert normalized_naive.hour == 14

        ist_dt = datetime(2026, 6, 15, 14, 30, tzinfo=ISTANBUL_TZ)
        normalized_ist = ensure_utc(ist_dt)
        assert normalized_ist.tzinfo == timezone.utc
        assert normalized_ist.hour == 11
        assert normalized_ist.minute == 30

    def test_parse_iso_date_valid_and_invalid(self) -> None:
        assert parse_iso_date(" 2026-05-15 ", "start_date") == date(2026, 5, 15)
        with pytest.raises(HTTPException) as exc_info:
            parse_iso_date("15-05-2026", "start_date")
        assert exc_info.value.status_code == 400
        assert "start_date" in exc_info.value.detail["field_errors"]

    def test_serialize_appointment_can_cancel_six_hour_rule(self, db_session) -> None:
        agency, _, _, buyer = _seed_agency_and_users(db_session)
        now = datetime.now(timezone.utc)

        future_appt = Appointment(
            agency_id=agency.id,
            customer_id=buyer.id,
            appointment_type="FIZIKI",
            purpose="ILAN_GOSTERIMI",
            start_time=now + timedelta(hours=8),
            end_time=now + timedelta(hours=9),
            status="AKTIF",
        )
        soon_appt = Appointment(
            agency_id=agency.id,
            customer_id=buyer.id,
            appointment_type="TELEFON",
            purpose="ILAN_GOSTERIMI",
            start_time=now + timedelta(hours=2),
            end_time=now + timedelta(hours=3),
            status="AKTIF",
        )
        db_session.add_all([future_appt, soon_appt])
        db_session.commit()

        ser_future = serialize_appointment(future_appt, db_session)
        ser_soon = serialize_appointment(soon_appt, db_session)
        assert ser_future["can_cancel"] is True
        assert ser_soon["can_cancel"] is False
