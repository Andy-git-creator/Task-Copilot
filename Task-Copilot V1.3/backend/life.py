import json
import uuid
from datetime import date
from .store import utc_now


class LifeMixin:
    def life_records(self, kind, payload=None, item_id=None, delete=False):
        if kind not in ("diary", "exercise", "coffee"):
            raise ValueError("生活模块不存在")
        with self.connect() as db:
            if delete:
                if not db.execute("DELETE FROM life_entries WHERE id=? AND kind=?", (item_id, kind)).rowcount:
                    raise LookupError("记录不存在")
                return {"ok": True}
            if payload is not None:
                day = date.fromisoformat(str(payload.get("date", ""))).isoformat()
                title = str(payload.get("title", "")).strip()
                notes = str(payload.get("notes", "")).strip()
                if not title or len(title) > 120 or len(notes) > 20000:
                    raise ValueError("请填写标题（最多120字），正文最多20000字")
                clean = {"title": title, "notes": notes, "date": day}
                if kind == "exercise":
                    minutes = int(payload.get("minutes", 0))
                    if not 1 <= minutes <= 1440:
                        raise ValueError("运动时长需为1–1440分钟")
                    clean["minutes"] = minutes
                if kind == "coffee":
                    rating = int(payload.get("rating", 3))
                    if not 1 <= rating <= 5:
                        raise ValueError("评分需为1–5星")
                    clean["rating"] = rating
                if item_id:
                    if not db.execute("SELECT 1 FROM life_entries WHERE id=? AND kind=?", (item_id, kind)).fetchone():
                        raise LookupError("记录不存在")
                    db.execute("UPDATE life_entries SET entry_date=?,payload=?,updated_at=? WHERE id=?", (day, json.dumps(clean, ensure_ascii=False), utc_now(), item_id))
                else:
                    item_id = uuid.uuid4().hex
                    db.execute("INSERT INTO life_entries VALUES (?,?,?,?,?)", (item_id, kind, day, json.dumps(clean, ensure_ascii=False), utc_now()))
                return {"id": item_id, **clean}
            return [{"id": row["id"], **json.loads(row["payload"])} for row in db.execute("SELECT * FROM life_entries WHERE kind=? ORDER BY entry_date DESC,updated_at DESC", (kind,))]
