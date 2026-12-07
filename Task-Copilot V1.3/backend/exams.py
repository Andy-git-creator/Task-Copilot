from .store import utc_now
import uuid


class ExamMixin:
    def list_exams(self, course_id=None):
        with self.connect() as db:
            if course_id is not None and not db.execute("SELECT 1 FROM courses WHERE id=?", (course_id,)).fetchone():
                raise LookupError("课程不存在")
            rows = db.execute("""
                SELECT e.*, c.name AS course_name, c.color AS course_color
                FROM course_exams e JOIN courses c ON c.id=e.course_id
            """ + (" WHERE e.course_id=?" if course_id is not None else "") +
                " ORDER BY e.start_at, e.id", (course_id,) if course_id is not None else ()).fetchall()
            return [dict(row) for row in rows]

    def save_exam(self, course_id, payload, exam_id=None):
        name = str(payload.get("name") or "考试").strip()
        location = str(payload.get("location") or "").strip()
        if not name or len(name) > 120:
            raise ValueError("考试名称需为 1–120 个字符")
        if len(location) > 200:
            raise ValueError("考试地点不能超过 200 个字符")
        try:
            start = self._validate_due(payload.get("start_at"))
            end = self._validate_due(payload.get("end_at"))
        except ValueError as exc:
            raise ValueError("考试时间无效，需包含日期、时间和时区") from exc
        if not start or not end:
            raise ValueError("请填写考试开始和结束时间")
        if end <= start:
            raise ValueError("考试结束时间必须晚于开始时间")
        now = utc_now()
        with self.connect() as db:
            if not db.execute("SELECT 1 FROM courses WHERE id=?", (course_id,)).fetchone():
                raise LookupError("课程不存在")
            if exam_id:
                if not db.execute("UPDATE course_exams SET name=?,start_at=?,end_at=?,location=?,updated_at=? WHERE id=? AND course_id=?",
                                  (name, start, end, location, now, exam_id, course_id)).rowcount:
                    raise LookupError("考试记录不存在")
            else:
                exam_id = uuid.uuid4().hex
                db.execute("INSERT INTO course_exams(id,course_id,name,start_at,end_at,location,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)",
                           (exam_id, course_id, name, start, end, location, now, now))
            return dict(db.execute("SELECT * FROM course_exams WHERE id=?", (exam_id,)).fetchone())

    def delete_exam(self, course_id, exam_id):
        with self.connect() as db:
            if not db.execute("DELETE FROM course_exams WHERE id=? AND course_id=?", (exam_id, course_id)).rowcount:
                raise LookupError("考试记录不存在")
