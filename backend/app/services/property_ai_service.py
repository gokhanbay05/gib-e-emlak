import json
import os
import re
import urllib.request

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.constants.property_constants import (
    CITY_COORDS,
    DISTRICT_COORDS,
    LISTING_LABELS,
    PROPERTY_TYPE_LABELS,
)
from app.core.validators import normalize_tr_search
from app.models import Property
from app.services.property_serializer import format_try_currency, serialize_property

SEMANTIC_RULES = [
    (["metro", "ulasim", "merkez", "yurume"], "Merkezi Ulaşım & Metro Yakınlığı"),
    (["gunes", "aydinlik", "guney", "ferah"], "Güneş Gören Aydınlık Cephe"),
    (["bahce", "havuz", "villa", "mustakil"], "Özel Bahçe / Havuzlu Yaşam"),
    (["deniz", "manzara", "sahil", "boğaz", "koru"], "Manzara & Sahil Avantajı"),
    (["site", "guvenlik", "otopark"], "Güvenlikli Site & Otopark"),
    (["ofis", "plaza", "isyeri", "kurumsal"], "Kurumsal Plaza & İşyeri"),
]


def _extract_search_criteria(
    q: str, excluded_keys: set[str]
) -> tuple[list[dict[str, str]], dict]:
    """Doğal dil arama metninden düzenlenebilir/silinebilir kriter etiketlerini çıkarır."""
    extracted: list[dict[str, str]] = []
    detected: dict = {
        "listing_type": None,
        "city": None,
        "district": None,
        "room": None,
        "max_price": None,
    }

    if "listing_type" not in excluded_keys:
        if "kiralik" in q or "kira" in q:
            detected["listing_type"] = "KIRALIK"
            extracted.append({"key": "listing_type", "label": "Kiralık", "value": "KIRALIK"})
        elif "satilik" in q or "satin" in q or "yatirim" in q:
            detected["listing_type"] = "SATILIK"
            extracted.append({"key": "listing_type", "label": "Satılık", "value": "SATILIK"})

    if "city" not in excluded_keys:
        for city_name in CITY_COORDS.keys():
            if normalize_tr_search(city_name) in q:
                detected["city"] = city_name
                extracted.append({"key": "city", "label": city_name, "value": city_name})
                break

    if "district" not in excluded_keys:
        for dist_name in DISTRICT_COORDS.keys():
            if normalize_tr_search(dist_name) in q:
                detected["district"] = dist_name
                extracted.append({"key": "district", "label": dist_name, "value": dist_name})
                break

    if "room_count" not in excluded_keys:
        for r in ["1+0", "1+1", "2+1", "3+1", "4+1", "5+1"]:
            if r in q:
                detected["room"] = r
                extracted.append({"key": "room_count", "label": r, "value": r})
                break

    if "max_price" not in excluded_keys:
        m_milyon = re.search(r"(\d+(?:[.,]\d+)?)\s*milyon", q)
        m_bin = re.search(r"(\d+(?:[.,]\d+)?)\s*bin", q)
        max_price: float | None = None
        if m_milyon:
            max_price = float(m_milyon.group(1).replace(",", ".")) * 1_000_000
        elif m_bin:
            max_price = float(m_bin.group(1).replace(",", ".")) * 1_000
        if max_price:
            detected["max_price"] = max_price
            extracted.append(
                {
                    "key": "max_price",
                    "label": f"≤ {format_try_currency(max_price)}",
                    "value": str(int(max_price)),
                }
            )

    return extracted, detected


def _try_gemini_recommendations(
    gemini_key: str,
    raw_prompt: str,
    serialized_list: list[dict],
    prop_by_id: dict[int, dict],
    detected_city: str | None,
    extracted_criteria: list[dict[str, str]],
    has_criteria: bool,
    guidance_message: str | None,
) -> dict | None:
    """GEMINI_API_KEY tanımlıysa yapılandırılmış şema üzerinden yapay zekâ önerisi üretir."""
    try:
        candidates = serialized_list
        if detected_city:
            city_only = [
                item for item in serialized_list
                if normalize_tr_search(item["city"]) == normalize_tr_search(detected_city)
            ]
            if city_only:
                candidates = city_only

        catalog_schema = [
            {
                "id": item["id"], "title": item["title"], "listing_type": item["listing_type"],
                "property_type": item["property_type"], "price_tl": item["price"], "city": item["city"],
                "district": item["district"], "neighborhood": item["neighborhood"],
                "room_count": item["room_count"], "gross_sqm": item["gross_sqm"],
                "net_sqm": item["net_sqm"], "heating_type": item["heating_type"],
                "description": item["agent_description"], "image_url": item["image_url"],
            }
            for item in candidates
        ]
        sys_inst = (
            "Sen bir gayrimenkul yapay zeka uzmanısın. Sana verilen JSON ilan kataloğu "
            "içinden kullanıcının talebine en uygun en fazla 4 ilanı seç ve sadece "
            "JSON dizisi döndür: [{\"id\": int, \"score\": int, \"explanation\": str, \"highlights\": [str]}]"
        )
        req_body = {
            "contents": [{"parts": [{"text": f"{sys_inst}\n\nKullanıcı Talebi: {raw_prompt}\n\nİlan Kataloğu Şeması:\n{json.dumps(catalog_schema, ensure_ascii=False)}"}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={gemini_key}"
        req = urllib.request.Request(
            url, data=json.dumps(req_body).encode("utf-8"),
            headers={"Content-Type": "application/json"}, method="POST",
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            resp_data = json.loads(resp.read().decode("utf-8"))
            parsed_recs = json.loads(resp_data["candidates"][0]["content"]["parts"][0]["text"])
            recommendations = [
                {
                    "property": prop_by_id[int(rec.get("id", 0))],
                    "score": max(20, min(99, int(rec.get("score", 85)))),
                    "explanation": str(rec.get("explanation") or ""),
                    "highlights": list(rec.get("highlights") or []),
                }
                for rec in parsed_recs
                if int(rec.get("id", 0)) in prop_by_id
            ]
            if recommendations:
                recommendations.sort(key=lambda r: r["score"], reverse=True)
                return {
                    "engine": "Google Gemini 2.5 Flash (Structured Schema AI)",
                    "extracted_criteria": extracted_criteria,
                    "is_exact_match": has_criteria and recommendations[0]["score"] >= 70,
                    "message": guidance_message,
                    "recommendations": recommendations[:4],
                }
    except Exception:
        return None
    return None


def _score_property_semantically(item: dict, q: str, detected: dict) -> tuple[dict, bool]:
    """Semantik şema analiz motoru ile tek bir ilanı puanlar."""
    score = 25
    highlights: list[str] = []
    strict_ok = True
    city_matched = False
    haystack = normalize_tr_search(
        f"{item['title']} {item['agent_description']} {item['city']} {item['district']} {item['neighborhood']} {item['room_count']} {item['property_type']}"
    )

    if detected["listing_type"]:
        if item["listing_type"] == detected["listing_type"]:
            score += 24
            highlights.append("Kiralık Portföy" if detected["listing_type"] == "KIRALIK" else "Satılık Portföy")
        else:
            score -= 45
            strict_ok = False

    if detected["city"]:
        if normalize_tr_search(item["city"]) == normalize_tr_search(detected["city"]):
            score += 30
            city_matched = True
            highlights.append(f"{item['city']} İli")
        else:
            score -= 60
            strict_ok = False

    if detected["district"]:
        if normalize_tr_search(item["district"]) == normalize_tr_search(detected["district"]):
            score += 24
            highlights.append(f"{item['district']} Bölgesi")
        else:
            score -= 25
            strict_ok = False

    if normalize_tr_search(item["neighborhood"].replace("Mah.", "")) in q:
        score += 18
        highlights.append(item["neighborhood"])

    if detected["room"]:
        if detected["room"] in item["room_count"]:
            score += 20
            highlights.append(f"{detected['room']} Oda Planı")
        else:
            score -= 20
            strict_ok = False

    if detected["max_price"] is not None:
        if float(item["price"]) <= detected["max_price"]:
            score += 18
            highlights.append("Bütçe Sınırına Uygun")
        else:
            score -= 20
            strict_ok = False

    for terms, tag in SEMANTIC_RULES:
        if any(t in q for t in terms) and any(t in haystack for t in terms):
            score += 15
            highlights.append(tag)

    tokens = [t for t in q.split() if len(t) >= 3]
    score += min(20, sum(1 for t in tokens if t in haystack) * 5)
    final_score = max(25, min(98, score))

    if not highlights:
        highlights = [f"{item['district']} / {item['city']}", f"{item['room_count']} · Net {item['net_sqm']} m²"]

    explanation = (
        f"{item['city']} {item['district']} ({item['neighborhood']}) bölgesindeki bu "
        f"{LISTING_LABELS.get(item['listing_type'], '')} {PROPERTY_TYPE_LABELS.get(item['property_type'], '')}, "
        f"{', '.join(highlights[:3])} özellikleriyle aramanıza %{final_score} oranında uyum sağlıyor."
    )
    return (
        {
            "property": item,
            "score": final_score,
            "explanation": explanation,
            "highlights": highlights[:4],
            "_city_matched": 1 if city_matched else 0,
        },
        strict_ok,
    )


def recommend_properties(payload: dict, db: Session) -> dict:
    """Doğal dil aramasını analiz eder ve en uygun veya benzer ilan önerilerini döner."""
    raw_prompt = str(payload.get("prompt") or "").strip()
    if len(raw_prompt) < 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Akıllı arama metni en az 10 karakter olmalıdır (Örn: Çankaya'da 3+1 satılık daire).",
        )
    if len(raw_prompt) > 300:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Akıllı arama metni en fazla 300 karakter olabilir.",
        )

    excluded_keys = {str(k).strip() for k in (payload.get("excluded_keys") or []) if str(k).strip()}
    active_props = list(
        db.scalars(select(Property).where(Property.status == "AKTIF").order_by(Property.id.asc())).all()
    )
    serialized_list = [serialize_property(p, db) for p in active_props]
    prop_by_id = {item["id"]: item for item in serialized_list}

    q = normalize_tr_search(raw_prompt)
    extracted_criteria, detected = _extract_search_criteria(q, excluded_keys)
    has_criteria = bool(extracted_criteria)
    guidance_message = None if has_criteria else "Biraz daha detay verir misiniz? Ör. bölge, bütçe, oda sayısı"

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if gemini_key and raw_prompt and not excluded_keys:
        gemini_result = _try_gemini_recommendations(
            gemini_key, raw_prompt, serialized_list, prop_by_id,
            detected["city"], extracted_criteria, has_criteria, guidance_message,
        )
        if gemini_result is not None:
            return gemini_result

    strict_matches: list[dict] = []
    fallback_matches: list[dict] = []
    for item in serialized_list:
        entry, strict_ok = _score_property_semantically(item, q, detected)
        (strict_matches if strict_ok and has_criteria else fallback_matches).append(entry)

    if strict_matches and has_criteria:
        strict_matches.sort(key=lambda x: x["score"], reverse=True)
        chosen, is_exact = strict_matches[:4], True
    else:
        fallback_matches.sort(key=lambda x: (x["_city_matched"], x["score"]), reverse=True)
        chosen, is_exact = fallback_matches[:4], False

    for entry in chosen:
        entry.pop("_city_matched", None)

    return {
        "engine": "GİB e-Emlak Semantik Şema & Görsel Analiz Motoru",
        "extracted_criteria": extracted_criteria,
        "is_exact_match": is_exact,
        "message": guidance_message,
        "recommendations": chosen,
    }
