"""Doğrulayıcı, maskeleme, Türkçe sıralama ve güvenlik yardımcıları testleri."""

from __future__ import annotations

import hashlib

import pytest

from app.core.security import create_access_token, decode_access_token
from app.core.validators import (
    INVALID_TEST_TTBS_NUMBERS,
    PROVINCE_NAMES,
    hash_password,
    mask_tc_identity,
    normalize_and_validate_phone,
    normalize_tr_search,
    normalize_turkish_search,
    turkish_sort_key,
    validate_password_strength,
    validate_tc_identity_no,
    validate_ttbs_number,
    verify_password,
)
from app.models import Agency, User
from tests.conftest import IS_BCRYPT_STUBBED


class TestTcIdentityValidation:
    """BR-04 T.C. Kimlik Numarası doğrulama ve NFR-2.2 maskeleme testleri."""

    @pytest.mark.parametrize(
        ("raw_tc", "expected_clean"),
        [
            ("14567890112", "14567890112"),
            (" 145 678 901 12 ", "14567890112"),
            ("98765432100", "98765432100"),
            ("10000000146", "10000000146"),
        ],
    )
    def test_valid_tc_numbers(self, raw_tc: str, expected_clean: str) -> None:
        ok, cleaned, err = validate_tc_identity_no(raw_tc)
        assert ok is True
        assert cleaned == expected_clean
        assert err == ""

    @pytest.mark.parametrize(
        "invalid_tc",
        [
            "",
            "   ",
            "1234567890",  # 10 hane
            "123456789012",  # 12 hane
            "1456789011a",  # harf içerir
            "01234567892",  # 0 ile başlar
            "14567890113",  # tek rakamla biter
            "14567890119",  # tek rakamla biter
            "22222222222",  # tüm haneler aynı (çift)
            "44444444444",  # tüm haneler aynı
            "00000000000",  # 0 ile başlar ve aynı
        ],
    )
    def test_invalid_tc_numbers(self, invalid_tc: str) -> None:
        ok, cleaned, err = validate_tc_identity_no(invalid_tc)
        assert ok is False
        assert cleaned == ""
        assert err == "Geçerli bir 11 haneli T.C. Kimlik Numarası giriniz."

    def test_none_tc_rejected(self) -> None:
        ok, cleaned, err = validate_tc_identity_no(None)  # type: ignore[arg-type]
        assert ok is False
        assert cleaned == ""
        assert err != ""

    @pytest.mark.parametrize(
        ("tc_input", "expected_masked"),
        [
            ("14567890112", "145******12"),
            (" 145 678 901 12 ", "145******12"),
            ("12345", "12345"),
            ("", ""),
            (None, ""),
        ],
    )
    def test_mask_tc_identity(self, tc_input: str | None, expected_masked: str) -> None:
        assert mask_tc_identity(tc_input) == expected_masked


class TestTtbsValidation:
    """BR-01 TTBS Yetki Belgesi numarası doğrulama testleri."""

    @pytest.mark.parametrize(
        ("ttbs_no", "expected_province"),
        [
            ("0609412", PROVINCE_NAMES[6]),
            (" 3412345 ", PROVINCE_NAMES[34]),
            ("3599881", PROVINCE_NAMES[35]),
            ("0100001", PROVINCE_NAMES[1]),
            ("8100001", "81 İl Müdürlüğü"),
        ],
    )
    def test_valid_ttbs_numbers(
        self, db_session, ttbs_no: str, expected_province: str
    ) -> None:
        ok, province_name, msg = validate_ttbs_number(ttbs_no, db_session, Agency)
        assert ok is True
        assert province_name == expected_province
        assert "TTBS Doğrulaması Başarılı" in msg

    @pytest.mark.parametrize("bad_ttbs", sorted(INVALID_TEST_TTBS_NUMBERS))
    def test_invalid_test_ttbs_numbers_rejected(
        self, db_session, bad_ttbs: str
    ) -> None:
        ok, province_name, msg = validate_ttbs_number(bad_ttbs, db_session, Agency)
        assert ok is False
        assert province_name == ""
        assert "İPTAL / GEÇERSİZ" in msg

    @pytest.mark.parametrize("out_of_range_plate", ["0012345", "8212345", "9955555"])
    def test_invalid_province_plate_codes(
        self, db_session, out_of_range_plate: str
    ) -> None:
        ok, province_name, msg = validate_ttbs_number(
            out_of_range_plate, db_session, Agency
        )
        assert ok is False
        assert province_name == ""
        assert "il plaka kodu (01-81) değildir" in msg

    @pytest.mark.parametrize("bad_format", ["", "123456", "12345678", "060941A"])
    def test_invalid_ttbs_format(self, db_session, bad_format: str) -> None:
        ok, _, msg = validate_ttbs_number(bad_format, db_session, Agency)
        assert ok is False
        assert "7 haneli sayısal" in msg

    def test_duplicate_ttbs_detection(self, db_session) -> None:
        existing = Agency(
            name="Başkent Emlak A.Ş.",
            authorized_person="Selim Karahan",
            address="Çankaya / Ankara",
            phone="0 (312) 444 00 01",
            ttbs_document_no="0609412",
        )
        db_session.add(existing)
        db_session.commit()

        ok_dup, _, msg_dup = validate_ttbs_number(
            "0609412", db_session, Agency, check_duplicate=True
        )
        assert ok_dup is False
        assert "Başkent Emlak A.Ş." in msg_dup
        assert "zaten kayıtlıdır" in msg_dup

        ok_skip, province, _ = validate_ttbs_number(
            "0609412", db_session, Agency, check_duplicate=False
        )
        assert ok_skip is True
        assert province == "Ankara"


class TestPhoneNormalization:
    """Türkiye telefon numarası normalleştirme ve doğrulama testleri."""

    @pytest.mark.parametrize(
        ("raw_phone", "expected_formatted"),
        [
            ("05321234567", "0 (532) 123 45 67"),
            ("5321234567", "0 (532) 123 45 67"),
            ("0 (532) 123-45-67", "0 (532) 123 45 67"),
            ("0555 987 65 43", "0 (555) 987 65 43"),
        ],
    )
    def test_valid_mobile_phones(self, raw_phone: str, expected_formatted: str) -> None:
        ok, formatted, err = normalize_and_validate_phone(raw_phone, is_mobile=True)
        assert ok is True
        assert formatted == expected_formatted
        assert err == ""

    def test_landline_rejected_when_mobile_required(self) -> None:
        ok, formatted, err = normalize_and_validate_phone("03121234567", is_mobile=True)
        assert ok is False
        assert formatted == ""
        assert "05 ile başlamalıdır" in err

    def test_landline_accepted_when_mobile_not_required(self) -> None:
        ok, formatted, err = normalize_and_validate_phone("03121234567", is_mobile=False)
        assert ok is True
        assert formatted == "0 (312) 123 45 67"
        assert err == ""

    @pytest.mark.parametrize("bad_phone", ["", "0532123", "905321234567", "12345"])
    def test_invalid_length_phone(self, bad_phone: str) -> None:
        ok, formatted, err = normalize_and_validate_phone(bad_phone, is_mobile=True)
        assert ok is False
        assert formatted == ""
        assert "11 haneli olmalıdır" in err


class TestPasswordRulesAndSecurity:
    """Şifre karmaşıklığı, geriye dönük şifre kontrolü ve JWT oturum testleri."""

    @pytest.mark.parametrize(
        "strong_pw",
        ["Emlak2026!", "Şifre123.", "Guvenli_1", "Ankara06#"],
    )
    def test_valid_strong_passwords(self, strong_pw: str) -> None:
        ok, err = validate_password_strength(strong_pw)
        assert ok is True
        assert err == ""

    @pytest.mark.parametrize(
        ("weak_pw", "expected_snippet"),
        [
            ("Ab1!", "en az 8 karakter"),
            ("12345678!", "en az bir harf"),
            ("Abcdefgh!", "en az bir rakam"),
            ("Abcdefg1", "en az bir sembol"),
            ("Abc def1", "en az bir sembol"),
        ],
    )
    def test_weak_passwords_rejected(
        self, weak_pw: str, expected_snippet: str
    ) -> None:
        ok, err = validate_password_strength(weak_pw)
        assert ok is False
        assert expected_snippet in err

    def test_legacy_and_sha256_verify_password(self) -> None:
        assert verify_password("123456", "demo_hash_agent1") is True
        assert verify_password("wrong", "demo_hash_agent1") is False
        assert verify_password("123456", "") is False

        sha_digest = hashlib.sha256(b"GizliSifre1!").hexdigest()
        assert verify_password("GizliSifre1!", sha_digest) is True
        assert verify_password("Yanlis1!", sha_digest) is False

    @pytest.mark.skipif(
        IS_BCRYPT_STUBBED,
        reason="Çevrimdışı ortamda bcrypt stub kullanıldığı için gerçek bcrypt hash testi atlandı.",
    )
    def test_real_bcrypt_hash_and_verify(self) -> None:
        hashed = hash_password("Emlak2026!")
        assert hashed.startswith("$2")
        assert verify_password("Emlak2026!", hashed) is True
        assert verify_password("Yanlis2026!", hashed) is False

    def test_jwt_access_token_roundtrip(self) -> None:
        user = User(
            id=42,
            full_name="Selim Karahan",
            email="selim@baskent.com",
            password_hash="x",
            phone="0 (532) 111 22 33",
            role="AGENT",
            agency_id=3,
            customer_id=None,
        )
        token = create_access_token(user)
        payload = decode_access_token(token)
        assert payload is not None
        assert payload["sub"] == "42"
        assert payload["role"] == "AGENT"
        assert payload["agency_id"] == 3
        assert decode_access_token("gecersiz.token.degeri") is None


class TestTurkishSortingAndSearch:
    """Türkçe büyük/küçük harf duyarsız sıralama ve arama normalizasyonu testleri."""

    def test_turkish_sort_key_alphabet_order(self) -> None:
        words = ["Şahin", "Selim", "Çelik", "Cem", "Ümit", "Ufuk", "İrem", "Irmak", "Özkan", "Osman"]
        sorted_words = sorted(words, key=turkish_sort_key)
        assert sorted_words == [
            "Cem",
            "Çelik",
            "Irmak",
            "İrem",
            "Osman",
            "Özkan",
            "Selim",
            "Şahin",
            "Ufuk",
            "Ümit",
        ]

    def test_turkish_sort_key_case_insensitive_i_dotless_i(self) -> None:
        assert turkish_sort_key("İZMİR") == turkish_sort_key("izmir")
        assert turkish_sort_key("IRMAK") == turkish_sort_key("ırmak")
        assert turkish_sort_key("Irmak") < turkish_sort_key("İrem")

    def test_normalize_turkish_search(self) -> None:
        assert normalize_tr_search is normalize_turkish_search
        assert (
            normalize_turkish_search("Özkan Çankaya Şişli Iğdır İstanbul")
            == "ozkan cankaya sisli igdir istanbul"
        )
        assert normalize_turkish_search("") == ""
