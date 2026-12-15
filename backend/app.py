"""ScentMatch Flask API (API.md). Thin routes: parse -> validate -> recommender -> serialise.

Run from the repo root:  .venv/bin/python -m backend.app   (http://127.0.0.1:5001)
"""

import json
import logging
from pathlib import Path

from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException

from backend import catalogue
from recommender.catalogue import COLLECTIONS, in_collection, select
from recommender.scoring import load_model, score

QUIZ_PATH = Path(__file__).resolve().parent.parent / "data" / "quiz.json"
log = logging.getLogger(__name__)


def load_quiz(path=QUIZ_PATH):
    """Quiz as served by GET /api/quiz. Option IDs are assigned in source order (q01_a ...)."""
    raw = json.loads(Path(path).read_text(encoding="utf-8"))["questions"]
    assert [q["id"] for q in raw] == [f"q{i:02d}" for i in range(1, 13)], "expected q01-q12 in order"
    return [
        {
            "id": q["id"],
            "number": n,
            "text": q["text"],
            "selection": {"min": 1, "max": 1},
            "options": [{"id": f"{q['id']}_{'abcd'[i]}", "text": t} for i, t in enumerate(q["options"])],
        }
        for n, q in enumerate(raw, 1)
    ]


def error(status, code, message, details=None):
    body = {"code": code, "message": message}
    if details:
        body["details"] = details
    return jsonify(error=body), status


def validate(body, quiz):
    """API.md §4. Returns (answers {qid: option}, None) or (None, error response)."""
    if not isinstance(body, dict) or set(body) != {"answers"} or not isinstance(body["answers"], dict):
        return None, error(400, "invalid_request", "The request body must be a JSON object with an 'answers' object.")
    answers, questions = body["answers"], {q["id"]: q for q in quiz}
    options = {o["id"]: (q["id"], o) for q in quiz for o in q["options"]}
    details, chosen = [], {}
    for qid in questions:
        if qid not in answers:
            details.append({"question_id": qid, "code": "missing_answer"})
    for qid, value in answers.items():
        if qid not in questions:
            details.append({"question_id": qid, "code": "unknown_question"})
            continue
        if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
            details.append({"question_id": qid, "code": "invalid_type"})
            continue
        for oid in value:
            if oid not in options:
                details.append({"question_id": qid, "option_id": oid, "code": "unknown_option"})
            elif options[oid][0] != qid:
                details.append({"question_id": qid, "option_id": oid, "code": "option_not_in_question"})
        if len(set(value)) != len(value):
            details.append({"question_id": qid, "code": "duplicate_option"})
        sel = questions[qid]["selection"]
        if len(value) < sel["min"]:
            details.append({"question_id": qid, "code": "too_few_selections"})
        elif len(value) > sel["max"]:
            details.append({"question_id": qid, "code": "too_many_selections"})
        if len(value) == 1 and value[0] in options:
            chosen[qid] = options[value[0]][1]
    if details:
        return None, error(422, "invalid_answers", "Some answers are missing or not recognised.", details)
    return chosen, None


def create_app():
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024
    app.json.sort_keys = False
    try:
        quiz = load_quiz()
    except Exception:
        log.exception("quiz definition failed to load")
        quiz = None
    try:
        model = load_model()
        if quiz:  # every quiz option must be known to the frozen model
            assert all(set(o["text"] for o in q["options"]) == set(model["log_weights"][q["id"]]) for q in quiz)
    except Exception:
        log.exception("model failed to load")
        model = None
    try:
        fragrances = catalogue.load()
        checked = catalogue.verified_on()
    except Exception:
        log.exception("fragrance catalogue failed to load")
        fragrances, checked = [], None  # catalogue_ready stays false; nothing is substituted
    by_id = {f["id"]: f for f in fragrances}
    family_labels = {fid: label for fid, label in zip(catalogue.FAMILY_IDS, (
        "Fresh/Citrus", "Aquatic", "Floral", "Woody", "Amber", "Gourmand"))}

    def public(f):
        return {k: f[k] for k in ("id", "name", "brand", "concentration", "family", "secondary_family", "marketed_for",
                                  "marketed_for_note", "key_notes", "description", "classification", "official_url",
                                  "sources", "image")}

    @app.get("/api/quiz")
    def get_quiz():
        if quiz is None:
            return error(503, "quiz_unavailable", "The quiz isn't available right now.")
        return jsonify(questions=quiz)

    @app.post("/api/recommendations")
    def recommendations():
        if quiz is None:
            return error(503, "quiz_unavailable", "The quiz isn't available right now.")
        if model is None:
            return error(503, "recommender_unavailable", "Results aren't available right now. Please try again later.")
        if not request.is_json:
            return error(415, "unsupported_media_type", "Send the answers as application/json.")
        body = request.get_json(silent=True)
        if body is None:
            return error(400, "invalid_request", "The request body isn't valid JSON.")
        chosen, err = validate(body, quiz)
        if err:
            return err
        result = score(model, {qid: o["text"] for qid, o in chosen.items()})
        questions = {q["id"]: q["text"] for q in quiz}
        # One profile; the same selection rule over each collection's fragrances, so the result page can switch
        # collections without scoring again (API.md §5).
        collections = {}
        for c in COLLECTIONS:
            picks = [{**public(f), "why_it_matches": f["why_it_matches"]}
                     for f in select(result, [f for f in fragrances if in_collection(f, c)])]
            collections[c] = {"top_pick": picks[0] if picks else None, "alternatives": picks[1:]}
        return jsonify(
            profile={
                "primary_family": result["primary_family"],
                "families": [{**f, "share": round(f["share"], 4)} for f in result["families"]],
                "eligible_families": result["eligible_families"],
                "shape": result["shape"],
                "signals": [
                    {"question_id": q, "question": questions[q], "answer": chosen[q]["text"]}
                    for q in result["signals"]
                ],
            },
            catalogue_ready=bool(fragrances),
            collections=collections,
        )

    @app.get("/api/fragrances")
    def list_fragrances():
        if not fragrances:
            return error(503, "catalogue_unavailable", "The fragrance catalogue isn't available right now.")
        family = request.args.get("family")
        if family is not None and family not in family_labels:
            return error(400, "unknown_family", "Choose one of the six fragrance families.")
        return jsonify(
            verified_on=checked,
            families=[{"id": fid, "label": label, "count": sum(f["family"] == fid for f in fragrances)}
                      for fid, label in family_labels.items()],
            fragrances=[public(f) for f in fragrances if family in (None, f["family"])],
        )

    @app.get("/api/fragrances/<fragrance_id>")
    def get_fragrance(fragrance_id):
        f = by_id.get(fragrance_id)
        if f is None:
            return error(404, "unknown_fragrance", "That fragrance isn't in the catalogue.")
        return jsonify(fragrance=public(f))

    @app.errorhandler(HTTPException)
    def http_error(e):
        codes = {404: "not_found", 405: "method_not_allowed", 413: "payload_too_large",
                 415: "unsupported_media_type", 400: "invalid_request"}
        return error(e.code, codes.get(e.code, "internal_error"), e.description or "Request failed.")

    @app.errorhandler(Exception)
    def internal(e):
        log.exception("unhandled error")
        return error(500, "internal_error", "Something went wrong on our side. Please try again.")

    return app


if __name__ == "__main__":
    create_app().run(host="127.0.0.1", port=5001)
