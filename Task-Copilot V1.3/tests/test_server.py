import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from backend.server import AppServer
from backend.features import FeatureStore


class ServerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        root = Path(self.temp.name)
        (root / "index.html").write_text("<h1>Task Copilot</h1>", encoding="utf-8")
        self.server = AppServer(("127.0.0.1", 0), FeatureStore(root / "tasks.db"), "test-token", root)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.temp.cleanup()

    def request(self, path, method="GET", payload=None, token="test-token"):
        headers = {"X-Task-Token": token}
        body = None if payload is None else json.dumps(payload).encode("utf-8")
        if body is not None:
            headers["Content-Type"] = "application/json"
        request = Request(f"http://127.0.0.1:{self.server.server_port}{path}", body, headers, method=method)
        with urlopen(request, timeout=3) as response:
            return json.load(response)

    def test_create_complete_and_read_back(self):
        task = self.request("/api/tasks", "POST", {"title": "准备考试", "kind": "exam", "priority": "high"})
        self.assertEqual(len(self.request("/api/tasks")), 1)
        updated = self.request(f"/api/tasks/{task['id']}", "PATCH", {"status": "done"})
        self.assertEqual(updated["status"], "done")
        self.assertIsNotNone(updated["completed_at"])

    def test_rejects_missing_token(self):
        with self.assertRaises(HTTPError) as result:
            self.request("/api/tasks", token="")
        self.assertEqual(result.exception.code, 403)

    def test_course_exam_endpoints(self):
        term = self.request('/api/terms', 'POST', {'name': 'Exam term', 'start_date': '2026-11-02', 'weeks': 18})
        course = self.request('/api/courses', 'POST', {'term_id': term['id'], 'name': 'Exam course', 'weekday': 1,
            'start_time': '08:00', 'end_time': '09:30', 'start_week': 1, 'end_week': 18, 'week_type': 'all'})
        path = f"/api/courses/{course['id']}/exams"
        payload = {'name': 'Final', 'start_at': '2026-12-12T09:00:00+08:00', 'end_at': '2026-12-12T11:00:00+08:00'}
        self.assertEqual(self.request('/api/exams'), [])
        exam = self.request(path, 'POST', payload)
        self.assertEqual(self.request('/api/exams')[0]['course_name'], course['name'])
        self.assertEqual(self.request(path)[0]['id'], exam['id'])
        item_path = f"{path}/{exam['id']}"
        self.request(item_path, 'PATCH', {**payload, 'name': 'Updated final'})
        self.assertEqual(self.request(path)[0]['name'], 'Updated final')
        with self.assertRaises(HTTPError) as error:
            self.request(path, 'POST', {**payload, 'end_at': payload['start_at']})
        self.assertEqual(error.exception.code, 400)
        with self.assertRaises(HTTPError) as error:
            self.request('/api/exams', token='')
        self.assertEqual(error.exception.code, 403)
        self.request(item_path, 'DELETE')
        self.assertEqual(self.request('/api/exams'), [])

    def test_removed_assistant_and_password_routes(self):
        for path in ['/api/assistant/overview', '/api/assistant/plan', '/api/assistant/review', '/api/diary/status']:
            with self.assertRaises(HTTPError) as error:
                self.request(path)
            self.assertEqual(error.exception.code, 404)
        with self.assertRaises(HTTPError) as error:
            self.request('/api/diary/security', 'POST', {'enabled': True})
        self.assertEqual(error.exception.code, 404)

    def test_diary_reads_existing_records_without_password(self):
        entry = self.request('/api/life/diary', 'POST', {'title': 'Existing diary', 'date': '2026-12-07', 'notes': 'Keep this content'})
        with self.server.store.connect() as db:
            db.execute("INSERT INTO diary_security VALUES (1,'old-salt','old-hash')")
        self.assertEqual(self.request('/api/life/diary')[0]['notes'], 'Keep this content')
        path = f"/api/life/diary/{entry['id']}"
        self.request(path, 'PATCH', {'title': 'Edited diary', 'date': '2026-12-07', 'notes': 'Still saved'})
        self.assertEqual(self.request('/api/life/diary')[0]['title'], 'Edited diary')
        self.request(path, 'DELETE')
        self.assertEqual(self.request('/api/life/diary'), [])

    def test_schedule_project_focus_and_settings_endpoints(self):
        term = self.request("/api/terms", "POST", {"name": "秋季", "start_date": "2026-09-28", "weeks": 18})
        self.request("/api/courses", "POST", {"term_id": term["id"], "name": "英语", "weekday": 4,
            "start_time": "09:00", "end_time": "10:30", "start_week": 1, "end_week": 18,
            "week_type": "all"})
        rows = self.request("/api/occurrences?start=2026-10-01&end=2026-10-02")
        self.assertEqual(rows[0]["name"], "英语")
        project = self.request("/api/projects", "POST", {"name": "期末项目"})
        task = self.request("/api/tasks", "POST", {"title": "查资料", "project_id": project["id"]})
        self.request(f"/api/tasks/{task['id']}/subtasks", "POST", {"title": "图书馆"})
        self.assertEqual(len(self.request(f"/api/tasks/{task['id']}/subtasks")), 1)
        self.request("/api/focus/start", "POST", {"task_id": task["id"]})
        self.assertEqual(self.request("/api/focus")["current"]["status"], "running")
        self.request("/api/focus/stop", "POST", {})
        self.assertEqual(self.request("/api/focus/stats")["total_seconds"], 0)
        settings = self.request("/api/settings", "PATCH", {"reminders_paused": True})
        self.assertEqual(settings["reminders_paused"], "true")


if __name__ == "__main__":
    unittest.main()
